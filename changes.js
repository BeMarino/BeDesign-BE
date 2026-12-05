const {isDeepStrictEqual:equal}=require('node:util');
const {merge}=require('./public/sync');
const catalogFields=['categoryId','modelId','createdAt','updatedAt','archived'];
function matchesLegacyProduct(current,before){
 if(!current||!before)return false;
 const comparable={...current};
 for(const key of catalogFields)if(!Object.hasOwn(before,key))delete comparable[key];
 return equal(comparable,before);
}
function apply(data,changes){
 if(!Array.isArray(changes)||changes.length>10000)throw Error('Modifiche non valide');
 const seen=new Set();
 for(const c of changes){
 if(!c||!['orders','products','colors'].includes(c.kind)||typeof c.id!=='string'||!c.id||Buffer.byteLength(c.id)>255||!('before' in c)||!('after' in c)||[c.before,c.after].some(x=>x!==null&&(!x||typeof x!=='object'||Array.isArray(x)||x.id!==c.id)))throw Error('Record non valido');
 const key=c.kind+'\0'+c.id;if(seen.has(key))throw Error('Modifica duplicata');seen.add(key);
 const list=data[c.kind],idx=list.findIndex(x=>x.id===c.id),current=idx<0?null:list[idx];
 let next;try{if(equal(current,c.after))continue;if(equal(current,c.before)||(c.kind==='products'&&c.after===null&&matchesLegacyProduct(current,c.before)))next=c.after;else if(c.before&&c.after&&current)next=merge(c.before,c.after,current);else throw Error('Record modificato o eliminato');}catch(e){throw Object.assign(Error('Conflitto '+c.kind+'/'+c.id+': '+e.message),{conflict:true})}
 if(next===null){if(idx>=0)list.splice(idx,1)}else if(idx>=0)list[idx]=next;else list.unshift(next);
 }return data;
}module.exports={apply};
