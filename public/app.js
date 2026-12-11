let draftShipBy='';
const materials=['PLA','PLA+','PLA Matte','PLA Silk','PETG','ABS','ASA','TPU','PA','PC'];
const spoolFinishes=['Standard','Silk','Traslucido','Opaco','Metallico','Lucido','Glitter','Marmo','Legno'];
function finishField(value=''){
 return `<label>Finitura <input name="finish" list="filamentFinishes" maxlength="40" value="${esc(value)}" placeholder="Es. Silk o Opaco"></label><datalist id="filamentFinishes">${spoolFinishes.map(finish=>`<option value="${finish}">`).join('')}</datalist>`;
}
function materialFields(value='PLA'){const custom=!materials.includes(value);return `<label>Materiale <select name="materialChoice" onchange="this.form.elements.materialCustom.hidden=this.value!=='__other';this.form.elements.materialCustom.required=this.value==='__other'">${opts(materials,value)}<option value="__other" ${custom?'selected':''}>Altro</option></select><input name="materialCustom" placeholder="Materiale personalizzato" ${custom?'required':'hidden'} value="${custom?esc(value):''}"></label>`}
function readMaterial(f){return String(f.get('materialChoice')==='__other'?f.get('materialCustom'):f.get('materialChoice')).trim()}
function spool(c){let hex=/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(c.hex||'')?c.hex:'#888888';const tag=String(c.material||'');const w=Math.min(116,Math.max(52,tag.length*12+16));return `<svg class="filament-spool" viewBox="0 0 120 108" role="img" aria-label="${esc(tag)}"><circle cx="60" cy="47" r="43" fill="#30343a"/><circle cx="60" cy="47" r="35" fill="${hex}"/>${[23,27,31].map(r=>`<circle cx="60" cy="47" r="${r}" fill="none" stroke="white" opacity=".24" stroke-width="1.5"/>`).join('')}<circle cx="60" cy="47" r="13" fill="#30343a"/><circle cx="60" cy="47" r="6" fill="#a3a6aa"/>${tag?`<rect x="${60-w/2}" y="80" width="${w}" height="27" rx="6" fill="#30343a"/><text x="60" y="99" fill="white" font-size="${Math.min(21, (w-10)/(Math.max(1,tag.length)*.62))}" font-weight="700" text-anchor="middle">${esc(tag)}</text>`:''}</svg>`}
function itemSpools(i){return (i.filamentCosts||[]).map(p=>{const c=data.colors.find(c=>c.id===p.id);return c?spool(c):''}).join('')}
function orderPhoto(i){return pic(i)||pic(data.products.find(p=>p.id===i.id)||{})}
async function sendShipping(order,files){for(const f of files){if(f.size>10*1024*1024)throw Error(f.name+': massimo 10 MB');const r=await fetch('/api/orders/'+encodeURIComponent(order)+'/shipping',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(f.name)},body:f});if(!r.ok)throw Error(f.name+': '+(await r.text()).slice(0,200))}}

function shippingDateLabel(o){return o.shipBy?o.shipBy.split('-').reverse().join('/'):'Non impostata'}
function shippingDateColor(o){if(!o.shipBy||orderGroup(o)!=='active')return 'inherit';const n=new Date(),today=Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()),days=(Date.parse(o.shipBy)-today)/86400000;return days<0?'#ef4444':days<=3?'#f59e0b':'#16a34a'}
const statusColors=['#a3a3a3','#2196f3','#9865df','#ff9800','#ffc107','#00a99a','#16a34a','#ef4444'];const statusPaths=["<path d=\"M4 4h16l2 10v6H2v-6zM2 14h6l2 3h4l2-3h6\"/>", "<path d=\"M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1\"/>", "<path d=\"m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5\"/>", "<path d=\"M14 6a5 5 0 0 0-6 6L3 17a2.8 2.8 0 0 0 4 4l5-5a5 5 0 0 0 6-6l-3 3-4-4z\"/>", "<path d=\"M3 5h18v16H3zM3 5l3-3h12l3 3M9 5v6h6V5\"/>", "<path d=\"M2 5h13v13H2zM15 10h4l3 4v4h-7\"/><circle cx=\"6\" cy=\"18\" r=\"2\"/><circle cx=\"18\" cy=\"18\" r=\"2\"/>", "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m8 12 3 3 5-6\"/>", "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m9 9 6 6m0-6-6 6\"/>"];function statusIcon(s){return `<svg class="status-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${statusPaths[statuses.indexOf(s)]||statusPaths[0]}</svg>`}function statusBadge(s){return `<span class="status-badge" style="--status:${statusColors[statuses.indexOf(s)]||'#64748b'}">${statusIcon(s)}${esc(s)}</span>`}function orderBadges(order,index,full){
 if(order.cancellation||(!full&&me.role!=='operator'))return statusBadge(order.status);
 const tint=statusColors[statuses.indexOf(order.status)]||'#64748b';
 return `<button type="button" class="status-badge status-badge-editable" style="--status:${tint}" aria-haspopup="dialog" title="Cambia stato ordine"
 onclick="event.preventDefault();event.stopPropagation();chooseWebOrderStatus(${index},${full})">${statusIcon(order.status)}${esc(order.status)}<span aria-hidden="true">▾</span></button>`;
}
let estimateVolume=0;window.showWeightEstimate=v=>{estimateVolume=v;const el=$('#weightEstimate');if(el){el.hidden=!(v>0);calcWeight()}};function calcWeight(){const d=Number($('#density').value),f=Number($('#solidFraction').value);$('#estimatedWeight').textContent=(estimateVolume*d*f/100).toFixed(2)+' g';}function useWeight(){const n=estimateVolume*Number($('#density').value)*Number($('#solidFraction').value)/100;if(Number.isFinite(n)&&n>=0)$('#product [name=grams]').value=n.toFixed(2)}
const originalFetch=window.fetch.bind(window);window.fetch=async (url,opts={})=>{const r=await originalFetch(url,{...opts,headers:{...opts.headers,'X-BD-Request':'1'}});if(r.status===401)location.replace('/login');return r};
const statuses=['Ordine ricevuto','Da stampare','In stampa','Post-produzione','Da impacchettare','Pronto per la consegna','Consegnato','Annullato'];let data,revision,page='Dashboard',draft=[],selected=null,productQueries={Catalogo:'','Nuovo ordine':''};const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2),money=n=>Number(n||0).toFixed(2)+' €',opts=(a,v)=>a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
let me, savedBase, saveQueue=Promise.resolve(true), pendingSaves=0;
let syncToken=null;
function expandSync(result,base){if(result.data){syncToken=result.token||null;return result;}const next=structuredClone(base);for(const [kind,p] of Object.entries(result.patches)){const m=new Map(next[kind].map(x=>[x.id,x]));for(const id of p.remove)m.delete(id);for(const x of p.upsert)m.set(x.id,x);next[kind]=p.ids.map(id=>{if(!m.has(id))throw Error('Sincronizzazione incompleta');return m.get(id)});}syncToken=result.token;return {...result,data:next};}
async function readState(){let r=await fetch('/api/v2/sync'+(syncToken?'?token='+encodeURIComponent(syncToken):''),{cache:'no-store'});if(r.status===404)r=await fetch('/api/state',{cache:'no-store'});if(!r.ok)throw Error('Lettura dati non riuscita: '+r.status);return expandSync(await r.json(),savedBase);}

