(function(g){
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function merge(b,l,r,path=''){
 if(equal(l,b))return r;if(equal(r,b)||equal(l,r))return l;
 if(obj(b)&&obj(l)&&obj(r)){const out={};for(const k of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])){const v=merge(b[k],l[k],r[k],path+'/'+k);if(v!==undefined)Object.defineProperty(out,k,{value:v,enumerable:true,writable:true,configurable:true});}return out;}
 if(['products','colors','orders','categories','canonicalColors','variants'].includes(path.slice(1))&&[b,l,r].every(a=>Array.isArray(a)&&a.every(x=>x&&x.id!=null)&&new Set(a.map(x=>x.id)).size===a.length)){
 const maps=[b,l,r].map(a=>new Map(a.map(x=>[x.id,x])));return [...new Set([...r,...l,...b].map(x=>x.id))].map(id=>merge(...maps.map(m=>m.get(id)),path+'/'+id)).filter(x=>x!==undefined);
 }
 throw Error('Modifiche incompatibili sullo stesso dato ('+path+'). Le modifiche locali non sono state scartate.');
}
g.orderSync={merge,equal};if(typeof module!=='undefined')module.exports=g.orderSync;
})(globalThis);
