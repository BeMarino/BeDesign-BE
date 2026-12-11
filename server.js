const orderStatus=require('./order-status');
const orderCodes=require('./order-codes');
const pricing=require('./pricing');
const catalog=require('./catalog');
const variants=require('./variants');
const filamentStock=require('./filament-stock');
const express=require('express'),fs=require('fs'),path=require('path'),{DatabaseSync}=require('node:sqlite');
const app=express(),root=process.env.DATA_DIR||'/data',backupDir=process.env.BACKUP_DIR||'/share/bedesign_orders_backup';
const stlDir=path.join(root,'stl'),backupStl=path.join(backupDir,'stl'),backupFile=path.join(backupDir,'state.json');
for(const d of [root,stlDir,backupDir,backupStl])fs.mkdirSync(d,{recursive:true});
function atomic(file,body){const tmp=file+'.tmp';let fd=fs.openSync(tmp,'w');try{fs.writeFileSync(fd,body);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}fs.renameSync(tmp,file);const dir=fs.openSync(path.dirname(file),'r');try{fs.fsyncSync(dir)}finally{fs.closeSync(dir)}}
const photos=require('./photos').open(path.join(root,'photos'),path.join(backupDir,'photos'),atomic);
const shippingDir=path.join(root,'shipping'),backupShipping=path.join(backupDir,'shipping');for(const d of [shippingDir,backupShipping])fs.mkdirSync(d,{recursive:true});
function syncShipping(from,to){for(const n of fs.readdirSync(from)){if(!/^[a-f0-9]{32}\.(pdf|png|jpg|webp)$/.test(n))continue;const dest=path.join(to,n);if(!fs.existsSync(dest))atomic(dest,fs.readFileSync(path.join(from,n)))}}
const valid=d=>d&&['products','colors','orders'].every(k=>Array.isArray(d[k]));
const db=new DatabaseSync(path.join(root,'orders.sqlite'));db.exec('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, body TEXT NOT NULL, revision INTEGER NOT NULL)');
let get=()=>db.prepare('SELECT * FROM state WHERE id=1').get();
let put=(data,rev)=>db.prepare('INSERT INTO state VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,revision=excluded.revision').run(JSON.stringify(data),rev);
const keys=['products','colors','orders','models','users'];
const triggers=['products','colors','orders','users'];
const settingsFile=path.join(root,'backup-settings.json');
const defaults={enabled:true,include:{products:true,colors:true,orders:true,models:true,users:false},onCreate:{products:true,colors:true,orders:true,users:true}};
let settings=fs.existsSync(settingsFile)?JSON.parse(fs.readFileSync(settingsFile,'utf8')):defaults;
function syncStl(from,to){for(const name of fs.readdirSync(from)){if(!/^[a-z0-9]+\.(stl|3mf)$/.test(name))continue;const dest=path.join(to,name);if(!fs.existsSync(dest))atomic(dest,fs.readFileSync(path.join(from,name)))}}
// Credentials never enter the shared directory. Protected local copy is included in HA add-on backups.
const authBackup=path.join(root,'auth-backup.json');
function snapshot(){const row=get(),data=JSON.parse(row.body),selected={};for(const k of ['products','colors','orders'])if(settings.include[k])selected[k]=data[k];selected.orderSequences=data.orderSequences||{};selected.categories=data.categories;selected.catalogCounters=data.catalogCounters;selected.canonicalColors=data.canonicalColors;selected.variants=data.variants;if(settings.include.products||settings.include.orders)photos.backup();if(settings.include.models)syncStl(stlDir,backupStl);if(settings.include.orders)syncShipping(shippingDir,backupShipping);if(settings.include.users&&fs.existsSync(path.join(root,'auth.json'))){const tmp=authBackup+'.tmp';fs.writeFileSync(tmp,fs.readFileSync(path.join(root,'auth.json')),{mode:0o600});fs.chmodSync(tmp,0o600);fs.renameSync(tmp,authBackup)}atomic(backupFile,JSON.stringify({data:selected,revision:row.revision,savedAt:new Date().toISOString(),included:settings.include}));}
function automatic(events){if(settings.enabled&&events.some(k=>settings.onCreate[k]))try{snapshot()}catch(e){console.error('Backup automatico fallito:',e);return false}return true}
let current=get();
// Restore only when the live database is absent; an older selective snapshot must never overwrite live data.
if(!current){photos.restore();let d={products:[],colors:[],orders:[]},rev=0;if(settings.enabled&&fs.existsSync(backupFile)){const b=JSON.parse(fs.readFileSync(backupFile,'utf8'));if(!b.data||!Number.isSafeInteger(b.revision)||b.revision<0)throw Error('Backup non valido');for(const k of Object.keys(d))if(Array.isArray(b.data[k])&&settings.include[k])d[k]=b.data[k];d.orderSequences=b.data.orderSequences||{};d.categories=b.data.categories;d.catalogCounters=b.data.catalogCounters;d.canonicalColors=b.data.canonicalColors;d.variants=b.data.variants;rev=b.revision;if(settings.include.orders&&(!b.included||b.included.orders))syncShipping(backupShipping,shippingDir);if(settings.include.models&&(!b.included||b.included.models))syncStl(backupStl,stlDir)}put(d,rev)}
if(settings.enabled&&settings.include.users&&!fs.existsSync(path.join(root,'auth.json'))&&fs.existsSync(authBackup)){fs.copyFileSync(authBackup,path.join(root,'auth.json'));fs.chmodSync(path.join(root,'auth.json'),0o600)}
const haOptions=()=>{try{return JSON.parse(fs.readFileSync(path.join(root,'options.json'),'utf8'))}catch{return {}}};
async function start(){
const opts=haOptions();
const marker=path.join(root,'mariadb-active');
if(opts.db_enabled){if(!opts.db_password)throw Error('Password MariaDB mancante');const store=await require('./storage').open(opts,get());atomic(marker,'MariaDB attivo');get=store.get;put=store.put;console.log('MariaDB attivo, revisione '+get().revision);}else if(fs.existsSync(marker))throw Error('MariaDB già migrato: riattivare db_enabled per evitare uso di SQLite obsoleto');
if(settings.enabled)photos.restore();
const initial=get();
const original=JSON.parse(initial.body);
const migrated=variants.initialize(catalog.migrate(JSON.parse(initial.body)));
variants.linkFilamentColors(migrated);
if(!require('node:util').isDeepStrictEqual(original,migrated)){
 const rollback=path.join(root,'catalog-before-migration-r'+initial.revision+'.json');
 if(!fs.existsSync(rollback)) atomic(rollback,JSON.stringify(initial));
}
orderStatus.normalizeData(orderCodes.normalize(photos.normalize(migrated)));
if(!require('node:util').isDeepStrictEqual(original,migrated)){
 await put(migrated,initial.revision+1);
 console.log('Migrazione dello stato completata');
}
// Serialize mutations, including legacy global revision checks.
let queue=Promise.resolve();const serial=fn=>(q,r,next)=>{const job=queue.then(()=>fn(q,r));queue=job.catch(()=>{});return job.catch(next)};
// Home Assistant integration: read-only bearer endpoint.
const haCrypto=require('node:crypto');
const orderPush=require('./order-push')(db,root);

function haSummary(orders){const pending=orders.filter(o=>!['Consegnato','Annullato'].includes(o.status));const count=status=>pending.filter(o=>o.status===status).length;return {pending:pending.length,to_print:count('Da stampare'),printing:count('In stampa'),post_production:count('Post-produzione'),to_pack:count('Da impacchettare'),ready:count('Pronto per la consegna'),orders:pending.map(o=>({id:o.id,orderCode:o.orderCode,source:o.source,date:o.date,shipBy:o.shipBy||null,status:o.status,items:o.items.map(i=>({name:i.name,qty:i.qty,printed:i.printed}))}))};}
app.get('/api/ha/summary',(q,r)=>{r.set('Cache-Control','no-store');const opts=haOptions(),expected=opts.ha_api_token,provided=q.headers.authorization||'';if(!opts.ha_enabled||typeof expected!=='string'||expected.length<32)return r.sendStatus(403);const a=Buffer.from('Bearer '+expected),b=Buffer.from(provided);if(a.length!==b.length||!haCrypto.timingSafeEqual(a,b))return r.sendStatus(401);r.json(haSummary(JSON.parse(get().body).orders));});
function recordOrderNotifications(data,before){
 const previous=new Set(before.orders.map(order=>order.id));
 const current=new Set(data.orders.map(order=>order.id));
 const changes=[
  ...data.orders.filter(order=>!previous.has(order.id)).map(order=>['created',order]),
  ...before.orders.filter(order=>!current.has(order.id)).map(order=>['deleted',order])
 ];
 const date=new Date().toISOString();
 const products=new Map(data.products.map(product=>[product.id,product]));
 const image=item=>{
  const product=products.get(item.productId??item.id);
  return item.photos?.[0]||item.photo||item.thumbnail||product?.photos?.[0]||product?.photo||product?.thumbnail;
 };
 const notifications=changes.map(([type,order])=>({
  id:haCrypto.randomUUID(),type,date,orderId:order.id,code:order.orderCode,customer:order.customer,salePrice:order.salePrice,
  items:order.items.map(item=>({name:item.name,qty:item.qty,photo:type==='created'?image(item):undefined,
   materials:item.filamentCosts?.length?item.filamentCosts.map(part=>({
    label:part.label||part.material,grams:part.grams
   })):(item.colors||[]).map(label=>({label}))}))
 }));
 data.orderNotifications=[...notifications,...(before.orderNotifications||[])].slice(0,200);
 return notifications;
}

app.get('/api/push-preview/:id',(q,r)=>{
 if(!orderPush.verifyPreview(q.params.id,q.query.expires,q.query.signature))return r.sendStatus(403);
 const notification=(JSON.parse(get().body).orderNotifications||[]).find(entry=>entry.id===q.params.id&&entry.type==='created');
 const files=[...new Set((notification?.items||[]).map(item=>item.photo)
  .filter(photo=>typeof photo==='string'&&photo.startsWith('/api/photos/')))]
  .slice(0,12).map(photo=>photos.file(photo.slice('/api/photos/'.length))).filter(Boolean);
 if(!files.length)return r.sendStatus(404);
 require('node:child_process').execFile('python3',[path.join(__dirname,'push-preview.py'),...files],
  {encoding:'buffer',timeout:4500,maxBuffer:512*1024},(error,output)=>{
   if(error||!output.length)return r.sendStatus(404);
   r.set('Cache-Control','private, no-store').type('jpeg').send(output);
  });
});

app.use(express.json({limit:'40mb'}));require('./auth')(app,root,()=>automatic(['users']));app.use(express.static('public'));app.use('/three',express.static('node_modules/three'));
const full=q=>q.actor.role==='admin'||(q.actor.role==='operator'&&q.actor.financial);
app.post('/api/photos', (q,r,next)=>full(q)?next():r.sendStatus(403),express.raw({type:'application/octet-stream',limit:'20mb'}),(q,r)=>{try{r.json({url:photos.store(q.body)})}catch(e){r.status(400).send(e.message)}});
app.get('/api/photos/:name',(q,r)=>{if(!full(q))return r.sendStatus(403);const f=photos.file(q.params.name);if(!f||!fs.existsSync(f))return r.sendStatus(404);r.set('Cache-Control','private, no-cache');r.sendFile(f,{cacheControl:false});});
app.put('/api/stl/:id',(q,r,next)=>full(q)?next():r.sendStatus(403),express.raw({type:'application/octet-stream',limit:'100mb'}),(q,r)=>{if(!/^[a-z0-9]+$/.test(q.params.id)||!Buffer.isBuffer(q.body)||!q.body.length)return r.sendStatus(400);const ext=q.query.format||'stl';if(!['stl','3mf'].includes(ext))return r.sendStatus(400);if(ext==='3mf'&&(q.body.length<4||q.body.readUInt32LE(0)!==0x04034b50))return r.sendStatus(400);const name=q.params.id+'.'+ext;atomic(path.join(stlDir,name),q.body);r.sendStatus(201)});
app.get('/api/stl/:id',(q,r)=>{if(!/^[a-z0-9]+$/.test(q.params.id))return r.sendStatus(400);const ext=q.query.format||'stl';if(!['stl','3mf'].includes(ext))return r.sendStatus(400);r.download(path.join(stlDir,q.params.id+'.'+ext))});
const readApi=require('./read-api'), readSync=readApi.create();
function updatePushDevice(action){
 return (q,r)=>{
  const token=q.body?.token;
  if(typeof token!=='string'||!/^[A-Za-z0-9_:\-.]{20,4096}$/.test(token))return r.sendStatus(400);
  if(action==='register'&&!orderPush.configured())return r.status(503).send('Invio push non configurato');
  orderPush[action](token,q.actor.id);
  r.json({ok:true});
 };
}
app.post('/api/v2/push-device',updatePushDevice('register'));
app.delete('/api/v2/push-device',updatePushDevice('remove'));
app.get('/api/v2/order-notifications',(q,r)=>{
 const financial=full(q);
 const notifications=JSON.parse(get().body).orderNotifications||[];
 r.set('Cache-Control','no-store');
 r.json({items:notifications.map(({salePrice,...notification})=>financial?{...notification,salePrice}:{...notification,items:notification.items.map(({photo,...item})=>item)})});
});
app.get('/api/v2/events',(q,r)=>{require('./revision-events').stream(q,r,()=>get().revision);});
app.get('/api/v2/revision',(q,r)=>{r.set('Cache-Control','no-store');r.json({revision:get().revision});});
app.get('/api/v2/sync',(q,r)=>{r.set('Cache-Control','no-store');r.json(readSync.sync(get(),full(q),q.query.token));});
app.get('/api/v2/catalog',(q,r)=>{if(!full(q))return r.sendStatus(403);const row=get(),d=readApi.project(row,true);r.set('Cache-Control','no-store');r.json({products:d.products,colors:d.colors,categories:d.categories,canonicalColors:d.canonicalColors,variants:d.variants,revision:row.revision});});
app.get('/api/v2/stats',(q,r)=>{
 if(!full(q))return r.sendStatus(403);
 const row=get();
 try{
  const report=require('./stats').report(JSON.parse(row.body),q.query);
  r.set('Cache-Control','no-store').json({...report,revision:row.revision});
 }catch(e){r.status(400).json({error:e.message});}
});
app.get('/api/v2/:kind',(q,r)=>{const kind=q.params.kind==='filaments'?'colors':q.params.kind;if(!readApi.kinds.includes(kind))return r.sendStatus(404);if(kind!=='orders'&&!full(q))return r.sendStatus(403);const row=get();try{r.set('Cache-Control','no-store');r.json({...readApi.page(readApi.project(row,full(q)),kind,q.query),revision:row.revision});}catch(e){r.status(400).json({error:e.message});}});
app.get('/api/v2/:kind/:id',(q,r)=>{const kind=q.params.kind==='filaments'?'colors':q.params.kind;if(!readApi.kinds.includes(kind))return r.sendStatus(404);if(kind!=='orders'&&!full(q))return r.sendStatus(403);const row=get(),item=readApi.project(row,full(q))[kind].find(x=>x.id===q.params.id);if(!item)return r.sendStatus(404);r.set('Cache-Control','no-store');r.json({item,revision:row.revision});});
app.get('/api/state',(q,r)=>{const s=get();r.json({data:readApi.project(s,full(q)),revision:s.revision})});
app.put('/api/state',serial(async(q,r)=>{const {data,revision}=q.body;if(!full(q))return r.sendStatus(403);if(!valid(data))return r.sendStatus(400);if(data.orders.some(o=>o.shipBy!=null&&(typeof o.shipBy!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(o.shipBy)||!Number.isFinite(Date.parse(o.shipBy))||new Date(o.shipBy).toISOString().slice(0,10)!==o.shipBy)))return r.status(400).send('Data spedizione non valida');try{photos.normalize(data)}catch(e){return r.status(400).send(e.message)};try{for(const o of data.orders){if(o.salePrice!=null&&!pricing.valid(o.salePrice))throw Error();pricing.normalize(o)}}catch{return r.status(400).send("Prezzo ordine non valido")}if(get().revision!==revision)return r.status(409).send('Dati modificati da un altro dispositivo. Ricarica.');const before=JSON.parse(get().body);try{
 catalog.applyProducts(data,before);
 variants.applyCatalogChanges(data,before);
 variants.applyOrderSnapshots(data,before);
 filamentStock.preserve(data,before);
 filamentStock.debit(data,before);
 }catch(e){return r.status(400).send(e.message)}try{orderCodes.normalize(data,before);orderStatus.normalizeData(data);const events=triggers.filter(k=>k!=='users'&&data[k].some(x=>!before[k].some(y=>y.id===x.id)));const notifications=recordOrderNotifications(data,before);await put(data,revision+1);void orderPush.publish(notifications);const backupOk=automatic(events.concat(JSON.stringify(before.products)!==JSON.stringify(data.products)?['products']:[],JSON.stringify(before.colors)!==JSON.stringify(data.colors)?['colors']:[]));q.audit("Salvataggio dati, revisione "+(revision+1));r.json({revision:revision+1,backupOk})}catch(e){console.error(e);r.status(500).send('Errore di persistenza: controlla il registro e riavvia prima di riprovare.');process.exitCode=1;setTimeout(()=>process.exit(1),100)}}));
// Record-level optimistic mutations, serialized with legacy writers.
app.post('/api/changes',serial(async(q,r)=>{
 if(!full(q))return r.sendStatus(403);
 const {changes}=q.body||{};let data,revision=get().revision;
 try{data=require('./changes').apply(JSON.parse(get().body),changes)}catch(e){return r.status(e.conflict?409:400).json({error:e.message})}
 if(!valid(data))return r.sendStatus(400);if(data.orders.some(o=>o.shipBy!=null&&(typeof o.shipBy!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(o.shipBy)||!Number.isFinite(Date.parse(o.shipBy))||new Date(o.shipBy).toISOString().slice(0,10)!==o.shipBy)))return r.status(400).send('Data spedizione non valida');try{photos.normalize(data)}catch(e){return r.status(400).send(e.message)};try{for(const o of data.orders){if(o.salePrice!=null&&!pricing.valid(o.salePrice))throw Error();pricing.normalize(o)}}catch{return r.status(400).send("Prezzo ordine non valido")}
 const before=JSON.parse(get().body);try{
 catalog.applyProducts(data,before);
 variants.applyCatalogChanges(data,before);
 variants.applyOrderSnapshots(data,before);
 filamentStock.preserve(data,before);
 filamentStock.debit(data,before);
 }catch(e){return r.status(400).send(e.message)}try{orderCodes.normalize(data,before);orderStatus.normalizeData(data);const events=triggers.filter(k=>k!=='users'&&data[k].some(x=>!before[k].some(y=>y.id===x.id)));const notifications=recordOrderNotifications(data,before);await put(data,revision+1);void orderPush.publish(notifications);const backupOk=automatic(events.concat(JSON.stringify(before.products)!==JSON.stringify(data.products)?['products']:[],JSON.stringify(before.colors)!==JSON.stringify(data.colors)?['colors']:[]));q.audit("Salvataggio dati, revisione "+(revision+1));r.json(q.body.sync===true?{...readSync.sync(get(),true,q.body.token),backupOk}:{revision:revision+1,backupOk,data})}catch(e){console.error(e);r.status(500).send('Errore di persistenza: controlla il registro e riavvia prima di riprovare.');process.exitCode=1;setTimeout(()=>process.exit(1),100)}
}));
app.post('/api/orders/cancellation',serial(async(q,r)=>{if(!full(q))return r.sendStatus(403);const {order,revision,restore,notes}=q.body;const row=get();if(row.revision!==revision)return r.sendStatus(409);const d=JSON.parse(row.body),o=d.orders.find(x=>x.id===order);if(!o)return r.sendStatus(404);if(restore===true){if(!o.cancellation)return r.sendStatus(400);o.status=o.cancellation.previousStatus||orderStatus.statuses[0];delete o.cancellation;}else{if(o.cancellation||typeof notes!=='string'||notes.length>4000)return r.sendStatus(400);o.cancellation={notes:notes.trim(),date:new Date().toISOString(),previousStatus:o.status};o.status='Annullato';}await put(d,row.revision+1);q.audit((restore?'Ripristino':'Annullamento')+' ordine '+order);r.json({ok:true});}));
app.post('/api/status',serial(async(q,r)=>{
 if(q.actor.role!=='operator'&&!full(q))return r.sendStatus(403);
 const {order,orders,revision,all,status,notes=''}=q.body;
 const ids=orders??[order];
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||
    ids.some(id=>typeof id!=='string'||!id)||all!==true||!orderStatus.statuses.includes(status)||
    typeof notes!=='string'||notes.length>4000)return r.sendStatus(400);
 const row=get();
 if(row.revision!==revision)return r.sendStatus(409);
 const data=JSON.parse(row.body),byId=new Map(data.orders.map(o=>[o.id,o]));
 const selected=ids.map(id=>byId.get(id));
 if(selected.some(o=>!o||o.cancellation))return r.sendStatus(400);
 const date=new Date().toISOString();
 for(const o of selected){
  if(status==='Annullato')o.cancellation={notes:full(q)?notes.trim():'',date,previousStatus:o.status};
  o.status=status;
 }
 await put(data,revision+1);
 q.audit('Stato ordine '+ids.join(', ')+' → '+status);
 r.json({ok:true});
}));
app.post('/api/printed',serial(async(q,r)=>{if(q.actor.role!=='operator'&&!full(q))return r.sendStatus(403);const {order,index,printed,revision}=q.body;const s=get();if(s.revision!==revision)return r.sendStatus(409);const d=JSON.parse(s.body),o=d.orders.find(o=>o.id===order);if(!o||o.cancellation||!Number.isInteger(index)||!o.items[index]||typeof printed!=='boolean')return r.sendStatus(400);o.items[index].printed=printed;orderStatus.normalize(o);await put(d,revision+1);q.audit('Stampa articolo ordine '+order);r.json({ok:true})}));
const admin=(q,r,next)=>q.actor?.role==='admin'?next():r.sendStatus(403);
function updateCategory(action){
 return serial(async(q,r)=>{
   const row=get();
   if(q.body?.revision!==row.revision) return r.sendStatus(409);
   const data=JSON.parse(row.body);
   let category;
   try{category=catalog.changeCategory(data,q.params.id,action,q.body);}
   catch(e){return r.status(e.status||400).json({error:e.message});}
   if(JSON.stringify(data)===row.body) return r.json({category,revision:row.revision});
   await put(data,row.revision+1);
   const backupOk=automatic(['products']);
   q.audit('Categoria '+(q.params.id||category.id)+' ('+action+')');
   r.status(action==='create'?201:200).json({category,revision:row.revision+1,backupOk});
 });
}
app.post('/api/v2/categories',admin,updateCategory('create'));
app.patch('/api/v2/categories/:id',admin,updateCategory('update'));
app.delete('/api/v2/categories/:id',admin,updateCategory('delete'));