async function load(){await saveQueue;if(savedBase&&!orderSync.equal(data,savedBase)){alert('Sono presenti modifiche locali non salvate. Riprova il salvataggio prima di ricaricare.');return;}me=await(await fetch('/auth/me')).json();const state=await readState();data=state.data;revision=state.revision;savedBase=structuredClone(data);if((me.role==='admin'||(me.role==='operator'&&me.financial))&&orderCosts.fill(data))await save();else render()}
async function saveOnce(){const local=structuredClone(data),base=structuredClone(savedBase);try{const changes=[];for(const kind of ['products','colors','orders']){const b=new Map(base[kind].map(x=>[x.id,x])),l=new Map(local[kind].map(x=>[x.id,x]));for(const id of new Set([...b.keys(),...l.keys()])){const before=b.get(id)??null,after=l.get(id)??null;if(!orderSync.equal(before,after))changes.push({kind,id,before,after});}}if(!changes.length)return true;const r=await fetch('/api/changes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({changes,sync:true,token:syncToken})});if(!r.ok)throw Error(await r.text());const result=expandSync(await r.json(),base);revision=result.revision;savedBase=structuredClone(result.data);data=orderSync.merge(local,data,result.data);if(result.backupOk===false)alert('Dati salvati, ma backup automatico fallito.');return true;}catch(e){alert('Salvataggio non riuscito: '+e.message+' Le modifiche restano in questa pagina.');return false}}

function save(){pendingSaves++;const job=saveQueue.then(saveOnce).finally(()=>{pendingSaves--;if(!pendingSaves)render()});saveQueue=job.catch(()=>false);return job}
function dashboardOrders(status){orderQuery=orderFrom=orderTo="";orderState=status;orderTab=status==="Consegnato"?"completed":status==="Annullato"?"cancelled":"active";go("Ordini")}
function dashboardMatches(o,s){return orderGroup(o)===(s==="Consegnato"?"completed":s==="Annullato"?"cancelled":"active")&&o.status===s}
function go(p){if(p==='Nuovo ordine'&&page!==p){editBase=null;draft=[];draftPrice=null;draftShipBy='';orderFields={};orderFiles=[];selected=null;}editingProduct=null;page=p;render()}function remove(k,i){if(confirm('Eliminare?')){data[k].splice(i,1);save()}}async function photo(f){if(f.size>20*1024*1024)throw Error('Massimo 20 MB');const r=await fetch('/api/photos',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:f});if(!r.ok)throw Error(await r.text());return (await r.json()).url;}function modelExt(p){return p.modelFormat==='3mf'?'3mf':'stl'}function modelURL(p){return '/api/stl/'+encodeURIComponent(p.stl)+'?format='+modelExt(p)}function productPhotos(p){return Array.isArray(p.photos)?p.photos.filter(Boolean).slice(0,3):p.photo?[p.photo]:[]}function pic(p){const src=productPhotos(p)[0]||p.thumbnail;return src?`<img loading="lazy" src="${esc(src)}" alt="${esc(p.name||'Prodotto')}">`:''}function gallery(p,i){const photos=productPhotos(p);if(photos.length<2){const image=pic(p);return image?`<button type="button" class="catalog-photo-link" aria-label="Apri dettaglio: ${esc(p.name)}" onclick="editProduct(${i})">${image}</button>`:'';}return `<div class="photo-gallery" data-slide="0"><button type="button" class="catalog-photo-link" aria-label="Apri dettaglio: ${esc(p.name)}" onclick="editProduct(${i})"><img loading="lazy" src="${esc(photos[0])}" alt="${esc(p.name)}"></button><button type="button" class="prev" aria-label="Foto precedente" onclick="slidePhoto(this,${i},-1)">‹</button><button type="button" class="next" aria-label="Foto successiva" onclick="slidePhoto(this,${i},1)">›</button><span aria-live="polite">1 / ${photos.length}</span></div>`}function slidePhoto(button,i,delta){const g=button.closest('.photo-gallery'),photos=productPhotos(data.products[i]);const n=(Number(g.dataset.slide)+delta+photos.length)%photos.length;g.dataset.slide=n;g.querySelector('img').src=photos[n];g.querySelector('span').textContent=`${n+1} / ${photos.length}`}function photoFields(p){const photos=productPhotos(p);return `<fieldset class="photo-fields multi-photo-fields"><legend>Foto prodotto (massimo 3)</legend><label>Seleziona immagini (anche più di una)<input type="file" id="productPhotoPicker" accept="image/*" multiple></label><small>Su PC usa Ctrl o Shift per selezionare più file. Puoi aggiungere immagini anche in più selezioni.</small><div id="productPhotoCount" aria-live="polite"></div><div id="productPhotoList" class="product-photo-list"></div></fieldset>`}
function initProductPhotos(p,root=document){const entries=productPhotos(p).map(src=>({src})),picker=root.querySelector('#productPhotoPicker'),list=root.querySelector('#productPhotoList'),count=root.querySelector('#productPhotoCount');function draw(){count.textContent=entries.length+' / 3 fotografie';picker.disabled=entries.length>=3;list.replaceChildren();entries.forEach((entry,i)=>{const slot=document.createElement('div');slot.className='photo-slot';const img=document.createElement('img');img.src=entry.src;img.alt='Foto '+(i+1);const btn=document.createElement('button');btn.type='button';btn.textContent='Rimuovi foto '+(i+1);btn.onclick=()=>{entries.splice(i,1);if(entry.file)URL.revokeObjectURL(entry.src);draw()};img.style.transform=`rotate(${entry.angle||0}deg)`;const controls=document.createElement('div');controls.className='line';for(const delta of [-90,90]){const rotate=document.createElement('button');rotate.type='button';rotate.textContent=delta<0?'↶ 90°':'↷ 90°';rotate.setAttribute('aria-label',delta<0?'Ruota a sinistra':'Ruota a destra');rotate.onclick=()=>{entry.angle=((entry.angle||0)+delta+360)%360;draw()};controls.append(rotate)}controls.append(btn);slot.append(img,controls);list.append(slot)})}picker.onchange=()=>{const files=Array.from(picker.files);picker.value='';if(files.length+entries.length>3){alert('Puoi aggiungere ancora '+(3-entries.length)+' foto. Riduci la selezione o rimuovi una foto.');return}for(const file of files)entries.push({file,src:URL.createObjectURL(file)});draw()};draw();return entries}
async function rotatedPhoto(entry){const img=new Image();img.src=entry.src;await img.decode();const angle=entry.angle||0,c=document.createElement('canvas'),swap=angle%180!==0;c.width=swap?img.naturalHeight:img.naturalWidth;c.height=swap?img.naturalWidth:img.naturalHeight;const ctx=c.getContext('2d');ctx.translate(c.width/2,c.height/2);ctx.rotate(angle*Math.PI/180);ctx.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);return await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Rotazione fallita')),'image/png'));}
async function collectPhotos(entries){if(entries.length>3)throw Error('Massimo 3 foto per prodotto');return Promise.all(entries.map(async entry=>{if(!entry.file&&!entry.angle)return entry.src;try{return await photo(entry.angle?await rotatedPhoto(entry):entry.file)}catch{throw Error('Immagine non leggibile: '+(entry.file?.name||'foto esistente'))}}))}
function listTotal(o){return Math.round(o.items.reduce((s,i)=>s+i.price*i.qty,0)*100)/100}function total(o){return validNumber(o.salePrice)?o.salePrice:listTotal(o)}let draftPrice=null;function editSale(n,el){const value=el.valueAsNumber;if(!el.checkValidity()||!orderPricing.valid(value)){alert("Prezzo finale non valido");el.value=total(data.orders[n]);return}data.orders[n].salePrice=value;orderPricing.normalize(data.orders[n]);save()}function adjustment(o){const l=listTotal(o),d=Math.round((total(o)-l)*100)/100;return (d<0?'Sconto':d>0?'Sovrapprezzo':'Variazione')+': '+money(Math.abs(d))+' · '+(l?(d/l*100).toFixed(2)+'%':'—')}function updateSale(){const el=$('#salePrice');draftPrice=el.value===''?null:Number(el.value);const o={items:draft,salePrice:draftPrice};$('#saleSummary').textContent=adjustment(o)+' · '+costSummary(o)}function allocatedRows(o){if(o.cancellation)return [];const base=listTotal(o),target=Math.round(total(o)*100);let cumulative=0,previous=0;return o.items.map((i,j)=>{cumulative+=base?i.price*i.qty/base:1/o.items.length;const next=j===o.items.length-1?target:Math.round(target*cumulative);const saleRevenue=(next-previous)/100;previous=next;return {...i,status:o.status,saleRevenue}})}function modelName(p){return p.modelFilename||p.name+'.'+modelExt(p)}
function normalizeSearch(s){return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
let catalogPage=1;
const catalogFilters={category:'',status:'active',sort:'name'};
const modelLabel=p=>p.modelId==null?'':String(p.modelId).padStart(4,'0');
const categoryLabel=id=>(data.categories||[]).find(c=>c.id===id)?.name||'Altro';
function categoryOptions(selected,all=false){
 const categories=data.categories||[];
 return categories.filter(c=>all||c.active||c.id===selected).map(c=>
  `<option value="${esc(c.id)}" ${c.id===selected?'selected':''}>${esc(c.name)}${c.active?'':' (disattivata)'}</option>`).join('');
}
function categoryField(selected='99',allowCreate=false){
 if(!(data.categories||[]).length)return '';
 return `<div class="category-picker-field"><span>Categoria</span><input type="hidden" name="categoryId" value="${esc(selected)}">
 <button type="button" onclick="pickProductCategory(this,${allowCreate})">${esc(categoryLabel(selected))} ▾</button></div>`;
}
function pickProductCategory(button,allowCreate){
 const field=button.parentElement.querySelector('[name=categoryId]');
 const canCreate=allowCreate&&me.role==='admin';
 const dialog=document.createElement('dialog');
 dialog.className='product-category-dialog';
 dialog.innerHTML=`<form><h3>Scegli categoria</h3><label>Nome o codice <input name="search" type="search" maxlength="100" autocomplete="off"></label>
 <div data-category-results></div><p data-category-error role="status"></p><div class="line">
 ${canCreate?'<button type="button" class="primary" data-create hidden>Crea categoria</button>':''}
 <button type="button" data-close>Annulla</button></div></form>`;
 const form=dialog.querySelector('form'),search=form.elements.search,results=dialog.querySelector('[data-category-results]');
 const create=dialog.querySelector('[data-create]'),close=dialog.querySelector('[data-close]');
 const error=dialog.querySelector('[data-category-error]');
 function select(category){
  field.value=category.id;
  button.textContent=category.name+' ▾';
  dialog.close();
 }
 function draw(){
  const query=normalizeSearch(search.value).trim();
  const categories=data.categories||[];
  const matches=categories.filter(c=>(c.active||c.id===field.value)&&normalizeSearch(c.name+' '+c.id).includes(query));
  results.replaceChildren();
  for(const category of matches){
   const option=document.createElement('button');
   option.type='button';
   option.textContent=category.id+' · '+category.name+(category.active?'':' (disattivata)');
   option.setAttribute('aria-pressed',String(category.id===field.value));
   option.onclick=()=>select(category);
   results.append(option);
  }
  if(!matches.length)results.textContent='Nessuna categoria trovata';
  if(create)create.hidden=!query||categories.some(c=>normalizeSearch(c.name).trim()===query);
 }
 search.oninput=draw;
 close.onclick=()=>dialog.close();
 dialog.onclose=()=>dialog.remove();
 let creating=false;
 dialog.oncancel=e=>{if(creating)e.preventDefault();};
 form.onsubmit=e=>e.preventDefault();
 if(create)create.onclick=async()=>{
  if(create.hidden||creating)return;
  const name=search.value.trim();
  creating=true;
  create.disabled=close.disabled=search.disabled=true;
  error.textContent='';
  try{
   await saveQueue;
   if(!orderSync.equal(data,savedBase))throw Error('Salva prima le modifiche locali');
   const result=await postJSON('/api/v2/categories',{revision,name,active:true});
   const category=result.category;
   data.categories=[...(data.categories||[]),category];
   savedBase.categories=structuredClone(data.categories);
   revision=result.revision;
   syncToken=null;
   select(category);
   if(result.backupOk===false)alert('Categoria salvata, ma backup automatico fallito');
  }catch(failure){error.textContent=failure.message;}
  finally{creating=false;create.disabled=close.disabled=search.disabled=false;}
 };
 draw();
 document.body.append(dialog);dialog.showModal();search.focus();
}
function catalogDate(value){
 return value?new Date(value).toLocaleString('it-IT'):'Sconosciuta';
}
function changeCatalogFilter(key,value){
 catalogFilters[key]=value;
 catalogPage=1;
 searchProducts(productQueries.Catalogo);
}
function catalogControls(){
 return `<div class="line"><label>Categoria <select onchange="changeCatalogFilter('category',this.value)"><option value="">Tutte</option>${categoryOptions(catalogFilters.category,true)}</select></label>
 <label>Stato <select onchange="changeCatalogFilter('status',this.value)">${[['active','Attivi'],['archived','Archiviati'],['all','Tutti']].map(([value,label])=>`<option value="${value}" ${catalogFilters.status===value?'selected':''}>${label}</option>`).join('')}</select></label>
 <label>Ordina per <select onchange="changeCatalogFilter('sort',this.value)">${[['name','Nome'],['price','Prezzo'],['date','Data inserimento'],['sales','Popolarità']].map(([value,label])=>`<option value="${value}" ${catalogFilters.sort===value?'selected':''}>${label}</option>`).join('')}</select></label>
 ${(data.categories||[]).some(c=>c.active)?'<button type="button" onclick="reclassifyCatalog()">Riclassifica selezionati</button>':''}</div>`;
}
function applyCatalogSearch(terms){
 const sales=new Map();
 if(catalogFilters.sort==='sales'){
  for(const order of data.orders){
   if(order.status==='Annullato'||order.cancellation)continue;
   for(const item of order.items||[]){
    const id=item.productId??item.id;
    sales.set(id,(sales.get(id)||0)+(Number(item.qty)||0));
   }
  }
 }
 const grid=$('.catalog-grid'),visible=[];
 for(const element of grid.querySelectorAll('[data-product-index]')){
  const p=data.products[Number(element.dataset.productIndex)];
  const status=catalogFilters.status;
  const hay=normalizeSearch([p.name,p.description,p.modelId,modelLabel(p)].join(' '));
  element.hidden=(status!=='all'&&(p.archived===true)!==(status==='archived'))
   ||(catalogFilters.category&&p.categoryId!==catalogFilters.category)||!terms.every(t=>hay.includes(t));
  if(!element.hidden)visible.push([element,p]);
 }
 const name=(a,b)=>String(a.name||'').localeCompare(String(b.name||''),'it');
 visible.sort(([,a],[,b])=>{
  switch(catalogFilters.sort){
   case 'price': return Number(a.price)-Number(b.price)||name(a,b);
   case 'date': return String(b.createdAt||'').localeCompare(String(a.createdAt||''))||name(a,b);
   case 'sales': return (sales.get(b.id)||0)-(sales.get(a.id)||0)||name(a,b);
   default: return name(a,b);
  }
 });
 const pages=Math.max(1,Math.ceil(visible.length/20));
 catalogPage=Math.min(catalogPage,pages);
 visible.forEach(([element],index)=>{
  grid.append(element);
  element.hidden=index<(catalogPage-1)*20||index>=catalogPage*20;
 });
 let pager=$('#catalogPager');
 if(!pager){pager=document.createElement('div');pager.id='catalogPager';grid.after(pager);}
 pager.innerHTML=`<button ${catalogPage<=1?'disabled':''} onclick="catalogPage--;searchProducts(productQueries.Catalogo)">Precedente</button> ${catalogPage} / ${pages} <button ${catalogPage>=pages?'disabled':''} onclick="catalogPage++;searchProducts(productQueries.Catalogo)">Successiva</button>`;
 return visible.length;
}
function toggleArchive(index){
 const p=data.products[index];
 if(p.archived||confirm('Archiviare il prodotto? Rimarrà negli ordini esistenti.')){
  data.products[index]={...p,archived:!p.archived};save();
 }
}
function reclassifyCatalog(){
 const products=[...document.querySelectorAll('[data-reclassify]:checked')].map(e=>e.dataset.reclassify);
 if(!products.length)return alert('Seleziona almeno un prodotto');
 const dialog=document.createElement('dialog');
 dialog.innerHTML=`<form><h3>Riclassifica ${products.length} prodotti</h3>${categoryField()}<button>Conferma</button> <button type="button" data-close>Annulla</button></form>`;
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 dialog.onclose=()=>dialog.remove();
 dialog.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  const categoryId=new FormData(e.target).get('categoryId');
  const ids=new Set(products);
  data.products=data.products.map(p=>ids.has(p.id)?{...p,categoryId}:p);
  dialog.close();
  save();
 };
 document.body.append(dialog);dialog.showModal();
}
function materialCodeForVariant(value){
 return String(value??'').trim().toUpperCase().split(/[\s+_-]+/,1)[0];
}
function variantMatchesFilaments(variant,filamentIds){
 const filaments=filamentIds.map(id=>data.colors.find(filament=>filament.id===id));
 if(filaments.some(filament=>!filament?.canonicalColorId))return false;
 const actual=new Set(filaments.map(filament=>materialCodeForVariant(filament.material)+'/'+filament.canonicalColorId));
 const expected=new Set(variant.parts.map(part=>part.material+'/'+part.colorId));
 return actual.size===expected.size&&[...actual].every(part=>expected.has(part));
}
async function requestVariant(productId,parts){
 await saveQueue;
 if(!orderSync.equal(data,savedBase))throw Error('Salva prima le modifiche locali');
 const result=await postJSON('/api/v2/variants',{productId,parts});
 const upsert=list=>[...(list||[]).filter(variant=>variant.id!==result.record.id),result.record];
 data.variants=upsert(data.variants);
 savedBase.variants=structuredClone(data.variants);
 if(result.revision===revision+1)revision=result.revision;
 syncToken=null;
 return result.record;
}
function renderVariants(view){
 const variants=data.variants||[];
 const products=new Map(data.products.map(product=>[product.id,product]));
 const colors=new Map((data.canonicalColors||[]).map(color=>[color.id,color]));
 const colorOptions=[...colors.values()].map(color=>`<option value="${esc(color.id)}">${esc(color.id)} · ${esc(color.name)}</option>`).join('');
 const component=()=>`<div class="line" data-component><label>Materiale <input name="material" list="skuMaterials" required></label><label>Colore <select name="colorId" required>${colorOptions}</select></label><button type="button" onclick="this.closest('[data-component]').remove()">Rimuovi</button></div>`;
 view.innerHTML=`<section><h2>SKU e varianti</h2><form id="newVariant"><label>Modello <select name="productId" required><option value="">Seleziona</option>${data.products.filter(p=>!p.archived).map(p=>`<option value="${esc(p.id)}">${esc(modelLabel(p))} · ${esc(p.name)}</option>`).join('')}</select></label><datalist id="skuMaterials">${[...new Set(data.colors.map(c=>c.material).filter(Boolean))].map(m=>`<option value="${esc(m)}">`).join('')}</datalist><div id="variantComponents">${component()}</div><button type="button" id="addComponent">Aggiungi componente</button> <button type="submit" ${colors.size?'':'disabled'}>Crea variante</button></form>${colors.size?'':'<p>Configura prima almeno un colore canonico.</p>'}</section>
 <section><label>Cerca SKU, alias o prodotto <input id="variantSearch" type="search"></label>${variants.map(v=>`<article data-search="${esc(normalizeSearch([v.sku,products.get(v.productId)?.name,...v.aliases].join(' ')))}"><strong>${esc(v.sku)}</strong> · ${esc(products.get(v.productId)?.name||'Modello non disponibile')}<p>${v.parts.map(p=>esc(p.material+' · '+(colors.get(p.colorId)?.name||p.colorId))).join(' + ')}</p>${v.aliases.length?`<small>SKU precedenti: ${esc(v.aliases.join(', '))}</small>`:''}</article>`).join('')||'<p>Nessuna variante.</p>'}</section>`;
 view.querySelector('#addComponent').onclick=()=>view.querySelector('#variantComponents').insertAdjacentHTML('beforeend',component());
 view.querySelector('#variantSearch').oninput=e=>{
  const term=normalizeSearch(e.target.value.trim());
  for(const row of view.querySelectorAll('[data-search]'))row.hidden=!row.dataset.search.includes(term);
 };
 view.querySelector('#newVariant').onsubmit=async e=>{
  e.preventDefault();
  const button=e.target.querySelector('[type=submit]');
  button.disabled=true;
  try{
   const parts=[...e.target.querySelectorAll('[data-component]')].map(row=>({
    material:row.querySelector('[name=material]').value,colorId:row.querySelector('[name=colorId]').value
   }));
   await requestVariant(e.target.elements.productId.value,parts);
   render();
  }catch(error){alert(error.message);}
  finally{button.disabled=false;}
 };
}
function refreshDraftVariants(preferred){
 const picker=$('#draftVariant');
 if(!picker)return;
 const selectedId=preferred??picker.value;
 const model=data.products[selected];
 const filamentIds=selectedParts().map(part=>part.id);
 const options=(data.variants||[]).filter(v=>v.productId===model?.id&&variantMatchesFilaments(v,filamentIds));
 picker.innerHTML='<option value="">Nessuna variante</option>'+options.map(v=>`<option value="${esc(v.id)}">${esc(v.sku)}</option>`).join('');
 picker.value=options.some(v=>v.id===selectedId)?selectedId:'';
 $('#createDraftVariant').disabled=!model||model.archived||!filamentIds.length||!filamentIds.every(id=>data.colors.some(c=>c.id===id&&c.canonicalColorId));
}
async function createDraftVariant(button){
 const productId=data.products[selected]?.id;
 const parts=selectedParts().map(part=>({filamentId:part.id}));
 button.disabled=true;
 try{
  const result=await requestVariant(productId,parts);
  if(data.products[selected]?.id===productId)refreshDraftVariants(result.id);
 }catch(error){alert(error.message);}
 finally{if(button.isConnected)refreshDraftVariants();}
}
function renderCategories(view){
 view.innerHTML=`<section><h2>Categorie</h2><form id="newCategory"><label>Nome <input name="name" required maxlength="100"></label><button>Aggiungi</button></form>
 ${(data.categories||[]).map(c=>`<form data-category="${esc(c.id)}"><label>${esc(c.id)} <input name="name" value="${esc(c.name)}" required maxlength="100"></label><label><input name="active" type="checkbox" ${c.active?'checked':''} ${c.id==='99'?'disabled':''}>Attiva</label><button>Salva</button> ${c.id==='99'?'':'<button type="button" data-delete>Elimina</button>'}</form>`).join('')}</section>`;
 async function update(form,method){
  for(const button of form.querySelectorAll('button'))button.disabled=true;
  try{
   await saveQueue;
   if(!orderSync.equal(data,savedBase))throw Error('Salva prima le modifiche locali');
   const id=form.dataset.category;
   const response=await fetch('/api/v2/categories'+(id?'/'+encodeURIComponent(id):''),{
    method,headers:{'Content-Type':'application/json'},
    body:JSON.stringify({revision,name:form.elements.name.value,active:form.elements.active?.checked??true})
   });
   if(!response.ok)throw Error(response.status===409?'Dati modificati: ricarica e riprova':await response.text());
   const result=await response.json();
   await load();
   if(result.backupOk===false)alert('Categoria salvata, ma backup automatico fallito');
  }catch(e){alert(e.message);}
  finally{for(const button of form.querySelectorAll('button'))button.disabled=false;}
 }
 view.querySelector('#newCategory').onsubmit=e=>{e.preventDefault();update(e.target,'POST');};
 for(const form of view.querySelectorAll('[data-category]')){
  form.onsubmit=e=>{e.preventDefault();update(form,'PATCH');};
  const button=form.querySelector('[data-delete]');
  if(button)button.onclick=()=>{if(confirm('Eliminare la categoria?'))update(form,'DELETE');};
 }
}
function searchProducts(value){
 productQueries[page]=value;
 const terms=normalizeSearch(value).trim().split(/\s+/).filter(Boolean);
 let count=0;
 if(page==='Catalogo')count=applyCatalogSearch(terms);
 else for(const element of document.querySelectorAll('[data-product-index]')){
  const p=data.products[Number(element.dataset.productIndex)];
  const hay=normalizeSearch([p.name,p.description,p.modelId,modelLabel(p)].join(' '));
  element.hidden=p.archived===true||!terms.every(t=>hay.includes(t));
  if(!element.hidden)count++;
 }
 const result=$('#productSearchResult');
 if(result)result.textContent=count?`${count} prodotti`:'Nessun prodotto';
}
function searchBar(){return `<div class="product-search"><label for="productSearch">Cerca prodotti</label><input id="productSearch" type="search" placeholder="Nome, descrizione o ID modello…" value="${esc(productQueries[page])}" oninput="searchProducts(this.value)"><small id="productSearchResult" aria-live="polite"></small></div>`}
const palette=[['Bianco','#ffffff'],['Nero','#171717'],['Grigio','#808080'],['Avorio','#eee8d5'],['Beige','#d8c3a5'],['Marrone','#795548'],['Rosso','#d32f2f'],['Arancione','#f57c00'],['Giallo','#fbc02d'],['Verde','#388e3c'],['Verde salvia','#91a58a'],['Turchese','#00b8b8'],['Azzurro','#64b5f6'],['Blu','#244a99'],['Viola','#7952b3'],['Rosa','#ed91b5'],['Terracotta','#bc7055'],['Oro','#c9a441'],['Argento','#bfc5cc']];
function buildFilaments(existing,choices,brand,material,priceKg,finish,availableGrams){const key=c=>[c.brand,c.material,c.finish,c.name].map(x=>normalizeSearch(x).trim().replace(/\s+/g,' ')).join('\u0000');const seen=new Set(existing.map(key)),added=[];let skipped=0;for(const [name,hex] of choices){const c={id:id(),name,hex,brand,material,priceKg,finish,...(availableGrams==null?{}:{availableGrams})};if(seen.has(key(c))){skipped++;continue}seen.add(key(c));added.push(c)}return {added,skipped}}
function bulkCount(){const n=document.querySelectorAll('[name=bulkPick]:checked,.custom-color').length;$('#bulkCount').textContent=n+' colori selezionati'}
function bulkSelect(value){document.querySelectorAll('[name=bulkPick]').forEach(x=>x.checked=value);bulkCount()}
function customColor(){const row=document.createElement('div');row.className='line custom-color';row.innerHTML='<input name="customName" required placeholder="Nome colore"><input name="customHex" type="color" value="#808080" aria-label="Colore personalizzato"><button type="button" onclick="this.parentElement.remove();bulkCount()">Rimuovi</button>';$('#customColors').append(row);bulkCount()}
let editingProduct=null;
function editProduct(i){editingProduct=data.products[i].id;render();$('#product').scrollIntoView({block:'start'});$('#product [name=name]').focus()}
function cancelProductEdit(){editingProduct=null;render()}
function renderCatalog(v){
 const original=data.products.find(p=>p.id===editingProduct), editing=!!original,p=original||{};
 v.innerHTML=`<section><h2>${editing?'Modifica articolo':'Nuovo articolo'}</h2><form id="product"><label>Nome <input name="name" required value="${esc(p.name)}"></label>${categoryField(p.categoryId,true)}<label>Prezzo € <input name="price" type="number" min="0" step=".01" required value="${esc(p.price)}"></label><label>Peso di stampa (g), facoltativo <input name="grams" type="number" min="0" step="any" value="${esc(p.grams)}"></label><label>Descrizione <textarea name="description">${esc(p.description)}</textarea></label>${editing?`<div class="edit-media">${p.stl?`<p>${modelExt(p).toUpperCase()} attuale: ${esc(p.dimensions||'')} · <a href="${modelURL(p)}">Scarica</a></p>`:''}</div>`:''}${photoFields(p)}<label>${editing?'Sostituisci modello':'Modello STL / 3MF'} <input name="stl" type="file" accept=".stl,.3mf" onchange="previewSTL(this.files[0])"></label>${p.stl?'<label><input type="checkbox" name="removeSTL"> Rimuovi modello attuale</label>':''}<div id="stlPreview" class="stl-preview"></div><div id="weightEstimate" hidden><p>Stima geometrica (mesh chiusa, unità mm; non è una simulazione dello slicer)</p><label>Densità g/cm³ <select id="density" onchange="calcWeight()"><option value="1.24">PLA</option><option value="1.27">PETG</option><option value="1.04">ABS</option><option value="1.21">TPU</option></select></label><label>Frazione effettiva di materiale %, incluse pareti e strati pieni <input id="solidFraction" type="number" min="0" max="100" value="100" oninput="calcWeight()"></label><p id="estimatedWeight"></p><button type="button" onclick="useWeight()">Usa peso stimato</button></div><div class="line"><button class="primary" type="submit">${editing?'Salva modifiche':'Salva'}</button>${editing?'<button type="button" onclick="cancelProductEdit()">Annulla</button>':''}</div></form></section>${searchBar()}${catalogControls()}<div class="grid catalog-grid">${data.products.map((p,i)=>`<article class="catalog-card" data-product-index="${i}">${gallery(p,i)}<h3 class="catalog-title" title="${esc(p.name)}"><button type="button" class="catalog-name-link" onclick="editProduct(${i})">${esc(p.name)}</button></h3><p>${modelLabel(p)?esc(modelLabel(p))+' · ':''}${esc(categoryLabel(p.categoryId))}</p><small>Creato: ${esc(catalogDate(p.createdAt))} · Modificato: ${esc(catalogDate(p.updatedAt))}</small><div class="catalog-price">${money(p.price)} · ${p.grams==null?'Peso non indicato':esc(p.grams)+' g'}</div><div class="catalog-description" tabindex="0" role="region" aria-label="Descrizione: ${esc(p.name)}">${esc(p.description)}</div>${p.stl?`<p>${esc(p.dimensions||'')}</p><a href="${modelURL(p)}" download="${esc(modelName(p))}">Scarica ${modelExt(p).toUpperCase()}</a> `:''}<div class="line"><button onclick="editProduct(${i})">Modifica</button><label><input type="checkbox" data-reclassify="${esc(p.id)}"> Seleziona</label><button onclick="toggleArchive(${i})">${p.archived?'Riattiva':'Archivia'}</button></div></article>`).join('')}</div>`;
 const photoEntries=initProductPhotos(p);
 searchProducts(productQueries[page]);
 showWeightEstimate(p.volumeCm3||0);
 $('#product').onsubmit=async e=>{e.preventDefault();const form=e.target,f=new FormData(form),name=f.get('name').trim(),price=Number(f.get('price'));if(!name||!Number.isFinite(price)||price<0)return alert('Nome o prezzo non valido');const buttons=form.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);try{
 const product={...p,id:p.id||id(),name,price,grams:optionalNumber(f.get('grams')),description:f.get('description'),categoryId:f.get('categoryId')??p.categoryId};
 product.photos=await collectPhotos(photoEntries);if(product.photos.length)product.photo=product.photos[0];else delete product.photo;
 if(f.has('removeSTL')){delete product.stl;delete product.modelFormat;delete product.modelFilename;delete product.thumbnail;delete product.dimensions;delete product.volumeCm3;}
 const file=f.get('stl');if(file&&file.size){if(file.size>100*1024*1024)throw Error('Modello massimo 100 MB');const ext=file.name.split('.').pop().toLowerCase();if(!['stl','3mf'].includes(ext))throw Error('Formato non supportato');try{Object.assign(product,await window.stlThumbnail(file))}catch(err){if(!confirm('Anteprima non disponibile: '+err.message+'. Salvare comunque il modello originale?'))throw err;product.thumbnail='';product.dimensions='';delete product.volumeCm3}product.modelFormat=ext;product.modelFilename=file.name;const stlId=id();const r=await fetch('/api/stl/'+stlId+'?format='+ext,{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:file});if(!r.ok)throw Error('Upload modello fallito (HTTP '+r.status+'): '+(await r.text()).slice(0,200));product.stl=stlId;}
 if(editing){const i=data.products.findIndex(x=>x.id===p.id);if(i<0)throw Error('Articolo non trovato');data.products[i]=product;}else data.products.push(product);
 editingProduct=null;await save();
 }catch(err){alert(err.message||'File non valido')}finally{buttons.forEach(b=>b.disabled=false)}};
}
function render(){const full=me.role==='admin'||(me.role==='operator'&&me.financial);const pages=full?['Dashboard','Nuovo ordine','Ordini','Catalogo','Varianti','Filamenti','Statistiche']:['Dashboard','Ordini'];if(me.role==='admin')pages.push('Categorie','Backup','Utenti');pages.push('Account');if(!pages.includes(page))page='Dashboard';$('#nav').innerHTML=pages.map(p=>`<button class="${page===p?'primary':''}" onclick="go('${p}')">${p}</button>`).join('');let v=$('#view');if(page==='Categorie'){renderCategories(v);return}if(page==='Varianti'){renderVariants(v);return}if(page==='Utenti'){renderUsers(v);return}if(page==='Account'){renderAccount(v);return}if(!full&&page==='Ordini'){renderLimited(v);return}if(page==='Dashboard'){v.innerHTML='<h2>Produzione</h2><div class="grid">'+statuses.map(s=>`<button type="button" class="production-status" onclick="dashboardOrders('${s}')">${statusBadge(s)}<h2>${data.orders.filter(o=>dashboardMatches(o,s)).length}</h2></button>`).join('')+'</div><section>Totale ordini: '+data.orders.length+'</section>';return}
if(page==='Statistiche'){renderStats(v);return}
if(page==='Catalogo'){renderCatalog(v);return}
if(page==='Filamenti'){v.innerHTML=`<section><h2>Nuovi filamenti</h2><form id="color" class="bulk-form"><div class="line"><label>Marca <input name="brand" required list="brands" placeholder="Es. Bambu Lab"></label><datalist id="brands">${[...new Set(data.colors.map(c=>c.brand).filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join('')}</datalist>${materialFields()}${finishField()}<label>Giacenza iniziale per bobina (kg) <input name="initialKg" type="number" min="0" step="any"></label><label>Prezzo al kg (€) <input name="priceKg" type="number" min="0" step=".01" required></label></div><h3>Seleziona i colori</h3><div class="bulk-palette">${palette.map(([name,hex],i)=>`<label><input type="checkbox" name="bulkPick" value="${i}" onchange="bulkCount()"><span class="swatch" style="background:${hex}"></span>${name}</label>`).join('')}</div><div class="line"><button type="button" onclick="bulkSelect(true)">Seleziona tutti</button><button type="button" onclick="bulkSelect(false)">Deseleziona tutti</button></div><h3>Colori personalizzati</h3><div id="customColors"></div><button type="button" onclick="customColor()">+ Aggiungi colore personalizzato</button><p id="bulkCount" aria-live="polite">0 colori selezionati</p><button class="primary" type="submit">Salva filamenti</button></form></section><h2>Filamenti registrati (${data.colors.length})</h2>${data.colors.map((c,i)=>`<article>${spool(c)} ${esc(c.name)} · ${esc(c.brand)} · ${esc([c.material,c.finish].filter(Boolean).join(' · '))} · <label>€/kg <input type="number" min="0" step=".01" value="${esc(c.priceKg)}" onchange="updatePrice(${i},this)"></label> <button onclick="adjustFilamentStock(${i},'refill')">Ricarica</button> ${c.availableGrams===0?'':`<button onclick="adjustFilamentStock(${i},'finish')">Termina</button>`} <button onclick="editFilament(${i})">Modifica</button> <button onclick="remove('colors',${i})">Elimina</button>${stockMeter(c)}</article>`).join('')}`;$('#color').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),brand=f.get('brand').trim(),material=readMaterial(f);if(!brand||!material)return alert('Inserisci marca e materiale');const choices=f.getAll('bulkPick').map(i=>palette[Number(i)]);for(const row of document.querySelectorAll('.custom-color')){const name=row.querySelector('[name=customName]').value.trim(),hex=row.querySelector('[name=customHex]').value;if(!name)return alert('Inserisci il nome del colore personalizzato');choices.push([name,hex])}if(!choices.length)return alert('Seleziona almeno un colore');const initialKg=optionalNumber(f.get('initialKg'));if(initialKg!==null&&(!validNumber(initialKg)||!Number.isSafeInteger(Math.round(initialKg*1000000))))return alert('Giacenza iniziale non valida');const {added,skipped}=buildFilaments(data.colors,choices,brand,material,optionalNumber(f.get('priceKg')),f.get('finish').trim()||null,initialKg===null?null:initialKg*1000);if(!added.length)return alert('Tutti i colori selezionati sono già presenti');e.target.querySelector('[type=submit]').disabled=true;data.colors.push(...added);if(await save())alert(`${added.length} filamenti creati. ${skipped} duplicati ignorati.`)};return}
if(page==='Nuovo ordine'){captureOrder();v.innerHTML=`<section><h2>Scegli articolo</h2><button type="button" onclick="inlineProduct()">+ Nuovo prodotto</button><button type="button" onclick="refreshDraftCatalog(this)">↻ Aggiorna catalogo e filamenti</button>${searchBar()}<div id="draftProducts" class="grid">${data.products.map((p,i)=>`<div data-product-index="${i}" class="product ${selected===i?'selected':''}" onclick="selectDraftProduct(${i})">${pic(p)}<b>${esc(p.name)}</b><p>${money(p.price)}</p></div>`).join('')||'Aggiungi prima gli articoli al catalogo.'}</div><div class="draft-spools">
 <div class="draft-spools-heading"><div><h3>Bobine</h3><small>Seleziona i filamenti usati per questo articolo.</small></div>
 <button type="button" onclick="inlineFilament(this)">+ Nuova bobina</button></div>
 <div id="draftFilaments" class="filament-picker">${draftFilamentChoices()}</div>
 <div id="allocation"></div>
 <div class="draft-item-fields">
  <div class="draft-variant"><label for="draftVariant">Variante SKU</label><select id="draftVariant"><option value="">Nessuna variante</option></select>
   <button type="button" id="createDraftVariant" onclick="createDraftVariant(this)" disabled>Crea variante</button></div>
  <label for="qty">Quantità<input id="qty" type="number" min="1" value="1" oninput="updateEstimate(false)"></label>
  <label for="unitSale">Prezzo unitario (€)<input id="unitSale" type="number" min="0" step=".01" value="${esc(data.products[selected]?.price??'')}" oninput="updateEstimate(false)"></label>
 </div>
 <div class="draft-item-footer"><div id="estimate" role="status"></div><button type="button" class="primary" onclick="addItem()">Aggiungi articolo</button></div>
 </div></section><section><h2>${editBase?'Modifica ordine':'Ordine'}</h2>${draft.map((i,n)=>`<div class="line">${pic(i)} ${esc(i.name)} ${i.sku||i.variantId?'· '+esc(i.sku||(data.variants||[]).find(v=>v.id===i.variantId)?.sku):''} × ${i.qty} · ${esc(i.colors.join(', '))} · ${money(i.price*i.qty)} · ${costSummary({items:[i]})} <button onclick="editDraftLine(${n})">Modifica</button><button onclick="draft.splice(${n},1);render()">×</button></div>`).join('')}<p>Prezzo di listino: ${money(listTotal({items:draft}))}</p><form id="order"><label>Prezzo finale di vendita (€)<input id="salePrice" name="salePrice" type="number" min="0" step=".01" required value="${esc(draftPrice??listTotal({items:draft}))}" oninput="updateSale()"></label><button type="button" onclick="draftPrice=null;$('#salePrice').value=listTotal({items:draft});updateSale();draftPrice=null">Ripristina listino</button><p id="saleSummary">${adjustment({items:draft,salePrice:draftPrice})} · ${costSummary({items:draft,salePrice:draftPrice})}</p><label>Provenienza<select name="source" required><option value="VIN">Vinted</option><option value="AMZ">Amazon</option><option value="PVT">Privato</option><option value="ECM">E-commerce</option><option value="ETS">Etsy</option><option value="EBY">eBay</option><option value="ALT" selected>Altro</option></select></label><input name="customer" required placeholder="Cliente">${editBase?`<label>Data ordine<input name="orderDate" type="date" required></label>`:''}<textarea name="notes" placeholder="Note"></textarea><label>Spedire entro (facoltativo)<input type="date" name="shipBy" value="${esc(draftShipBy)}" oninput="draftShipBy=this.value"></label><label>Etichette di spedizione (facoltative)<input name="shippingFiles" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp"></label><label>Stato<select name="status">${opts(statuses.filter(x=>x!=='Annullato'),editBase?.status||statuses[0])}</select></label><button class="primary">${editBase?'Salva ordine':'Crea ordine'}</button><button type="button" onclick="go('Ordini')">Annulla</button></form></section>`;restoreOrder();searchProducts(productQueries[page]);updateEstimate(true);$('#order').onsubmit=async e=>{e.preventDefault();captureOrder();if(!draft.length)return alert('Aggiungi un articolo');let f=new FormData(e.target),orderId=editBase?.id||id(),files=orderFiles;if(files.length+(editBase?.shipping?.length||0)>20||files.some(f=>f.size>10485760))return alert('Massimo 20 allegati, 10 MB per file');const next=orderPricing.normalize({...editBase,id:orderId,date:editBase&&f.get('orderDate')===localOrderDay(editBase.date)?editBase.date:new Date(f.get('orderDate')?f.get('orderDate')+'T00:00:00':Date.now()).toISOString(),customer:f.get('customer'),source:f.get('source'),notes:f.get('notes'),shipBy:f.get('shipBy')||null,salePrice:Number(f.get('salePrice')),status:f.get('status'),items:structuredClone(draft)});if(editBase){const idx=data.orders.findIndex(o=>o.id===orderId);if(idx<0||!orderSync.equal(data.orders[idx],editBase))return alert('Ordine modificato altrove: riapri il dettaglio');}e.target.querySelector('button.primary').disabled=true;try{await saveQueue;const r=await postJSON('/api/changes',{sync:true,token:syncToken,changes:[{kind:'orders',id:orderId,before:editBase,after:next}]});const result=expandSync(r,savedBase);data=result.data;savedBase=structuredClone(data);revision=result.revision;draft=[];draftPrice=null;draftShipBy='';orderFields={};orderFiles=[];editBase=null;try{await sendShipping(orderId,files)}catch(e){alert('Ordine salvato. Caricamento etichette interrotto: '+e.message+'; riprova dal dettaglio.')}page='Ordini';await load();go('Ordini')}catch(err){alert(err.message);e.target.querySelector('button.primary').disabled=false}};return}
