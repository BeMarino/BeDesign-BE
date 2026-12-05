(function(g){
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const label=c=>[c.name,c.brand||'Marca non specificata',c.material].filter(Boolean).join(' · ');
function recover(i,products,colors){
 const p=products.find(p=>p.id===i.id); const parts=Array.isArray(i.filamentCosts)&&i.filamentCosts.length?i.filamentCosts.map(x=>({...x})):(i.colors||[]).map(label=>({label}));
 for(const x of parts){const matches=colors.filter(c=>x.id?c.id===x.id:label(c)===x.label||c.name===x.label);if(matches.length===1){if(!x.id)x.estimatedSpool=true;x.id=matches[0].id;if(!valid(x.priceKg)&&valid(matches[0].priceKg)){x.priceKg=matches[0].priceKg;x.estimatedPrice=true;}}}
 if(parts.length===1&&!valid(parts[0].grams)){const w=valid(i.grams)?i.grams:p?.grams;if(valid(w)){parts[0].grams=w;if(!valid(i.grams))parts[0].estimatedGrams=true;}}
 return parts;
}
function cost(parts){return parts.length&&parts.every(x=>valid(x.grams)&&valid(x.priceKg))?parts.reduce((s,x)=>s+x.grams*x.priceKg/1000,0):null;}
function fill(data){let count=0;for(const o of data.orders)for(const i of o.items){if(valid(i.unitCost))continue;const parts=recover(i,data.products,data.colors),n=cost(parts);if(n!==null){i.filamentCosts=parts;i.unitCost=n;count++;}}return count;}
function missing(i){const p=i.filamentCosts||[];if(!p.length)return 'dati filamento mancanti';return p.map(x=>[!valid(x.grams)?'grammi':null,!valid(x.priceKg)?'€/kg':null].filter(Boolean).join(' e ')).filter(Boolean).join(', ')||'costo non registrato';}
g.orderCosts={recover,cost,fill,missing};if(typeof module!=='undefined')module.exports=g.orderCosts;
})(globalThis);