function updateCanonicalColor(q,r){
 const row=get();
 if(q.body?.revision!==row.revision)return r.sendStatus(409);
 const data=JSON.parse(row.body);
 let color;
 try{color=variants.upsertColor(data,q.params.id,q.body);}
 catch(e){return r.status(e.status||400).json({error:e.message});}
 return saveCatalogRecord(q,r,row,data,'Colore canonico',color,q.params.id?200:201);
}

async function saveCatalogRecord(q,r,row,data,label,record,status){
 if(JSON.stringify(data)===row.body)return r.json({record,revision:row.revision});
 await put(data,row.revision+1);
 const backupOk=automatic(['products']);
 q.audit(label+' '+record.id);
 r.status(status).json({record,revision:row.revision+1,backupOk});
}

app.post('/api/v2/canonicalColors',admin,serial(updateCanonicalColor));
app.patch('/api/v2/canonicalColors/:id',admin,serial(updateCanonicalColor));
app.post('/api/v2/filaments/:id/stock',serial(async(q,r)=>{
 if(!full(q))return r.sendStatus(403);
 const row=get();
 if(q.body?.revision!==row.revision)return r.sendStatus(409);
 const data=JSON.parse(row.body),spool=data.colors.find(color=>color.id===q.params.id);
 if(!spool)return r.sendStatus(404);
 try{filamentStock.adjust(spool,q.body.action,q.body.kilos);}
 catch(e){return r.status(400).json({error:e.message});}
 if(JSON.stringify(data)===row.body)return r.json({record:spool,revision:row.revision});
 await put(data,row.revision+1);
 const backupOk=automatic(['colors']);
 q.audit('Giacenza filamento '+spool.id+' ('+q.body.action+')');
 r.json({record:spool,revision:row.revision+1,backupOk});
}));