if(page==='Ordini'){renderOrders(v,true);return}
renderBackup(v)}
async function renderBackup(v){v.innerHTML='<section>Caricamento impostazioni backup…</section>';try{const r=await fetch('/api/backup/settings');if(!r.ok)throw Error(await r.text());const b=await r.json();if(page!=='Backup')return;const labels={products:'Prodotti',colors:'Filamenti',orders:'Ordini',models:'File STL e 3MF',users:'Utenti e credenziali (copia protetta in /data)'};const checks=(group)=>Object.keys(b[group]).map(k=>`<label style="display:block"><input type="checkbox" data-group="${group}" data-key="${k}" ${b[group][k]?'checked':''}> ${labels[k]}</label>`).join('');v.innerHTML=`<section><h2>Impostazioni backup</h2><label><input id="backupEnabled" type="checkbox" ${b.enabled?'checked':''}> Backup automatico attivo</label><h3>Dati da includere</h3>${checks('include')}<h3>Backup dopo la creazione di</h3>${checks('onCreate')}<p>Ultimo backup: ${esc(b.last||'Mai')}</p><p>Le modifiche e le eliminazioni non attivano il backup. I backup precedenti non vengono eliminati cambiando le impostazioni. Ripristino automatico solo se manca il database.</p><button onclick="saveBackupSettings()">Salva impostazioni</button> <button onclick="runBackup()">Esegui backup ora</button></section><section><h2>Esportazione manuale</h2><button onclick="backup()">Esporta JSON completo (dati commerciali)</button><p>Ripristina JSON completo (sostituisce i dati)</p><input type="file" accept=".json" onchange="restore(this.files[0])"></section><section><h2>Archiviazione immagini</h2><button onclick="photoAudit()">Analizza immagini</button><div id="photoAuditResult"></div></section>`}catch(e){v.textContent=e.message}}
async function saveBackupSettings(){const b={enabled:$('#backupEnabled').checked,include:{},onCreate:{}};document.querySelectorAll('[data-group]').forEach(x=>b[x.dataset.group][x.dataset.key]=x.checked);const r=await fetch('/api/backup/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});if(!r.ok)return alert(await r.text());alert('Impostazioni salvate');render()}
async function runBackup(){if(!confirm('Eseguire backup con le impostazioni salvate?'))return;const r=await fetch('/api/backup/run',{method:'POST'});alert(r.ok?'Backup completato':await r.text());render()}

function statsAggregate(rows){return rows.reduce((a,i)=>{const r=i.saleRevenue??i.price*i.qty;a.revenue+=r;a.qty+=i.qty;if(validNumber(i.unitCost)){a.cost+=i.unitCost*i.qty;a.knownRevenue+=r;a.knownQty+=i.qty}else a.missing+=i.qty;return a},{revenue:0,qty:0,cost:0,knownRevenue:0,knownQty:0,missing:0})}
const statsFilters={preset:'month',from:'',to:'',groupBy:'day',status:'active'};
const statsSelections={};
const statsDimensions={category:'Categoria',product:'Prodotto',sku:'SKU',material:'Materiale',
 color:'Colore canonico',source:'Canale vendita',orderStatus:'Stato ordine'};
const statsCurrency=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'});
const statsNumber=new Intl.NumberFormat('it-IT',{maximumFractionDigits:2});
const statsPresets={
 today:'Oggi',yesterday:'Ieri',last7:'Ultimi 7 giorni',last15:'Ultimi 15 giorni',
 last30:'Ultimi 30 giorni',last90:'Ultimi 90 giorni',week:'Settimana corrente',
 month:'Mese corrente',year:'Anno corrente',custom:'Date personalizzate'
};
const statsGroups={day:'Giorno',week:'Settimana',month:'Mese',year:'Anno'};
const statsStatuses={active:'Escludi annullati',cancelled:'Solo annullati',delivered:'Solo consegnati',all:'Includi annullati'};
function statsSelect(name,label,options){
 return `<label>${label} <select name="${name}">${Object.entries(options).map(([key,text])=>
  `<option value="${key}" ${statsFilters[name]===key?'selected':''}>${text}</option>`).join('')}</select></label>`;
}
function statsDate(value){
 const [year,month,day]=value.split('-');
 return [day,month,year].join('/');
}
function statsRange(period){
 const first=statsDate(period.from),last=statsDate(period.to);
 return first===last?first:first+' – '+last;
}
const statsKpiIcons={
 revenue:'<path d="M3 19h18M5 15l4-4 4 2 6-7m-5 0h5v5"/>',
 cost:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zm3 5h6m-6 4h6"/>',
 profit:'<path d="M4 20h16M6 16v-4m6 4V8m6 8V4"/>',
 margin:'<path d="M5 19 19 5"/><circle cx="7" cy="7" r="2"/><circle cx="17" cy="17" r="2"/>',
 orders:'<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 10h6m-6 5h6"/>',
 units:'<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4m-9 4v10M7 5l9 4"/>',
 average:'<path d="M3 11h18l-2 8H5zm4 0 4-7m6 7-4-7m-4 10v2m6-2v2"/>',
 grams:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6m8 7-5-3m-11 3 5-3"/>',
};
function statsKpi(icon,theme,label,value){
 return `<article class="stats-kpi stats-tone-${theme}"><span class="stats-kpi-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${statsKpiIcons[icon]}</svg></span>
 <div><h3>${esc(label)}</h3><strong>${esc(value)}</strong></div></article>`;
}
function statsTable(title,headers,rows,kind){
 const header=(entry,index)=>{
  const [label,detail]=Array.isArray(entry)?entry:[entry];
  return `<th scope="col"${index===1&&kind==='comparison'?' class="stats-current"':''}>${esc(label)}${detail?`<small>${esc(detail)}</small>`:''}</th>`;
 };
 return `<div class="stats-table stats-table-${kind}" role="region" aria-label="${esc(title)}" tabindex="0">
 <table><thead><tr>${headers.map(header).join('')}</tr></thead><tbody>${rows.map(([label,...cells])=>
  `<tr><th scope="row">${esc(label)}</th>${cells.map((cell,index)=>{
   const current=kind==='comparison'&&index===0?' class="stats-current"':'';
   if(cell&&typeof cell==='object'){
    const direction=cell.value>0?'up':cell.value<0?'down':'flat';
    const arrow=direction==='up'?'↑':direction==='down'?'↓':'';
    return `<td class="stats-trend-${direction}">${arrow?`<span aria-hidden="true">${arrow} </span>`:''}${esc(cell.text)}</td>`;
   }
   return `<td${current}>${esc(cell)}</td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function renderStatsResult(report){
 const m=report.metrics,previous=report.previousMetrics,comparison=report.comparison;
 const fmt=value=>value==null?'—':statsNumber.format(value);
 const euro=value=>value==null?'—':statsCurrency.format(value);
 const percentage=value=>value==null?'—':fmt(value)+'%';
 const format='Fatturato';
 const kpis=[
  ['revenue','teal',format,euro(m.revenue)],['cost','amber','Costo registrato',euro(m.cost)],
  ['profit','green','Guadagno sui costi registrati',euro(m.profit)],['margin','green','Margine sui costi registrati',percentage(m.margin)],
  ['average','teal','Valore medio ordine',euro(m.averageOrder)],['orders','violet','Ordini',fmt(m.orders)],['units','violet','Articoli',fmt(m.units)],
  ['grams','blue','Filamento registrato',fmt(m.grams)+' g']
 ];
 const comparisonRows=[
  ['revenue',format,euro],['cost','Costo registrato',euro],['profit','Guadagno',euro],
  ['orders','Ordini',fmt],['units','Articoli',fmt],['grams','Filamento (g)',fmt]
 ].map(([key,label,display])=>{
  const {delta,percent}=comparison[key];
  return [label,display(m[key]),display(previous[key]),
   {text:(delta>0?'+':'')+display(delta),value:delta},
   {text:(percent>0?'+':'')+percentage(percent),value:percent}];
 });
 const comparisonTitle='Confronto tra periodi';
 const trendTitle='Andamento per '+statsGroups[report.groupBy].toLowerCase();
 const ranking=(title,label,rows)=>`<section class="stats-data-card"><h3>${esc(title)}</h3>${rows.length?statsTable(title,[label,'Articoli','Fatturato attribuito','Costi registrati'],
  rows.slice(0,20).map(row=>[row.label,fmt(row.units),euro(row.revenue),euro(row.cost)]),'ranking'):'<p>Nessun risultato.</p>'}</section>`;
 const notes=[
  m.missingRevenueOrders?`${m.missingRevenueOrders} ordini senza valore di vendita attendibile.`:'',
  m.missingCostLines?`${m.missingCostLines} righe senza costo materiale completo. Guadagno e margine usano i soli costi registrati.`:'',
  m.missingGramLines?`${m.missingGramLines} righe senza grammi completi.`:'',
  m.unallocatedOrders?(m.unallocatedRevenue?`${euro(m.unallocatedRevenue)} di ${m.unallocatedOrders} ordini inclusi nel totale, con valore non attribuibile ai prodotti.`:
   `${m.unallocatedOrders} ordini con fatturato non attribuibile alle righe filtrate.`):'',

  report.missingOrderDates?`${report.missingOrderDates} ordini con data sconosciuta esclusi dal filtro temporale.`:''
 ].filter(Boolean);
 return `<p>${esc(statsRange(report.period))} · Data ordine · ${esc(report.timeZone)}</p>
 ${m.orders===0?'<p>Nessun ordine nel periodo selezionato.</p>':''}
 <div class="stats-kpi-grid">${kpis.map(kpi=>statsKpi(...kpi)).join('')}</div>
 ${notes.length?`<ul class="stats-notes">${notes.map(note=>`<li>${esc(note)}</li>`).join('')}</ul>`:''}
 <section class="stats-data-card"><h3>${comparisonTitle}</h3>${statsTable(comparisonTitle,['Indicatore',['Periodo selezionato',statsRange(report.period)],['Periodo precedente',statsRange(report.previousPeriod)],'Differenza','Variazione'],comparisonRows,'comparison')}</section>
 <section class="stats-data-card"><h3>${esc(trendTitle)}</h3>${statsTable(trendTitle,['Periodo','Ordini','Articoli',format,'Costi registrati','Guadagno'],
  report.series.map(row=>[statsRange(row),fmt(row.orders),fmt(row.units),euro(row.revenue),euro(row.cost),euro(row.profit)]),'trend')}</section>
 <div class="stats-ranking-grid">${ranking('Prodotti più venduti','Prodotto',report.products)}${ranking('Vendite per categoria','Categoria',report.categories)}</div>
 <h2>Grafici</h2>${globalThis.statsGraphics.render(report.charts??[])}`;
}
function renderStats(view){
 view.innerHTML=`<h2>Statistiche</h2><section><form id="statsFilters" class="line">
 ${statsSelect('preset','Periodo',statsPresets)}
 <div data-date-range><label>Dal <input name="from" type="date" value="${esc(statsFilters.from)}"></label><label>Al <input name="to" type="date" value="${esc(statsFilters.to)}"></label></div>
 ${statsSelect('groupBy','Raggruppa per',statsGroups)}${statsSelect('status','Ordini',statsStatuses)}
 <button type="submit">Aggiorna</button><button type="button" data-stats-reset>Reset filtri</button></form>
 <div id="statsDimensions" class="line"></div></section><div id="statsResults" aria-live="polite"></div>`;
 const form=view.querySelector('#statsFilters');
 const results=view.querySelector('#statsResults');
 let request=0,availableSignature='';
 const dimensions=view.querySelector('#statsDimensions');
 form.querySelector('[data-stats-reset]').onclick=()=>{
  Object.assign(statsFilters,{preset:'month',from:'',to:'',groupBy:'day',status:'active'});
  for(const key of Object.keys(statsSelections))delete statsSelections[key];
  renderStats(view);
 };
 function syncDimensions(options){
  const signature=JSON.stringify(options);
  if(signature===availableSignature)return;
  availableSignature=signature;
  dimensions.innerHTML=Object.entries(statsDimensions).map(([key,title])=>{
   const selected=new Set(statsSelections[key]??[]);
   const choices=options[key]??[];
   const names=choices.filter(row=>selected.has(row.id)).map(row=>row.label);
   return `<details class="stats-dimension" data-dimension="${key}"><summary>${title}${names.length?' · '+esc(names.join(', ')):''}</summary><div>
    ${choices.map(row=>`<label><input type="checkbox" value="${esc(row.id)}" ${selected.has(row.id)?'checked':''}> ${esc(row.label)}</label>`).join('')||'<span>Nessuna opzione</span>'}</div></details>`;
  }).join('');
  for(const group of dimensions.querySelectorAll('details'))group.onchange=()=>{
   const key=group.dataset.dimension;
   const selected=[...group.querySelectorAll('input:checked')].map(input=>input.value);
   statsSelections[key]=selected;
   const labels=(options[key]??[]).filter(row=>selected.includes(row.id)).map(row=>row.label);
   group.querySelector('summary').textContent=statsDimensions[key]+(labels.length?' · '+labels.join(', '):'');
   if(form.checkValidity())void loadStats();
  };
 }
 function syncDates(){
  const custom=form.elements.preset.value==='custom';
  form.querySelector('[data-date-range]').hidden=!custom;
  for(const name of ['from','to']){
   form.elements[name].disabled=!custom;
   form.elements[name].required=custom;
  }
 }
 async function loadStats(){
  const generation=++request;
  const query=new URLSearchParams(new FormData(form));
  Object.assign(statsFilters,Object.fromEntries(query));
  for(const [key,values] of Object.entries(statsSelections))for(const value of values)query.append(key,value);
  results.textContent='Caricamento statistiche…';
  try{
   const report=await responseJSON(await fetch('/api/v2/stats?'+query,{cache:'no-store'}));
   if(generation!==request||!results.isConnected)return;
   syncDimensions(report.filterOptions??{});
   results.innerHTML=renderStatsResult(report);
   globalThis.statsGraphics.attach(results,report.charts??[]);
  }catch(error){
   if(generation===request&&results.isConnected)results.textContent='Statistiche non disponibili: '+error.message;
  }
 }
 form.onchange=()=>{
  syncDates();
  Object.assign(statsFilters,Object.fromEntries(new FormData(form)));
  if(form.checkValidity())void loadStats();
  else{request++;results.textContent='Seleziona entrambe le date.';}
 };
 form.onsubmit=e=>{e.preventDefault();void loadStats();};
 syncDates();
 if(form.checkValidity())void loadStats();
 else results.textContent='Seleziona entrambe le date.';
}
const stockFormat=new Intl.NumberFormat('it-IT',{maximumFractionDigits:3});
function stockMeter(spool){
 const grams=spool.availableGrams;
 if(!Number.isFinite(grams)||grams<0){
  return '<div class="spool-meter spool-meter-unknown"><strong>Giacenza non registrata</strong><div class="spool-meter-track" aria-hidden="true"></div></div>';
 }
 const capacity=1000;
 const scale=Math.max(capacity,grams);
 const filled=Math.min(grams,capacity)/scale*100;
 const reference=capacity/scale*100;
 const excess=grams>capacity;
 const color=grams===0?'var(--border)':`hsl(${Math.round(Math.min(grams/capacity,1)*175)} 68% 43%)`;
 const label=grams===0?'Terminata · 0 g':stockFormat.format(grams)+' g disponibili';
 const excessLabel=excess?'+'+stockFormat.format(grams-capacity)+' g oltre 1 kg':'';
 return `<div class="spool-meter">
  <div class="spool-meter-heading"><strong>${label}</strong>${excess?`<small class="spool-meter-excess-label">${excessLabel}</small>`:''}</div>
  <div class="spool-meter-scale" style="--reference:${reference}%">
   <div class="spool-meter-track" role="meter" aria-label="Giacenza bobina" aria-valuemin="0" aria-valuemax="${scale}" aria-valuenow="${grams}" aria-valuetext="${label}${excess?', '+excessLabel:''}">
    <span class="spool-meter-base" style="width:${filled}%;background:${color}"></span>
    ${excess?'<span class="spool-meter-excess"></span>':''}
   </div>
   <span class="spool-meter-tick" aria-hidden="true"></span>
   <small class="spool-meter-reference" aria-hidden="true">1 kg</small>
  </div>
 </div>`;
}
async function adjustFilamentStock(index,action){
 const spool=data.colors[index];
 let kilos;
 if(action==='finish'){
  if(!confirm('Segnare la bobina come terminata? La giacenza sarà azzerata.'))return;
 }else{
  const input=prompt('Quanti kg vuoi aggiungere alla bobina?','1');
  if(input===null)return;
  kilos=Number(input.trim().replace(',','.'));
  if(!Number.isFinite(kilos)||kilos<=0)return alert('Indica una quantità positiva in kg');
 }
 try{
  await saveQueue;
  if(!orderSync.equal(data,savedBase))throw Error('Salva prima le modifiche locali');
  const result=await postJSON('/api/v2/filaments/'+encodeURIComponent(spool.id)+'/stock',{revision,action,kilos});
  await load();
  if(result.backupOk===false)alert('Giacenza salvata, ma backup automatico fallito');
 }catch(error){alert(error.message);}
}
function filamentLabel(c){return [c.name,c.brand||'Marca non specificata',c.material,c.finish].filter(Boolean).join(' · ')}
function optionalNumber(v){return v==null||String(v).trim()===''?null:Number(v)}
function validNumber(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0}
function editFilament(i){const c=data.colors[i],d=document.createElement('dialog');d.innerHTML=`<form><h3>Modifica filamento</h3><label>Nome<input name="name" required value="${esc(c.name)}"></label><label>Marca<input name="brand" required value="${esc(c.brand)}"></label>${materialFields(c.material||'PLA')}${finishField(c.finish||'')}<label>Colore<input type="color" name="hex" value="${/^#[0-9a-f]{6}$/i.test(c.hex)?c.hex:'#888888'}"></label><label>Prezzo al kg<input type="number" min="0" step=".01" name="priceKg" value="${esc(c.priceKg)}"></label><button class="primary">Salva</button><button type="button" data-close>Indietro</button></form>`;document.body.append(d);d.onclose=()=>d.remove();if(d.querySelector('[data-refresh]'))d.querySelector('[data-refresh]').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await saveQueue;if(!orderSync.equal(data,savedBase))throw Error('Salva prima le modifiche locali');const pid=data.products[f.elements.product.value]?.id,cid=data.colors[f.elements.filament.value]?.id;const state=await readState();data=state.data;revision=state.revision;savedBase=structuredClone(data);for(const [name,rows,key,label] of [['product',data.products,pid,p=>p.name],['filament',data.colors,cid,filamentLabel]]){const el=f.elements[name];el.innerHTML='<option value="">Seleziona</option>'+rows.map((r,i)=>`<option value="${i}">${esc(label(r))}</option>`).join('');const i=rows.findIndex(r=>r.id===key);el.value=i<0?'':String(i)} }catch(err){alert(err.message)}finally{b.disabled=false}};d.querySelector('[data-close]').onclick=()=>d.close();d.querySelector('form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);Object.assign(c,{name:f.get('name').trim(),brand:f.get('brand').trim(),material:readMaterial(f),finish:f.get('finish').trim()||null,hex:f.get('hex'),priceKg:optionalNumber(f.get('priceKg'))});d.close();save()};d.showModal()}
function updatePrice(i,el){const n=optionalNumber(el.value);if(n!==null&&!validNumber(n))return alert('Prezzo non valido');data.colors[i].priceKg=n;orderCosts.fill(data);save()}
function unitCost(parts){return parts.length&&parts.every(x=>validNumber(x.grams)&&validNumber(x.priceKg))?parts.reduce((s,x)=>s+x.grams*x.priceKg/1000,0):null}
function costSummary(o){if(!o.items.length)return 'Costo materiale: 0.00 €';if(o.items.some(i=>!validNumber(i.unitCost)))return 'Costo e margine non disponibili: '+o.items.filter(i=>!validNumber(i.unitCost)).map(i=>orderCosts.missing(i)).join('; ');const c=o.items.reduce((s,i)=>s+i.unitCost*i.qty,0);return 'Costo materiale: '+money(c)+' · Guadagno lordo: '+money(total(o)-c)+' · Margine: '+(total(o)>0?((total(o)-c)/total(o)*100).toFixed(2)+'%':'—')}
function selectedParts(){return [...document.querySelectorAll('[name=pick]:checked')].map(x=>{const c=data.colors[+x.value];return {id:c.id,label:filamentLabel(c),priceKg:c.priceKg??null,material:materialCodeForVariant(c.material)||null,canonicalColorId:c.canonicalColorId??null,grams:optionalNumber(document.querySelector('[data-grams="'+x.value+'"]')?.value)}})}
function spoolAccent(filament){
 const hex=filament.hex;
 return typeof hex==='string'&&/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)?hex:'#64748b';
}
function draftFilamentChoices(picked=new Map()){
 return data.colors.map((filament,index)=>`<label class="draft-spool-choice" style="--spool-accent:${spoolAccent(filament)}">
  <input type="checkbox" name="pick" value="${index}" ${picked.has(filament.id)?'checked':''} onchange="updateEstimate(true)">
  ${spool(filament)}<span><b>${esc(filament.name)}</b><small>${esc([filament.brand,filament.material,filament.finish].filter(Boolean).join(' · '))}</small>
  <small>${filament.priceKg==null?'Prezzo non indicato':money(filament.priceKg)+'/kg'}</small></span></label>`).join('')
  ||'<p>Nessuna bobina disponibile. Aggiungine una per continuare.</p>';
}
function updateEstimate(rebuild,resetWeight=false){
 const product=data.products[selected],box=$('#allocation');
 if(!box)return;
 if(rebuild){
  const old=resetWeight?new Map():new Map([...box.querySelectorAll('[data-grams]')]
   .map(input=>[input.dataset.grams,{value:input.value,automatic:input.dataset.automatic==='true'}]));
  const picks=[...document.querySelectorAll('[name=pick]:checked')];
  box.innerHTML=picks.length?`<div class="draft-weight-heading"><div><h4>Peso per bobina</h4>
   <small>${picks.length>1?'Ripartisci il peso di un pezzo tra le bobine selezionate.':'Inserisci i grammi usati per un pezzo.'}</small></div>
   <strong data-assigned-weight></strong></div><div class="draft-weight-grid">${picks.map(pick=>{
    const filament=data.colors[+pick.value],previous=old.get(pick.value);
    const automatic=picks.length===1&&(!previous||previous.automatic)&&product?.grams!=null;
    const value=automatic?product.grams:previous&&!previous.automatic?previous.value:'';
    return `<label class="draft-weight-card" style="--spool-accent:${spoolAccent(filament)}">
     <span class="draft-weight-name"><i aria-hidden="true"></i><span><b>${esc(filament.name)}</b><small>${esc([filament.brand,filament.material,filament.finish].filter(Boolean).join(' · '))}</small></span></span>
     <span class="draft-weight-control"><span>Grammi per pezzo</span><span class="draft-weight-input"><input type="number" min="0" step="any"
      data-grams="${pick.value}" data-automatic="${automatic}" value="${esc(value)}"
      oninput="this.dataset.automatic='false';updateEstimate(false)"><span aria-hidden="true">g</span></span></span>
    </label>`;
   }).join('')}</div>`:'';
 }
 refreshDraftVariants();
 const parts=selectedParts(),qty=Number($('#qty').value),cost=unitCost(parts);
 const assigned=box.querySelector('[data-assigned-weight]');
 if(assigned){
  const recorded=parts.filter(part=>Number.isFinite(part.grams)&&part.grams>=0);
  assigned.textContent=recorded.length?stockFormat.format(recorded.reduce((sum,part)=>sum+part.grams,0))+' g per pezzo':'Peso da assegnare';
 }
 $('#estimate').textContent=product&&Number.isInteger(qty)&&qty>0?costSummary({items:[
  {price:$('#unitSale')?.valueAsNumber??product.price,qty,unitCost:cost}
 ]}):'Seleziona un prodotto e indica la quantità';
}
function addItem(){let p=data.products[selected],qty=+$('#qty').value,parts=selectedParts();if(!p||p.archived||!Number.isInteger(qty)||qty<1||!parts.length)return alert('Seleziona articolo, colori e quantità');if(parts.some(x=>x.grams!==null&&!validNumber(x.grams)))return alert('Grammi non validi');const price=$('#unitSale').valueAsNumber;if(!validNumber(price))return alert('Prezzo unitario non valido');const variantId=$('#draftVariant')?.value;draft.push({...p,...(variantId?{variantId}:{}),price,qty,colors:parts.map(x=>x.label),filamentCosts:parts,unitCost:unitCost(parts),printed:false});render()}
function filterOrders(s){document.querySelectorAll('#orders article').forEach(a=>a.hidden=!!s&&!a.dataset.states.split('|').includes(s))}function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='bedesign-backup.json';a.click();URL.revokeObjectURL(a.href)}async function restore(f){try{let d=JSON.parse(await f.text());if(!['products','colors','orders'].every(k=>Array.isArray(d[k])))throw Error();if(confirm('Sostituire tutti i dati?')){data={...data,products:d.products,colors:d.colors,orders:d.orders};save()}}catch{alert('Backup non valido')}}load().catch(e=>alert('Server non raggiungibile: '+e.message));

async function responseJSON(r){const type=r.headers.get('content-type')||'';const text=await r.text();if(!r.ok){if(type.includes('text/html'))throw Error('Errore HTTP '+r.status+' dal server o proxy. Controlla i log.');throw Error('HTTP '+r.status+': '+text.slice(0,250));}if(!type.includes('application/json'))throw Error('Risposta non JSON (HTTP '+r.status+'). Possibile sessione scaduta o reindirizzamento Cloudflare. Riapri il gestionale e controlla la rete.');try{return JSON.parse(text)}catch{throw Error('Risposta JSON non valida dal server (HTTP '+r.status+'). Controlla i log.')}}
async function postJSON(url,body){return responseJSON(await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}))}
function renderLimited(v){renderOrders(v,false)}
async function changeLimited(el){try{await postJSON('/api/status',{order:el.dataset.order,index:+el.dataset.index,status:el.value,revision});await load()}catch(e){alert(e.message);await load()}}
async function renderUsers(v){v.innerHTML='<section><h2>Utenti</h2><form id="newUser"><label>Username<input name="username" required></label><label>Ruolo<select name="role"><option value="operator">Operatore</option><option value="viewer">Visualizzatore</option><option value="admin">Admin</option></select></label><label><input name="financial" type="checkbox"> Accesso gestionale completo e costi (operatore)</label><button>Crea invito</button></form><p id="inviteResult"></p></section><div id="usersList"></div><section><h2>Registro attività</h2><div id="auditList"></div></section>';try{const users=await responseJSON(await fetch('/admin/users',{cache:'no-store'}));if(page!=='Utenti')return;$('#usersList').innerHTML=users.map(u=>`<article><b>${esc(u.username)}</b> · ${esc(u.lastLogin||'Mai collegato')} · ${u.pending?'In attesa':''}<form data-id="${esc(u.id)}"><select name="role">${['admin','operator','viewer'].map(x=>`<option ${x===u.role?'selected':''}>${x}</option>`).join('')}</select><label><input type="checkbox" name="active" ${u.active?'checked':''}> Attivo</label><label><input type="checkbox" name="financial" ${u.financial?'checked':''}> Accesso completo</label>${u.id===me.id?'Account corrente':'<button>Salva</button><button type="button" data-action="reset">Reset / nuovo invito</button><button type="button" data-action="revoke">Revoca sessioni</button>'}</form></article>`).join('');const send=async body=>{try{let result=await postJSON('/admin/users',body);await renderUsers(v);if(result.invite)$('#inviteResult').textContent='Link monouso (24 ore): '+location.origin+'/login#invite='+result.invite}catch(e){alert(e.message)}};$('#newUser').onsubmit=e=>{e.preventDefault();let f=new FormData(e.target);send({action:'create',username:f.get('username'),role:f.get('role'),financial:f.has('financial')})};document.querySelectorAll('#usersList form').forEach(f=>{f.onsubmit=e=>{e.preventDefault();let d=new FormData(f);send({action:'update',id:f.dataset.id,role:d.get('role'),active:d.has('active'),financial:d.has('financial')})};f.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{if(confirm('Confermare operazione?'))send({action:b.dataset.action,id:f.dataset.id})})});try{let audit=await responseJSON(await fetch('/admin/audit',{cache:'no-store'}));if(page==='Utenti')$('#auditList').innerHTML=audit.map(a=>`<p>${esc(a.at)} · ${esc(a.user)} · ${esc(a.event)}</p>`).join('')}catch(e){if(page==='Utenti')$('#auditList').textContent=e.message}}catch(e){alert(e.message)}}
function renderAccount(v){v.innerHTML='<section><h2>Account</h2><p>'+esc(me.username)+'</p><form id="pw"><label>Password attuale<input name="current" type="password" required></label><label>Nuova password<input name="password" type="password" minlength="12" required></label><label>OTP<input name="code" required></label><button>Cambia password</button></form></section><section><h2>Informazioni gestionale</h2><p>be.design Orders · 3.5.7</p><p>Versione web / Home Assistant</p><p>Server: '+esc(location.host)+'</p></section>';$('#pw').onsubmit=async e=>{e.preventDefault();try{await postJSON('/account/password',Object.fromEntries(new FormData(e.target)));alert('Password aggiornata');e.target.reset()}catch(e){alert(e.message)}}}

function shippingPanel(o){const write=me.role==='admin'||me.role==='operator';const order=encodeURIComponent(o.id);return `<div class="shipping-panel"><h4>Etichette di spedizione / QR Code</h4>${(o.shipping||[]).map(a=>{const url='/api/orders/'+order+'/shipping/'+encodeURIComponent(a.file);return `<div class="shipping-row">${a.type==='pdf'?'📄':'▦'} <span>${esc(a.name)}</span><label><input type="checkbox" ${a.printedAt!=null?'checked':''} ${write?'':'disabled'} data-url="${esc(url)}" onchange="setLabelPrinted(this)"> Stampata</label><a href="${esc(url)}" target="_blank" rel="noopener">Apri</a><a href="${esc(url)}?download=1">Scarica</a>${write&&orderGroup(o)==='active'?`<button type="button" data-order="${esc(o.id)}" data-file="${esc(a.file)}" onclick="labelDialog(this)">Stampa etichetta</button>`:''}${write?`<button data-order="${esc(o.id)}" data-file="${esc(a.file)}" onclick="removeShipping(this)">Elimina</button>`:''}</div>`}).join('')||'<small>Nessun allegato</small>'}${write&&!o.shipping?.length?`<label>Carica PDF o immagine QR<input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp" data-order="${esc(o.id)}" onchange="uploadShipping(this)"></label><small>Massimo 10 MB per file, 20 allegati per ordine.</small>`:''}</div>`}
async function uploadShipping(el){const files=[...el.files],order=encodeURIComponent(el.dataset.order);el.disabled=true;try{for(const f of files){if(f.size>10*1024*1024)throw Error(f.name+': massimo 10 MB');const r=await fetch('/api/orders/'+order+'/shipping',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(f.name)},body:f});if(!r.ok)throw Error(f.name+': '+(await r.text()).slice(0,200))}}catch(e){alert('Caricamento interrotto: '+e.message)}finally{await load()}}
async function setLabelPrinted(input){
 const printed=input.checked;
 input.disabled=true;
 try{
  await responseJSON(await fetch(input.dataset.url+'/printed',{
   method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({printed})
  }));
 }catch(error){input.checked=!printed;alert(error.message);}
 finally{input.disabled=false;}
 await load().catch(error=>alert(error.message));
}
async function removeShipping(el){if(!confirm('Rimuovere questo allegato?'))return;try{const r=await fetch('/api/orders/'+encodeURIComponent(el.dataset.order)+'/shipping/'+encodeURIComponent(el.dataset.file),{method:'DELETE'});if(!r.ok)throw Error(await r.text());await load()}catch(e){alert(e.message)}}

async function recoverCosts(){const n=orderCosts.fill(data);if(n){if(await save())alert(n+' articoli aggiornati');}else alert('Nessun altro costo recuperabile automaticamente. Verifica grammi e prezzo/kg nei singoli articoli.');}
function editCosts(n,j){const i=data.orders[n].items[j],parts=orderCosts.recover(i,data.products,data.colors);if(!parts.length)return alert('Nessun filamento associato');const d=document.createElement('dialog');d.innerHTML=`<form><h3>Costi per pezzo: ${esc(i.name)}</h3>${parts.map((p,k)=>`<fieldset><legend>${esc(p.label||'Filamento')}</legend><label>Grammi <input name="g${k}" type="number" min="0" step="any" required value="${esc(p.grams)}"></label><label>€/kg <input name="p${k}" type="number" min="0" step="any" required value="${esc(p.priceKg)}"></label></fieldset>`).join('')}<button type="submit">Salva costi</button> <button type="button" data-close>Annulla</button></form>`;document.body.append(d);d.querySelector('[data-close]').onclick=()=>d.close();d.onclose=()=>d.remove();if(d.querySelector('[data-refresh]'))d.querySelector('[data-refresh]').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await saveQueue;if(!orderSync.equal(data,savedBase))throw Error('Salva prima le modifiche locali');const pid=data.products[f.elements.product.value]?.id,cid=data.colors[f.elements.filament.value]?.id;const state=await readState();data=state.data;revision=state.revision;savedBase=structuredClone(data);for(const [name,rows,key,label] of [['product',data.products,pid,p=>p.name],['filament',data.colors,cid,filamentLabel]]){const el=f.elements[name];el.innerHTML='<option value="">Seleziona</option>'+rows.map((r,i)=>`<option value="${i}">${esc(label(r))}</option>`).join('');const i=rows.findIndex(r=>r.id===key);el.value=i<0?'':String(i)} }catch(err){alert(err.message)}finally{b.disabled=false}};d.querySelector('form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);parts.forEach((p,k)=>{p.grams=Number(f.get('g'+k));p.priceKg=Number(f.get('p'+k));delete p.estimatedGrams;delete p.estimatedPrice});const cost=orderCosts.cost(parts);if(cost===null)return; i.filamentCosts=parts;i.unitCost=cost;i.grams=parts.reduce((s,p)=>s+p.grams,0);d.close();save()};d.showModal();}

let orderQuery='',orderState='',orderFrom='',orderTo='',orderTab='active';const expandedOrders=new Set();
function orderMetric(label,value){return `<div class="order-metric"><small>${label}</small><strong>${value}</strong></div>`}
function orderGroup(o){return o.cancellation||o.status==='Annullato'?'cancelled':o.status==='Consegnato'?'completed':'active'}
function orderDate(o){const d=new Date(o.date);return Number.isFinite(d.getTime())?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`:''}
function renderOrders(v,full){
 const summaryLabels={active:'Totale vendita ordini attivi',completed:'Totale vendita ordini completati',
  cancelled:'Valore ordini annullati'};
 const groupSummary=full?orderMetric(summaryLabels[orderTab],
  money(data.orders.filter(o=>orderGroup(o)===orderTab).reduce((cents,o)=>cents+Math.round(total(o)*100),0)/100)):'';
 v.innerHTML=`<div class="order-heading"><h2>Ordini <small id="orderCount"></small></h2>${me.role!=='viewer'?'<button onclick="labelDialog()">Stampa etichette</button>':''}${full?'<button onclick="recoverCosts()">Ricalcola costi mancanti</button><button class="primary" onclick="go(\'Nuovo ordine\')">+ Nuovo ordine</button>':''}</div><div class="order-tabs">${[['active','In lavorazione'],['completed','Completati'],['cancelled','Annullati']].map(([k,label])=>`<button class="${orderTab===k?'primary':''}" onclick="orderTab='${k}';render()">${label} (${data.orders.filter(o=>orderGroup(o)===k).length})</button>`).join('')}</div>${groupSummary}<div class="order-toolbar"><label>Cerca ordine<input type="search" placeholder="Cliente, prodotto, note…" value="${esc(orderQuery)}" oninput="orderQuery=this.value;orderPage=1;applyOrderFilters()"></label><label>Stato<select onchange="orderState=this.value;orderPage=1;applyOrderFilters()"><option value="">Tutti gli stati</option>${opts(statuses,orderState)}</select></label><label>Dal<input type="date" value="${esc(orderFrom)}" onchange="orderFrom=this.value;applyOrderFilters()"></label><label>Al<input type="date" value="${esc(orderTo)}" onchange="orderTo=this.value;applyOrderFilters()"></label><button onclick="orderQuery=orderState=orderFrom=orderTo='';render()">Azzera filtri</button></div>${full?'<div id="filteredEconomics" class="order-economics"></div>':''}<div id="orders">${data.orders.map((o,n)=>orderCard(o,n,full)).join('')}</div><p id="ordersEmpty" hidden>Nessun ordine corrispondente.</p>`;applyOrderFilters()}
let orderPage=1;const pageSize=20;
function applyOrderFilters(){const q=orderQuery.trim().toLocaleLowerCase(),matched=[];document.querySelectorAll('#orders > article').forEach((a,n)=>{const o=data.orders[n],date=orderDate(o);a.hidden=!(orderGroup(o)===orderTab&&a.dataset.search.includes(q)&&(!orderState||a.dataset.states.split('|').includes(orderState))&&(!orderFrom||(date&&date>=orderFrom))&&(!orderTo||(date&&date<=orderTo)));if(!a.hidden)matched.push(o)});const visible=[...document.querySelectorAll('#orders > article')].filter(a=>!a.hidden);orderPage=Math.min(orderPage,Math.max(1,Math.ceil(visible.length/pageSize)));visible.forEach((a,i)=>a.hidden=i<(orderPage-1)*pageSize||i>=orderPage*pageSize);let pager=$('#orderPager');if(!pager){pager=document.createElement('div');pager.id='orderPager';$('#orders').after(pager);}pager.innerHTML=`<button ${orderPage<=1?'disabled':''} onclick="orderPage--;applyOrderFilters()">Precedente</button> ${orderPage} / ${Math.max(1,Math.ceil(visible.length/pageSize))} <button ${orderPage*pageSize>=visible.length?'disabled':''} onclick="orderPage++;applyOrderFilters()">Successiva</button>`;$('#orderCount').textContent=`(${matched.length}/${data.orders.filter(o=>orderGroup(o)===orderTab).length})`;$('#ordersEmpty').hidden=matched.length>0;const box=$('#filteredEconomics');if(box){const rows=matched.flatMap(o=>allocatedRows(o).filter(i=>i.status!=='Annullato')),a=statsAggregate(rows);box.innerHTML=`<h4>Totali ordini filtrati</h4><div class="order-metrics">${orderMetric('Vendite',money(a.revenue))}${orderMetric('Costi noti',money(a.cost))}${orderMetric(a.missing?'Guadagno parziale':'Guadagno lordo',money(a.knownRevenue-a.cost))}${orderMetric('Margine',a.knownRevenue>0?((a.knownRevenue-a.cost)/a.knownRevenue*100).toFixed(2)+'%':'—')}</div>${a.missing?`<p class="order-warning">${a.missing} pezzi senza costo: guadagno e margine riferiti solo ai costi noti.</p>`:''}`}}
function chooseWebOrderStatus(index,full){
 const order=data.orders[index];
 if(!order||order.cancellation||(!full&&me.role!=='operator'))return;
 const dialog=document.createElement('dialog');
 dialog.className='order-status-dialog';
 dialog.setAttribute('aria-labelledby','order-status-title');
 dialog.innerHTML=`<h2 id="order-status-title">Cambia stato ordine</h2><p>${esc(order.orderCode||order.customer||'')}</p>
 <div class="order-status-options">${statuses.map(status=>`<button type="button" data-status="${esc(status)}" ${status===order.status?'disabled':''}>${statusBadge(status)}${status===order.status?'<small>Attuale</small>':''}</button>`).join('')}</div>
 <button type="button" data-close>Chiudi</button>`;
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 for(const button of dialog.querySelectorAll('[data-status]'))button.onclick=async()=>{
  const status=button.dataset.status;
  dialog.close();
  if(full&&status==='Annullato'){
   const current=data.orders.findIndex(row=>row.id===order.id);
   if(current>=0)await cancelOrder(current);
   return;
  }
  try{
   await saveQueue;
   await postJSON('/api/status',{order:order.id,all:true,status,revision});
   await load();
  }catch(error){alert(error.message);await load();}
 };
 dialog.onclose=()=>dialog.remove();
 document.body.append(dialog);dialog.showModal();
}
function cancellationDialog(){return new Promise(resolve=>{const d=document.createElement('dialog');d.className='cancel-dialog';d.setAttribute('aria-labelledby','cancel-title');d.innerHTML=`<form method="dialog"><h2 id="cancel-title">Annulla ordine</h2><p>L’ordine verrà escluso dalle vendite, ma rimarrà disponibile nello storico.</p><label for="cancel-notes">Note annullamento (facoltative)</label><textarea id="cancel-notes" rows="4" maxlength="4000" placeholder="Esempio: il cliente ha cambiato idea."></textarea><div class="cancel-actions"><button value="back" autofocus>Indietro</button><button class="cancel-danger" value="confirm">Conferma annullamento</button></div></form>`;document.body.append(d);d.addEventListener('close',()=>{const notes=d.returnValue==='confirm'?d.querySelector('textarea').value:null;d.remove();resolve(notes)},{once:true});d.showModal()})}
async function cancelOrder(n,restore=false){const o=data.orders[n];let notes='';if(restore){if(!confirm('Ripristinare lo stato precedente?'))return;}else{notes=await cancellationDialog();if(notes===null)return;}try{await saveQueue;await postJSON('/api/orders/cancellation',{order:o.id,revision,restore,notes});await load()}catch(e){alert(e.message);await load()}}

function orderCard(o,n,full){const key=esc(o.id),items=o.items,qty=items.reduce((s,i)=>s+Number(i.qty||0),0),known=items.every(i=>validNumber(i.unitCost)),cost=items.reduce((s,i)=>s+(i.unitCost||0)*i.qty,0),sale=full?total(o):0;return `<article class="order-card" data-search="${esc([o.orderCode,o.source,o.customer,o.notes,o.cancellation?.notes,...items.flatMap(i=>[i.name,i.sku])].join(' ').toLocaleLowerCase())}" data-states="${esc(o.status)}"><details data-order-key="${key}" ${expandedOrders.has(o.id)?'open':''} ontoggle="if(this.open)expandedOrders.add(this.dataset.orderKey);else expandedOrders.delete(this.dataset.orderKey)"><summary class="order-summary"><div class="order-identity"><small>${esc(new Date(o.date).toLocaleDateString('it-IT'))} · ${qty} pezzi</small><h3>${esc(o.orderCode||'')} · ${esc(o.customer)}</h3>${o.shipBy?`<small style="color:${shippingDateColor(o)}">Spedire entro: ${esc(shippingDateLabel(o))}</small>`:''}<div class="order-product-names">${items.map((i,j)=>`<div class="summary-product">${orderPhoto(i)}<div class="summary-product-info"><span>${esc(i.name)} × ${esc(i.qty)}</span><div class="summary-filaments">${itemSpools(i)}<small>${esc((i.colors||[]).join(' · ')||'Filamento non specificato')}</small></div></div><label class="summary-printed" onclick="event.stopPropagation()"><input type="checkbox" aria-label="Stampato: ${esc(i.name)}" ${i.printed?'checked':''} ${!o.cancellation&&(full||me.role==='operator')?'':'disabled'} onchange="setPrinted(${n},${j},this.checked)"> Stampato</label></div>`).join('')}</div><div>${orderBadges(o,n,full)}</div>${o.shipping?.length?'<small class="shipping-present">✓ Etichetta presente</small>':''}</div>${full?`<div class="order-summary-price"><small>Totale vendita</small><strong>${money(sale)}</strong>${o.cancellation?'<small>Escluso dalle vendite</small>':''}</div>`:''}<span class="order-chevron" aria-hidden="true"></span></summary><div class="order-detail">${full?`<label>Spedire entro <input type="date" value="${esc(o.shipBy||'')}" onchange="data.orders[${n}].shipBy=this.value||null;save()"></label>`:''}${o.notes?`<div class="order-notes"><small>Note</small><div>${esc(o.notes)}</div></div>`:''}${o.cancellation?`<p><strong>Ordine annullato</strong> · ${esc(new Date(o.cancellation.date).toLocaleString('it-IT'))}<br>${esc(o.cancellation.notes||'Nessuna nota')}</p>`:''}<h4>Articoli e produzione</h4>${full&&!o.cancellation?`<button type="button" onclick="startEditOrder(${n})">Modifica ordine</button><button type="button" onclick="addOrderProduct(${n})">+ Aggiungi prodotto</button>`:''}${items.map((i,j)=>`<div class="order-item"><div class="order-item-photo">${orderPhoto(i)||'<span>3D</span>'}</div><div class="order-item-info"><strong>${esc(i.name)} × ${esc(i.qty)}</strong><div class="item-spools">${itemSpools(i)}</div><small>${esc((i.colors||[]).join(', '))}</small>${full?`<small>${money(i.price*i.qty)} di listino · ${validNumber(i.unitCost)?'Materiale '+money(i.unitCost*i.qty):esc(orderCosts.missing(i))}</small>`:''}<div class="order-item-actions">${full?`<button type="button" onclick="editCosts(${n},${j})">Modifica costi</button>`:''}${i.stl?`<a href="${modelURL(i)}" download="${esc(modelName(i))}">Scarica ${modelExt(i).toUpperCase()}</a>`:''}</div></div></div>`).join('')}${full?`<div class="order-economics"><h4>Riepilogo economico</h4><div class="order-metrics">${orderMetric('Listino',money(listTotal(o)))}${orderMetric('Costo materiale',known?money(cost):'—')}${orderMetric('Guadagno lordo',known?money(sale-cost):'—')}${orderMetric('Margine',known&&sale>0?((sale-cost)/sale*100).toFixed(2)+'%':'—')}</div>${!known?`<p class="order-warning">${esc(costSummary(o))}</p>`:''}<div class="order-payment"><label>Prezzo finale di vendita (€)<input type="number" min="0" step=".01" required value="${sale.toFixed(2)}" onchange="editSale(${n},this)"></label></div><div class="order-adjustment"><span>${esc(adjustment(o))}</span><button type="button" onclick="data.orders[${n}].salePrice=listTotal(data.orders[${n}]);save()">Ripristina listino</button></div></div>`:''}<div class="order-shipping">${shippingPanel(o)}</div>${full?`<div class="order-footer"><button onclick="cancelOrder(${n},${!!o.cancellation})">${o.cancellation?'Ripristina ordine':'Annulla ordine'}</button>${o.cancellation?'':`<button onclick="remove('orders',${n})">Elimina ordine</button>`}</div>`:''}</div></details></article>`}

function addOrderProduct(n){
 const id=data.orders[n].id,d=document.createElement('dialog');
 d.innerHTML=`<form><h3>Aggiungi prodotto</h3><button type="button" data-refresh>↻ Aggiorna catalogo e filamenti</button><label>Prodotto<select name="product" required><option value="">Seleziona</option>${data.products.map((p,i)=>p.archived?'':`<option value="${i}">${esc(p.name)}</option>`).join('')}</select></label><label>Filamento<select name="filament" required><option value="">Seleziona</option>${data.colors.map((c,i)=>`<option value="${i}">${esc(filamentLabel(c))}</option>`).join('')}</select></label><label>Quantità<input name="qty" type="number" min="1" step="1" value="1" required></label><label>Grammi per pezzo<input name="grams" type="number" min="0" step="any"></label><label>Prezzo unitario (€)<input name="price" type="number" min="0" step=".01" required></label><small>Il totale aumenta del prezzo dei nuovi articoli; lo sconto o sovrapprezzo in euro resta invariato.</small><button type="submit">Aggiungi e salva</button> <button type="button" data-close>Annulla</button></form>`;
 document.body.append(d);const f=d.querySelector('form');f.elements.product.onchange=()=>{const p=f.elements.product.value===''?null:data.products[+f.elements.product.value];f.elements.grams.value=p?.grams??'';f.elements.price.value=p?.price??''};d.querySelector('[data-close]').onclick=()=>d.close();d.onclose=()=>d.remove();if(d.querySelector('[data-refresh]'))d.querySelector('[data-refresh]').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await saveQueue;if(!orderSync.equal(data,savedBase))throw Error('Salva prima le modifiche locali');const pid=data.products[f.elements.product.value]?.id,cid=data.colors[f.elements.filament.value]?.id;const state=await readState();data=state.data;revision=state.revision;savedBase=structuredClone(data);for(const [name,rows,key,label] of [['product',data.products,pid,p=>p.name],['filament',data.colors,cid,filamentLabel]]){const el=f.elements[name];el.innerHTML='<option value="">Seleziona</option>'+rows.map((r,i)=>`<option value="${i}">${esc(label(r))}</option>`).join('');const i=rows.findIndex(r=>r.id===key);el.value=i<0?'':String(i)} }catch(err){alert(err.message)}finally{b.disabled=false}};
 f.onsubmit=async e=>{e.preventDefault();const o=data.orders.find(x=>x.id===id),p=data.products[+f.elements.product.value],c=data.colors[+f.elements.filament.value],qty=f.elements.qty.valueAsNumber,price=f.elements.price.valueAsNumber,grams=optionalNumber(f.elements.grams.value);if(!o||o.cancellation||!p||!c||!Number.isInteger(qty)||qty<1||!validNumber(price)||(grams!==null&&!validNumber(grams)))return alert('Dati non validi');const parts=[{id:c.id,label:filamentLabel(c),priceKg:c.priceKg??null,grams}];const old=total(o);o.items.push({...p,price,qty,colors:parts.map(x=>x.label),filamentCosts:parts,unitCost:unitCost(parts),printed:false});o.salePrice=Math.round((old+price*qty)*100)/100;d.close();await save();};d.showModal();
}

async function refreshDraftCatalog(button,selectedSpool){button.disabled=true;try{await saveQueue;if(!orderSync.equal(data,savedBase))throw Error('Salva prima le modifiche locali');const response=await fetch('/api/v2/catalog',{cache:'no-store'});if(!response.ok)throw Error('Catalogo non disponibile');const state=await response.json();if(page!=='Nuovo ordine'||!button.isConnected)return;const pid=data.products[selected]?.id, picked=new Map([...document.querySelectorAll('[name=pick]:checked')].map(e=>{
 const input=$('#allocation').querySelector('[data-grams="'+e.value+'"]');
 return [data.colors[+e.value]?.id,input&&input.dataset.automatic!=='true'?input.value:undefined];
}));if(selectedSpool)picked.set(selectedSpool,undefined);data.products=state.products;data.colors=state.colors;savedBase.products=structuredClone(state.products);savedBase.colors=structuredClone(state.colors);for(const key of ['categories','canonicalColors','variants'])if(state[key]){data[key]=state[key];savedBase[key]=structuredClone(state[key]);}syncToken=null;selected=data.products.findIndex(p=>p.id===pid);if(selected<0)selected=null;$('#draftProducts').innerHTML=data.products.map((p,i)=>`<div data-product-index="${i}" class="product ${selected===i?'selected':''}" onclick="selectDraftProduct(${i})">${pic(p)}<b>${esc(p.name)}</b><p>${money(p.price)}</p></div>`).join('');$('#draftFilaments').innerHTML=draftFilamentChoices(picked);searchProducts(productQueries[page]);updateEstimate(true,true);for(const e of $('#allocation').querySelectorAll('[data-grams]')){const old=picked.get(data.colors[+e.dataset.grams]?.id);if(old!==undefined){e.value=old;e.dataset.automatic='false';}}updateEstimate(false);return true;}catch(e){alert(e.message);return false;}finally{button.disabled=false}}

function selectDraftProduct(i){selected=i;document.querySelectorAll('#draftProducts [data-product-index]').forEach(e=>e.classList.toggle('selected',+e.dataset.productIndex===i));$('#unitSale').value=data.products[i].price??'';updateEstimate(true,true)}

let printSaving=false, autoReading=false;
async function setPrinted(n,j,printed){
 if(printSaving||autoReading){render();return;}
 printSaving=true;const id=data.orders[n].id;try{await saveQueue;if(!orderSync.equal(data,savedBase))throw Error('Salva prima le modifiche locali');await postJSON('/api/printed',{order:id,index:j,printed,revision});await load();}catch(e){alert(e.message);await load();}finally{printSaving=false;}
}
async function autoSyncOrders(){
 if(document.hidden||!me||!savedBase||printSaving||autoReading||pendingSaves||!['Ordini','Dashboard'].includes(page)||document.querySelector('dialog[open]')||document.activeElement?.matches('input:not([type=checkbox]),select,textarea')||!orderSync.equal(data,savedBase))return;
 autoReading=true;const currentPage=page,base=savedBase,token=syncToken;
 try{const r=await fetch('/api/v2/sync'+(token?'?token='+encodeURIComponent(token):''),{cache:'no-store'});if(!r.ok)return;const result=await r.json();if(page!==currentPage||savedBase!==base||syncToken!==token||pendingSaves||printSaving||!orderSync.equal(data,base))return;const state=expandSync(result,base);const changed=!orderSync.equal(data,state.data);data=state.data;revision=state.revision;savedBase=structuredClone(data);if(changed)render();}catch(e){console.debug('Sync ordini',e);}finally{autoReading=false;}
}
// Conditional revision probe avoids transferring unchanged snapshots.
async function probeOrders(){try{const r=await fetch('/api/v2/revision',{cache:'no-store'});if(!r.ok){await autoSyncOrders();return;}const v=await r.json();if(v.revision!==revision)await autoSyncOrders();}catch(e){console.debug('Revision probe',e);}}
let events=null,eventReady=false,remoteRevision=null;
function connectEvents(){if(events||document.hidden||!me||!window.EventSource)return;events=new EventSource('/api/v2/events');events.onopen=()=>eventReady=true;events.onerror=()=>{eventReady=false;};events.onmessage=e=>{try{remoteRevision=JSON.parse(e.data).revision;if(remoteRevision!==revision)void autoSyncOrders();}catch(_){}};}
function stopEvents(){events?.close();events=null;eventReady=false;}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopEvents();else{connectEvents();void probeOrders();}});
setInterval(()=>{if(!document.hidden&&me&&['Ordini','Dashboard'].includes(page)){connectEvents();if(!eventReady)void probeOrders();else if(remoteRevision!==null&&remoteRevision!==revision)void autoSyncOrders();}},5000);

async function photoAudit(){const v=$('#photoAuditResult');if(!v)return;try{const r=await fetch('/api/photos-audit');if(!r.ok)throw Error(await r.text());const d=await r.json();v.replaceChildren();const info=document.createElement('p');info.textContent=`${d.candidates.length} candidate · ${(d.bytes/1048576).toFixed(2)} MB · ${d.quarantine.length} in quarantena`;v.append(info);const button=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;v.append(b);};if(d.candidates.length)button('Sposta candidate in quarantena',async()=>{if(confirm('Spostare fino a 1000 immagini in quarantena recuperabile?'))await photoAuditAction('quarantine',{names:d.candidates.slice(0,1000).map(x=>x.name)});});for(const x of d.quarantine)button('Ripristina '+x.name.slice(0,12)+'…',()=>photoAuditAction('restore',{name:x.name}));}catch(e){v.textContent=e.message;}}
async function photoAuditAction(action,body){try{const r=await fetch('/api/photos-audit/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-BD-Request':'1'},body:JSON.stringify(body)});if(!r.ok)throw Error(await r.text());await photoAudit();}catch(e){alert(e.message);}}

