async function labelRequest(action,body){const r=await fetch('/api/labels/'+action,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});if(!r.ok)throw Error(await r.text());return r;}
function printMessage({title,message,buttons}){
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');
  dialog.className='print-message';
  dialog.setAttribute('aria-labelledby','print-message-title');
  const titleNode=document.createElement('h2');
  titleNode.id='print-message-title';
  titleNode.textContent=title;
  const text=document.createElement('p');
  text.textContent=message;
  const actions=document.createElement('div');
  actions.className='print-message-actions';
  for(const [value,label,primary] of buttons){
   const button=document.createElement('button');
   button.type='button';
   button.textContent=label;
   if(primary)button.className='primary';
   if(value==='cancel'||buttons.length===1)button.autofocus=true;
   button.onclick=()=>dialog.close(value);
   actions.append(button);
  }
  dialog.append(titleNode,text,actions);
  dialog.addEventListener('close',()=>{resolve(dialog.returnValue);dialog.remove();},{once:true});
  document.body.append(dialog);
  dialog.showModal();
 });
}

async function labelDialog(button){
const single=button?.dataset.order!=null&&button?.dataset.file!=null;
const d=document.createElement('dialog');d.className='label-dialog';d.innerHTML=`<header class="lp-head"><h2>Stampa etichette</h2><button data-act="close" aria-label="Chiudi">✕</button></header><div class="lp-body"><section><h3>1. Seleziona etichette</h3><input id="labelSearch" type="search" placeholder="Cerca cliente, codice o articolo"><div id="labelChoices"></div></section><section><h3>2. Posiziona sul foglio</h3><p id="labelHint"></p><button id="labelAuto">Disponi automaticamente</button><div id="labelGrid"></div><details><summary>Impostazioni avanzate</summary><label>Margine quadrante (mm)<input id="labelMargin" type="number" min="0" max="20" value="5"></label><label><input id="labelCrop" type="checkbox" checked> Ritaglia margini</label><label>Margine sicurezza (mm)<input id="labelCropMargin" type="number" min="0" max="20" value="3"></label><label><input id="labelRotate" type="checkbox" checked> Rotazione automatica</label><label><input id="labelGuides" type="checkbox"> Linee taglio</label></details></section></div><div id="labelResult"></div><footer class="lp-footer"><strong id="labelCount"></strong><button data-act="preview">Anteprima PDF</button><button data-act="download">Scarica PDF</button><button class="primary" data-act="print">Stampa</button>${me.role==='admin'?'<button data-act="settings">Configura CUPS</button>':''}</footer>`;document.body.append(d);
const entries=[];for(const o of data.orders.filter(o=>!o.cancellation&&!['Consegnato','Annullato'].includes(o.status)))for(const a of o.shipping||[])if(!single||(o.id===button.dataset.order&&a.file===button.dataset.file))entries.push({o,a,slot:single?0:null});let active=null;const q=x=>d.querySelector(x),names=['Alto sinistra','Alto destra','Basso sinistra','Basso destra'];
function draw(){const chosen=entries.filter(e=>e.slot!==null);if(!chosen.includes(active))active=chosen[0]||null;const search=q('#labelSearch').value.toLowerCase();q('#labelChoices').replaceChildren();for(const e of entries){const title=[e.o.orderCode||e.o.id,e.o.customer].filter(Boolean).join(' · '),items=(e.o.items||[]).map(i=>i.name).join(', ');if(![title,items,e.a.name].join(' ').toLowerCase().includes(search))continue;const row=document.createElement('div');row.className='lp-choice'+(e===active?' active':'');const c=document.createElement('input');c.type='checkbox';c.checked=e.slot!==null;c.setAttribute('aria-label',title);const info=document.createElement('button');info.type='button';info.className='lp-info';const b=document.createElement('strong');b.textContent=title;const sub=document.createElement('small');sub.textContent=items||e.a.name;const file=document.createElement('small');file.textContent=e.a.name;info.append(b,sub,file);const toggle=()=>{if(e.slot!==null){e.slot=null;}else{const free=Array.from({length:100},(_,i)=>i).find(i=>!chosen.some(x=>x.slot===i));if(free===undefined)return;e.slot=free;active=e;}draw();};c.onchange=toggle;info.onclick=()=>{if(e.slot===null)toggle();else{active=e;draw();}};row.append(c,info);q('#labelChoices').append(row);}if(!q('#labelChoices').children.length)q('#labelChoices').textContent='Nessuna etichetta disponibile.';
const sheets=chosen.length?Math.floor(Math.max(...chosen.map(e=>e.slot))/4)+1:0;q('#labelCount').textContent=`${chosen.length} etichette · ${sheets} fogli`;q('#labelHint').textContent=active?'Posiziona: '+(active.o.orderCode||active.o.customer||active.a.name)+' — tocca un quadrante':'Seleziona almeno una etichetta.';q('#labelGrid').replaceChildren();for(let i=0;i<Math.max(1,sheets);i++){const wrap=document.createElement('div');const h=document.createElement('strong');h.textContent='Foglio '+(i+1);const sheet=document.createElement('div');sheet.className='lp-sheet';for(let j=0;j<4;j++){const slot=i*4+j,other=chosen.find(e=>e.slot===slot),cell=document.createElement('button');cell.className=other===active&&active?'active':'';cell.textContent=names[j]+(other?'\n'+(other.o.orderCode||other.o.customer||other.a.name):'\nLibero');cell.disabled=!active;cell.onclick=()=>{if(other&&other!==active)other.slot=active.slot;active.slot=slot;draw();};sheet.append(cell);}wrap.append(h,sheet);q('#labelGrid').append(wrap);}for(const b of d.querySelectorAll('[data-act=preview],[data-act=download],[data-act=print]'))b.disabled=!chosen.length;}
q('#labelSearch').oninput=draw;q('#labelAuto').onclick=()=>{entries.filter(e=>e.slot!==null).sort((a,b)=>a.slot-b.slot).forEach((e,i)=>e.slot=i);draw();};draw();
let url,printing=false;d.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);d.remove();});d.onclick=async e=>{let act=e.target.dataset.act;if(!act||printing)return;if(act==='close'){d.close();return;}e.target.disabled=true;try{if(act==='settings'){const c=await (await labelRequest('settings')).json();const host=prompt('Host CUPS',c.host||'');if(!host)return;const port=prompt('Porta',c.port||631);if(!port)return;const printer=prompt('Nome coda CUPS',c.printer||'');if(!printer)return;await labelRequest('settings',{host,port,printer});return;}const body={items:entries.filter(e=>e.slot!==null).map(e=>({order:e.o.id,file:e.a.file,slot:e.slot})),margin:+d.querySelector('#labelMargin').value,crop:d.querySelector('#labelCrop').checked,cropMargin:+d.querySelector('#labelCropMargin').value,rotate:d.querySelector('#labelRotate').checked,guides:d.querySelector('#labelGuides').checked};if(act==='print'){
 printing=true;
 const choice=await printMessage({title:'Stampare le etichette?',message:'Puoi controllare il foglio in anteprima prima di inviarlo alla stampante.',
  buttons:[['cancel','Annulla'],['preview','Anteprima PDF'],['print','Stampa',true]]});
 if(choice==='print'){
  const result=await (await labelRequest('print',body)).json();
  d.close();
  await load().catch(error=>console.warn('Aggiornamento ordini fallito',error));
  await printMessage({title:'Invio riuscito',message:result.warning||'Etichette inviate alla stampante.',buttons:[['close','Chiudi',true]]});
  return;
 }
 if(choice!=='preview')return;
 act='preview';
}const blob=await (await labelRequest('preview',body)).blob();if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);if(act==='download'){const a=document.createElement('a');a.href=url;a.download='etichette-A4.pdf';a.click();}else{const frame=document.createElement('iframe');frame.src=url;frame.style.cssText='width:100%;height:500px;background:white';d.querySelector('#labelResult').replaceChildren(frame);}}catch(err){
 console.error('Etichette:',err);
 await printMessage({title:'Operazione non riuscita',
  message:act==='print'?'Non è stato possibile inviare le etichette. Controlla che la stampante sia collegata e riprova.':'Non è stato possibile completare l’operazione. Riprova.',
  buttons:[['close','Chiudi',true]]});
}finally{printing=false;if(d.open)draw();}};d.showModal();}