app.post('/api/v2/variants',serial(async(q,r)=>{
 if(!full(q))return r.sendStatus(403);
 const row=get(),data=JSON.parse(row.body);
 let result;
 try{result=variants.createVariant(data,q.body??{});}
 catch(e){return r.status(e.status||400).json({error:e.message});}
 await saveCatalogRecord(q,r,row,data,'Variante',result.variant,result.created?201:200);
}));
const auditPhotos=require('./photo-audit'), photoDir=path.join(root,'photos'), photoHold=path.join(root,'photos-quarantine');
function photoStates(){const states=[JSON.parse(get().body)];if(fs.existsSync(backupFile))states.push(JSON.parse(fs.readFileSync(backupFile,'utf8')));return states;}
app.post('/api/photos-audit/quarantine',admin,serial(async(q,r)=>{try{const moved=auditPhotos.quarantine(photoDir,photoHold,photoStates(),q.body.names);q.audit('Foto in quarantena: '+moved.length);r.json({moved});}catch(e){r.status(400).send(e.message);}}));
app.post('/api/photos-audit/restore',admin,serial(async(q,r)=>{try{const ok=auditPhotos.restore(photoDir,photoHold,q.body.name);r.json({ok});}catch(e){r.status(400).send(e.message);}}));
app.get('/api/photos-audit',admin,serial(async(q,r)=>{try{const states=[JSON.parse(get().body)];if(fs.existsSync(backupFile))states.push(JSON.parse(fs.readFileSync(backupFile,'utf8')));r.set('Cache-Control','no-store');r.json({...auditPhotos.audit(photoDir,states),quarantine:auditPhotos.held(photoHold)});}catch(e){r.status(500).send('Analisi foto non disponibile');}}));
app.get('/api/backup/settings',admin,(q,r)=>{let last=null;try{last=JSON.parse(fs.readFileSync(backupFile,'utf8')).savedAt}catch{}r.json({...settings,last})});
app.put('/api/backup/settings',admin,(q,r)=>{const b=q.body;if(typeof b.enabled!=='boolean'||!keys.every(k=>typeof b.include?.[k]==='boolean')||!triggers.every(k=>typeof b.onCreate?.[k]==='boolean'))return r.sendStatus(400);const next={enabled:b.enabled,include:Object.fromEntries(keys.map(k=>[k,b.include[k]])),onCreate:Object.fromEntries(triggers.map(k=>[k,b.onCreate[k]]))};atomic(settingsFile,JSON.stringify(next));settings=next;r.json({ok:true})});
app.post('/api/backup/run',admin,(q,r)=>{try{snapshot();r.json({ok:true})}catch(e){console.error(e);r.status(500).send('Backup fallito')}});
// Shipping attachments: original bytes, generated storage names, authenticated access.
const crypto=require('crypto');
const shippingWrite=(q,r,next)=>['admin','operator'].includes(q.actor.role)?next():r.sendStatus(403);
const shippingOrder=q=>{const row=get(),d=JSON.parse(row.body);return {row,d,o:d.orders.find(o=>o.id===q.params.order)}};
const shippingTypes={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',webp:'image/webp'};
function shippingType(b){if(b.subarray(0,5).toString()==='%PDF-')return 'pdf';if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'png';if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpg';if(b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP')return 'webp';return null}
const labelPrint=require('./label-print'), printConfig=path.join(root,'cups.json');
const cupsSettings=()=>fs.existsSync(printConfig)?JSON.parse(fs.readFileSync(printConfig,'utf8')):null;
app.get('/api/labels/settings',shippingWrite,(q,r)=>r.json({configured:!!cupsSettings(),...(q.actor.role==='admin'?cupsSettings():{})}));
app.post('/api/labels/settings',admin,(q,r)=>{try{atomic(printConfig,JSON.stringify(labelPrint.config(q.body)));r.json({ok:true});}catch(e){r.status(400).send(e.message);}});
app.post('/api/labels/:action',shippingWrite,serial(async(q,r)=>{
 const action=q.params.action;
 if(!['preview','print'].includes(action))return r.sendStatus(404);
 try{
  const row=get();
  const data=JSON.parse(row.body);
  const spec=labelPrint.validate(q.body,data.orders,shippingDir);
  if(action==='preview'){
   const pdf=await labelPrint.generate(spec,file=>fs.readFileSync(file));
   return r.type('application/pdf').set('Cache-Control','no-store').send(pdf);
  }
  const cups=cupsSettings();
  if(!cups)throw Error('Configurare CUPS prima della stampa');
  await labelPrint.generate(spec,async file=>{
   const job=await labelPrint.submit(cups,file);
   let warning;
   try{
    labelPrint.markPrinted(data.orders,spec.items,new Date().toISOString());
    await put(data,row.revision+1);
   }catch(error){
    console.error('Stato stampa etichette non salvato',job,error);
    warning='CUPS ha ricevuto il lavoro. Aggiornamento dello stato delle etichette fallito.';
   }
   r.json({job,warning});
  });
 }catch(error){
  if(r.headersSent)console.error('Pulizia del PDF dopo l’invio in stampa',error);
  else r.status(400).send(error.message);
 }
}));
app.post('/api/orders/:order/shipping',shippingWrite,express.raw({type:'application/octet-stream',limit:'10mb'}),serial(async(q,r)=>{const {row,d,o}=shippingOrder(q);if(!o)return r.sendStatus(404);if(!Buffer.isBuffer(q.body)||!q.body.length)return r.sendStatus(400);const ext=shippingType(q.body);if(!ext)return r.status(400).send('Formato non supportato: PDF, PNG, JPEG o WebP');const list=o.shipping||[];if(list.length>=20)return r.status(400).send('Massimo 20 allegati per ordine');let name;try{name=decodeURIComponent(q.headers['x-file-name']||'')}catch{return r.sendStatus(400)}name=Array.from(name.replace(/[\x00-\x1f\x7f/\\]/g,'_')).slice(0,180).join('')||'Etichetta.'+ext;const file=crypto.randomBytes(16).toString('hex')+'.'+ext;try{atomic(path.join(shippingDir,file),q.body);o.shipping=[...list,{file,name,size:q.body.length,type:ext,addedAt:new Date().toISOString()}];orderCodes.normalize(d);await put(d,row.revision+1);q.audit('Allegato spedizione aggiunto a ordine '+o.id);r.json({ok:true})}catch(e){console.error(e);r.status(500).send('Salvataggio allegato fallito')}}));
app.get('/api/orders/:order/shipping/:file',(q,r)=>{const {o}=shippingOrder(q),a=o?.shipping?.find(x=>x.file===q.params.file);if(!a||!(/^[a-f0-9]{32}\.(pdf|png|jpg|webp)$/.test(a.file)))return r.sendStatus(404);r.type(shippingTypes[a.file.split('.').pop()]);if(q.query.download==='1')return r.download(path.join(shippingDir,a.file),a.name);r.set('Content-Security-Policy',"default-src 'none'; sandbox");r.sendFile(path.join(shippingDir,a.file))});
app.patch('/api/orders/:order/shipping/:file/printed',shippingWrite,serial(async(q,r)=>{
 const {row,d,o}=shippingOrder(q),label=o?.shipping?.find(entry=>entry.file===q.params.file);
 if(!label)return r.sendStatus(404);
 const printed=q.body?.printed;
 if(typeof printed!=='boolean')return r.sendStatus(400);
 if(printed!==(label.printedAt!=null)){
  if(printed)label.printedAt=new Date().toISOString();
  else delete label.printedAt;
  await put(d,row.revision+1);
  q.audit((printed?'Etichetta segnata come stampata':'Stato stampa etichetta azzerato')+' per ordine '+o.id);
 }
 r.json({printedAt:label.printedAt??null});
}));
app.delete('/api/orders/:order/shipping/:file',shippingWrite,serial(async(q,r)=>{const {row,d,o}=shippingOrder(q);if(!o||!o.shipping?.some(x=>x.file===q.params.file))return r.sendStatus(404);o.shipping=o.shipping.filter(x=>x.file!==q.params.file);await put(d,row.revision+1);q.audit('Allegato spedizione rimosso da ordine '+o.id);r.json({ok:true})}));
app.use((err,q,r,next)=>{console.error('Errore richiesta',q.method,q.path,err);if(r.headersSent)return next(err);if(/^\/(admin|auth|account|api)(\/|$)/.test(q.path))return r.status(err.status>=400&&err.status<600?err.status:500).json({error:'Errore server: controlla il registro add-on'});next(err)});
app.listen(8080,'0.0.0.0');

}
start().catch(e=>{console.error('Avvio fallito:',e);process.exit(1)});