let editBase=null,orderFields={},orderFiles=[];
function captureOrder(){const f=$('#order');if(!f)return;for(const k of ['customer','notes','source','status','shipBy','orderDate'])if(f.elements[k])orderFields[k]=f.elements[k].value;if(f.elements.shippingFiles.files.length)orderFiles=[...f.elements.shippingFiles.files];}
function restoreOrder(){const f=$('#order');for(const [k,v] of Object.entries(orderFields))if(f.elements[k])f.elements[k].value=v??'';f.elements.shippingFiles.onchange=()=>{orderFiles=[...f.elements.shippingFiles.files]};if(orderFiles.length){const dt=new DataTransfer();orderFiles.forEach(x=>dt.items.add(x));f.elements.shippingFiles.files=dt.files;}}
function localOrderDay(value){const date=new Date(value);return Number.isFinite(date.getTime())?[date.getFullYear(),date.getMonth()+1,date.getDate()].map((part,i)=>String(part).padStart(i?2:4,'0')).join('-'):'';}
function startEditOrder(n){editBase=structuredClone(data.orders[n]);draft=structuredClone(editBase.items);draftPrice=total(editBase);draftShipBy=editBase.shipBy||'';orderFields={customer:editBase.customer,notes:editBase.notes,source:editBase.source,status:editBase.status,shipBy:draftShipBy};orderFields.orderDate=localOrderDay(editBase.date);orderFiles=[];selected=null;page='Nuovo ordine';render();}
function inlineFilament(trigger){
 const d=document.createElement('dialog');
 d.className='product-category-dialog';
 d.innerHTML=`<form><h3>Nuova bobina</h3><label>Nome colore <input name="name" required maxlength="100"></label>
 <label>Marca <input name="brand" required maxlength="100"></label>${materialFields()}${finishField()}
 <label>Colore <input name="hex" type="color" value="#09b9c2"></label>
 <label>Prezzo al kg (€) <input name="priceKg" type="number" min="0" step=".01" required></label>
 <label>Giacenza iniziale (kg) <input name="initialKg" type="number" min="0" step="any"></label>
 <p data-error role="status"></p><div class="line"><button class="primary" type="submit">Salva e seleziona</button>
 <button type="button" data-close>Annulla</button></div></form>`;
 const form=d.querySelector('form'),submit=form.querySelector('[type=submit]'),close=form.querySelector('[data-close]');
 const error=form.querySelector('[data-error]'),spoolId=id();
 let saving=false,saved=false;
 close.onclick=()=>d.close();
 d.oncancel=e=>{if(saving)e.preventDefault();};
 d.onclose=()=>d.remove();
 form.onsubmit=async e=>{
  e.preventDefault();
  if(saving)return;
  const fields=new FormData(form),name=fields.get('name').trim(),brand=fields.get('brand').trim();
  const material=readMaterial(fields),kilos=optionalNumber(fields.get('initialKg'));
  if(!name||!brand||!material){error.textContent='Inserisci nome, marca e materiale.';return;}
  if(kilos!=null&&(!validNumber(kilos)||!Number.isSafeInteger(Math.round(kilos*1000000)))){
   error.textContent='Indica una giacenza iniziale valida.';return;
  }
  saving=true;submit.disabled=close.disabled=true;error.textContent='';
  try{
   if(!saved){
    await saveQueue;
    if(!orderSync.equal(data,savedBase))throw Error('Salva prima le modifiche locali');
    const spool={id:spoolId,name,brand,material,finish:fields.get('finish').trim()||null,hex:fields.get('hex'),
     priceKg:Number(fields.get('priceKg')),...(kilos==null?{}:{availableGrams:kilos*1000})};
    await postJSON('/api/changes',{changes:[{kind:'colors',id:spoolId,before:null,after:spool}]});
    saved=true;
   }
   if(await refreshDraftCatalog(trigger,spoolId))d.close();
   else{submit.textContent='Riprova selezione';error.textContent='Bobina salvata. Riprova ad aggiornarne la selezione.';}
  }catch(failure){error.textContent=failure.message;}
  finally{saving=false;submit.disabled=close.disabled=false;}
 };
 document.body.append(d);d.showModal();
}

