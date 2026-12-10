const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');

const audience='https://oauth2.googleapis.com/token';
const scope='https://www.googleapis.com/auth/firebase.messaging';
const subscriptionAge=30*24*60*60*1000;

module.exports=function orderPush(db,root){
  db.exec('CREATE TABLE IF NOT EXISTS order_push_devices (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, updated INTEGER NOT NULL)');
  const register=db.prepare('INSERT INTO order_push_devices VALUES (?,?,?) ON CONFLICT(token) DO UPDATE SET user_id=excluded.user_id,updated=excluded.updated');
  const remove=db.prepare('DELETE FROM order_push_devices WHERE token=? AND user_id=?');
  const devices=db.prepare('SELECT token,user_id FROM order_push_devices WHERE updated>=?');
  const expire=db.prepare('DELETE FROM order_push_devices WHERE updated<?');
  const keyFile='/config/firebase-service-account.json';
  let access,expires=0,refresh;

  async function authorize(key){
    if(access&&Date.now()<expires)return access;
    refresh??=(async()=>{
      const now=Math.floor(Date.now()/1000);
      const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
      const assertion=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:key.client_email,scope,aud:audience,iat:now,exp:now+3600});
      const signature=crypto.sign('RSA-SHA256',Buffer.from(assertion),key.private_key).toString('base64url');
      const response=await fetch(audience,{method:'POST',signal:AbortSignal.timeout(10000),body:new URLSearchParams({
        grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:assertion+'.'+signature
      })});
      if(!response.ok)throw Error('OAuth Firebase HTTP '+response.status);
      const result=await response.json();
      access=result.access_token;
      expires=Date.now()+(result.expires_in-60)*1000;
      return access;
    })().finally(()=>{refresh=null});
    return refresh;
  }

  function detail(notification,financial){
    const summary=notification.code||'Ordine BeDesign';
    const price=financial&&Number.isFinite(notification.salePrice)
      ? 'Prezzo finale: '+notification.salePrice.toFixed(2).replace('.',',')+' €':'';
    const lines=notification.items.map(item=>{
      const materials=item.materials.map(part=>part.label+(Number.isFinite(part.grams)?' ('+part.grams+' g/pezzo)':''));
      return item.name+' × '+item.qty+(materials.length?' · '+materials.join(', '):'');
    });
    let text=[summary,...lines,price].filter(Boolean).join('\n');
    if(Buffer.byteLength(text)>3000){
      text=text.slice(0,2400);
      while(Buffer.byteLength(text)>2600)text=text.slice(0,-1);
      text=text+'\n… Dettagli completi in BeDesign'+(price?'\n'+price:'');
    }
    return text;
  }

  const previewSecret=crypto.randomBytes(32);
  const signPreview=(id,expires)=>crypto.createHmac('sha256',previewSecret).update(id+':'+expires).digest('hex');
  function verifyPreview(id,expires,signature){
    return /^[a-f0-9-]{36}$/.test(id)&&typeof expires==='string'&&/^\d{10,13}$/.test(expires)&&Number(expires)>Date.now()&&
      typeof signature==='string'&&/^[a-f0-9]{64}$/.test(signature)&&
      crypto.timingSafeEqual(Buffer.from(signature),Buffer.from(signPreview(id,expires)));
  }

  async function publish(notifications){
    if(!notifications.length||!fs.existsSync(keyFile))return;
    try{
      const threshold=Date.now()-subscriptionAge;
      expire.run(threshold);
      const targets=devices.all(threshold);
      if(!targets.length)return;
      const users=new Map((JSON.parse(fs.readFileSync(path.join(root,'auth.json'),'utf8')).users||[]).map(user=>[user.id,user]));
      const key=JSON.parse(fs.readFileSync(keyFile,'utf8'));
      const token=await authorize(key);
      const endpoint='https://fcm.googleapis.com/v1/projects/'+encodeURIComponent(key.project_id)+'/messages:send';
      for(const notification of notifications){
        const expires=Date.now()+60*60*1000;
        const preview=notification.type==='created'&&notification.items.some(item=>item.photo)
          ? '/api/push-preview/'+notification.id+'?expires='+expires+'&signature='+signPreview(notification.id,expires):'';
        await Promise.allSettled(targets.map(async device=>{
          const user=users.get(device.user_id);
          if(!user?.active||!['admin','operator','viewer'].includes(user.role))return;
          const financial=user.role==='admin'||(user.role==='operator'&&user.financial===true);
          const title=notification.type==='deleted'?'Ordine eliminato':'Nuovo ordine';
          const response=await fetch(endpoint,{method:'POST',signal:AbortSignal.timeout(15000),
            headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
            body:JSON.stringify({message:{token:device.token,
              android:{priority:'HIGH',ttl:'86400s'},data:{id:notification.id,title,
                summary:notification.code||'Ordine BeDesign',detail:detail(notification,financial),
                ...(notification.type==='created'?{orderId:String(notification.orderId)}:{}),
                ...(financial&&preview?{preview}:{})}}})});
          if(!response.ok){
            const body=await response.json().catch(()=>({}));
            if(body.error?.details?.some(entry=>entry.errorCode==='UNREGISTERED'))remove.run(device.token,device.user_id);
            else console.warn('Invio push Firebase: HTTP '+response.status);
          }
        })).then(results=>{
          if(results.some(result=>result.status==='rejected'))console.warn('Invio push Firebase: errore di rete');
        });
      }
    }catch(error){console.warn('Invio push Firebase non riuscito: '+error.name);}
  }

  return {register:(token,user)=>register.run(token,user,Date.now()),remove:(token,user)=>remove.run(token,user),publish,
    verifyPreview,configured:()=>fs.existsSync(keyFile)};
};