async function inlineProduct(){const d=document.createElement('dialog');d.innerHTML='<form><h3>Nuovo prodotto</h3><label>Nome<input name="name" required></label><label>Prezzo €<input name="price" type="number" min="0" step=".01" required></label><label>Grammi<input name="grams" type="number" min="0" step="any"></label><label>Descrizione<textarea name="description"></textarea></label><fieldset><legend>Foto (massimo 3)</legend><input id="productPhotoPicker" type="file" accept="image/*" multiple><div id="productPhotoCount"></div><div id="productPhotoList" class="product-photo-list"></div></fieldset><button>Salva prodotto</button><button type="button" onclick="this.closest(\'dialog\').close()">Annulla</button></form>';d.querySelector('[name=name]').closest('label').insertAdjacentHTML('afterend',categoryField('99',true));document.body.append(d);const photoEntries=initProductPhotos({},d);d.onclose=()=>{for(const entry of photoEntries)if(entry.file)URL.revokeObjectURL(entry.src);d.remove()};d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),b=e.target.querySelector('button');b.disabled=true;try{const product={id:id(),categoryId:f.get('categoryId')??undefined,name:f.get('name').trim(),price:Number(f.get('price')),grams:optionalNumber(f.get('grams')),description:f.get('description'),photos:[]};if(!product.name)throw Error('Nome obbligatorio');product.photos=await collectPhotos(photoEntries);if(product.photos.length)product.photo=product.photos[0];await saveQueue;const r=await postJSON('/api/changes',{sync:true,token:syncToken,changes:[{kind:'products',id:product.id,before:null,after:product}]});const result=expandSync(r,savedBase);data=orderSync.merge(savedBase,data,result.data);savedBase=structuredClone(result.data);revision=result.revision;const idx=data.products.findIndex(x=>x.id===product.id);if(idx>=0){captureOrder();selected=idx;render();selectDraftProduct(idx);}d.close();}catch(e){alert(e.message)}finally{b.disabled=false}};d.showModal();}
function editDraftLine(index){
 const line=draft[index],productId=line.productId??line.id,oldParts=line.filamentCosts||[];
 const products=data.products.filter(product=>!product.archived||product.id===productId);
 if(!products.some(product=>product.id===productId))products.unshift({...line,id:productId});
 const spools=data.colors.map(spool=>({...spool,label:filamentLabel(spool)}));
 const historical=oldParts.map((part,index)=>{
  const current=part.id?spools.findIndex(spool=>spool.id===part.id):-1;
  if(current>=0)return current;
  spools.push({...part,label:part.label||line.colors?.[index]||'Filamento registrato'});
  return spools.length-1;
 });
 const dialog=document.createElement('dialog');
 dialog.innerHTML=`<form><h3>Modifica articolo</h3>
  <label>Prodotto<select name="product">${products.map((p,n)=>`<option value="${n}" ${p.id===productId?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
  <label>Quantità<input name="qty" type="number" min="1" required value="${esc(line.qty)}"></label>
  <label>Prezzo unitario (€)<input name="price" type="number" min="0" step=".01" required value="${esc(line.price)}"></label>
  <label><input name="printed" type="checkbox" ${line.printed?'checked':''}> Stampato</label>
  <fieldset><legend>Bobine</legend>${spools.map((spool,n)=>{
   const previous=oldParts[historical.indexOf(n)],picked=previous!=null;
   return `<div data-spool="${n}"><label><input type="checkbox" name="spool" value="${n}" ${picked?'checked':''}> ${esc(spool.label)}</label>
    <div data-weight ${picked?'':'hidden'}><label>Grammi per pezzo<input name="grams" type="number" min="0" step="any" value="${esc(previous?.grams)}" ${picked?'':'disabled'}></label>
    <label>Prezzo bobina (€/kg)<input name="priceKg" type="number" min="0" step="any" value="${esc(picked?previous.priceKg:spool.priceKg)}" ${picked?'':'disabled'}></label></div></div>`;
  }).join('')}</fieldset>
  <label>Variante SKU<select name="variant"></select></label>
  <button class="primary">Salva articolo</button><button type="button" onclick="this.closest('dialog').close()">Annulla</button></form>`;
 document.body.append(dialog);
 dialog.onclose=()=>dialog.remove();
 const form=dialog.querySelector('form');
 const picked=()=>[...form.querySelectorAll('[name=spool]:checked')].map(input=>Number(input.value));
 const sameSpools=selected=>selected.length===historical.length&&historical.every(n=>selected.includes(n));
 function refreshVariants(preferred=form.elements.variant.value){
  const product=products[Number(form.elements.product.value)],selected=picked();
  const options=(data.variants||[]).filter(v=>v.productId===product.id&&variantMatchesFilaments(v,selected.map(n=>spools[n].id)));
  if(line.variantId&&product.id===productId&&sameSpools(selected)&&!options.some(v=>v.id===line.variantId)){
   options.push({id:line.variantId,sku:line.sku||'Variante registrata'});
  }
  form.elements.variant.innerHTML='<option value="">Nessuna variante</option>'+options.map(v=>`<option value="${esc(v.id)}">${esc(v.sku)}</option>`).join('');
  if(options.some(v=>v.id===preferred))form.elements.variant.value=preferred;
 }
 refreshVariants(line.variantId);
 form.onchange=event=>{
  if(event.target.name==='spool'){
   const fields=event.target.closest('[data-spool]').querySelector('[data-weight]');
   fields.hidden=!event.target.checked;
   fields.querySelectorAll('input').forEach(input=>input.disabled=fields.hidden);
   refreshVariants();
  }
  if(event.target.name==='product'){
   form.elements.price.value=products[Number(form.elements.product.value)].price;
   refreshVariants('');
  }
 };
 form.onsubmit=event=>{
  event.preventDefault();
  const product=products[Number(form.elements.product.value)],selected=picked();
  const parts=selected.map(n=>{
   const spool=spools[n],previous=oldParts[historical.indexOf(n)];
   const fields=form.querySelector(`[data-spool="${n}"]`);
   const grams=optionalNumber(fields.querySelector('[name=grams]').value);
   const priceKg=optionalNumber(fields.querySelector('[name=priceKg]').value);
   const part={...(previous||{id:spool.id,label:spool.label,material:materialCodeForVariant(spool.material)||null,
    canonicalColorId:spool.canonicalColorId??null}),grams,priceKg};
   if(grams!==previous?.grams)delete part.estimatedGrams;
   if(priceKg!==previous?.priceKg)delete part.estimatedPrice;
   return part;
  });
  const variantId=form.elements.variant.value||null;
  const next={...(product.id===productId?line:product),qty:Number(form.elements.qty.value),
   price:Number(form.elements.price.value),printed:form.elements.printed.checked,filamentCosts:parts,
   colors:parts.length?parts.map(part=>part.label):!oldParts.length&&product.id===productId?line.colors:[],
   unitCost:unitCost(parts)};
  if(!(product.id===productId&&sameSpools(selected)&&variantId===(line.variantId??null))){
   delete next.sku;delete next.skuLineId;next.variantId=variantId;
  }
  draft[index]=next;
  dialog.close();
  render();
 };
 dialog.showModal();
}
