const {randomUUID}=require('node:crypto');
const {isDeepStrictEqual:equal}=require('node:util');

const fields=['variantId','sku','skuLineId'];

function initialize(data){
  data.canonicalColors??=[];
  data.variants??=[];
  const maxId=data.canonicalColors.reduce((max,color)=>Math.max(max,Number(color.id)||0),0);
  const next=data.catalogCounters.nextCanonicalColorId;
  data.catalogCounters.nextCanonicalColorId=Math.max(Number.isSafeInteger(next)?next:1,maxId+1);
  return data;
}

function upsertColor(data,id,{name,hex}){
  name=typeof name==='string'?name.trim():'';
  if(!name||name.length>100||typeof hex!=='string'||!/^#[0-9a-f]{6}$/i.test(hex)){
    throw Error('Nome o colore HEX non valido');
  }
  const old=id==null?null:data.canonicalColors.find(color=>color.id===id);
  if(id!=null&&!old) throw Object.assign(Error('Colore canonico non trovato'),{status:404});
  if(old) return Object.assign(old,{name,hex:hex.toUpperCase()});
  const color={id:String(data.catalogCounters.nextCanonicalColorId++).padStart(3,'0'),name,hex:hex.toUpperCase()};
  data.canonicalColors.push(color);
  return color;
}

function materialCode(value){
  const code=typeof value==='string'?value.trim().toUpperCase().split(/[\s+_-]+/,1)[0]:'';
  if(!/^[A-Z][A-Z0-9]{0,15}$/.test(code)||code==='MIX') throw Error('Materiale non valido');
  return code;
}

function composition(data,parts){
  if(!Array.isArray(parts)||!parts.length||parts.length>30) throw Error('Composizione non valida');
  const canonicalIds=new Set(data.canonicalColors.map(color=>color.id));
  const filaments=new Map(data.colors.map(color=>[color.id,color]));
  return parts.map(part=>{
    if(!part||typeof part!=='object') throw Error('Componente non valido');
    const filament=filaments.get(part.filamentId);
    if(part.filamentId!=null&&!filament) throw Error('Filamento non trovato');
    const colorId=filament?filament.canonicalColorId:part.colorId;
    if(!canonicalIds.has(colorId)) throw Error('Seleziona un colore canonico per ogni componente');
    return {material:materialCode(filament?filament.material:part.material),colorId};
  });
}

function skuFor(model,parts){
  const materials=new Set(parts.map(part=>part.material));
  const colors=[...new Set(parts.map(part=>part.colorId))].sort((a,b)=>Number(a)-Number(b));
  const material=materials.size===1?[...materials][0]:'MIX';
  return [model.categoryId,String(model.modelId).padStart(4,'0'),material,colors.join('+')].join('-');
}

function ownersOfSkus(variants){
  const owners=new Map();
  for(const variant of variants){
    for(const sku of [variant.sku,...variant.aliases]){
      if(owners.has(sku)&&owners.get(sku)!==variant.id) throw Error('SKU o alias già assegnata: '+sku);
      owners.set(sku,variant.id);
    }
  }
  return owners;
}

function createVariant(data,{productId,parts}){
  const model=data.products.find(product=>product.id===productId&&!product.archived);
  if(!model) throw Object.assign(Error('Modello attivo non trovato'),{status:404});
  const components=composition(data,parts);
  const sku=skuFor(model,components);
  const existing=data.variants.find(variant=>variant.productId===productId&&equal(variant.parts,components));
  if(existing) return {variant:existing,created:false};
  if(ownersOfSkus(data.variants).has(sku)){
    throw Object.assign(Error('Composizione diversa con la stessa SKU: '+sku),{status:409});
  }
  const variant={id:randomUUID(),productId,parts:components,sku,aliases:[]};
  data.variants.push(variant);
  return {variant,created:true};
}

function colorHex(value){
  if(typeof value!=='string')return null;
  const hex=value.trim().toUpperCase();
  if(/^#[0-9A-F]{6}$/.test(hex))return hex;
  if(/^#[0-9A-F]{3}$/.test(hex))return '#'+[...hex.slice(1)].map(char=>char+char).join('');
  return null;
}

function linkFilamentColors(data,previousColors=data.colors){
  const previous=new Map(previousColors.map(filament=>[filament.id,filament]));
  const ids=new Set(data.canonicalColors.map(color=>color.id));
  const byHex=new Map();
  for(const color of data.canonicalColors){
    const hex=colorHex(color.hex);
    if(hex&&!byHex.has(hex))byHex.set(hex,color);
  }
  for(const filament of data.colors){
    const old=previous.get(filament.id);
    const hex=colorHex(filament.hex);
    if(old&&ids.has(old.canonicalColorId)&&hex===colorHex(old.hex)){
      filament.canonicalColorId=old.canonicalColorId;
      continue;
    }
    if(!hex){delete filament.canonicalColorId;continue;}
    let color=byHex.get(hex);
    if(!color){
      const name=(typeof filament.name==='string'?filament.name.trim().slice(0,100):'')||hex;
      color=upsertColor(data,null,{name,hex});
      byHex.set(hex,color);
    }
    filament.canonicalColorId=color.id;
  }
}

function applyCatalogChanges(data,before){
  data.canonicalColors=[...before.canonicalColors];
  const oldFilaments=new Map(before.colors.map(color=>[color.id,color]));
  for(const filament of data.colors){
    const previous=oldFilaments.get(filament.id);
    if(!Object.hasOwn(filament,'finish')&&Object.hasOwn(previous??{},'finish'))filament.finish=previous.finish;
    if(filament.finish!=null){
      if(typeof filament.finish!=='string'||filament.finish.trim().length>40)throw Error('Finitura non valida');
      filament.finish=filament.finish.trim()||null;
    }
  }
  linkFilamentColors(data,before.colors);
  const models=new Map(data.products.map(product=>[product.id,product]));
  const owners=ownersOfSkus(before.variants);
  data.variants=before.variants.map(variant=>{
    const model=models.get(variant.productId);
    if(!model) return variant;
    const sku=skuFor(model,variant.parts);
    if(owners.has(sku)&&owners.get(sku)!==variant.id) throw Error('SKU o alias già assegnata: '+sku);
    owners.set(sku,variant.id);
    if(sku===variant.sku) return variant;
    const aliases=[...new Set([...variant.aliases,variant.sku])].filter(alias=>alias!==sku);
    return {...variant,sku,aliases};
  });
}

function productOf(item){
  return item.productId??item.id;
}

function snapshotFilaments(item,filaments){
  for(const part of item.filamentCosts??[]){
    const filament=filaments.get(part.id);
    if(!filament)continue;
    if(filament.canonicalColorId)part.canonicalColorId=filament.canonicalColorId;
    else delete part.canonicalColorId;
    try{part.material=materialCode(filament.material);}
    catch{delete part.material;}
  }
}

function applyOrderSnapshots(data,before){
  const oldOrders=new Map(before.orders.map(order=>[order.id,order]));
  const variants=new Map(data.variants.map(variant=>[variant.id,variant]));
  const products=new Map(data.products.map(product=>[product.id,product]));
  const filaments=new Map(data.colors.map(filament=>[filament.id,filament]));
  for(const order of data.orders){
    const previous=oldOrders.get(order.id);
    const oldItems=previous?.items??[];
    if(equal(order.items,oldItems)) continue;
    const snapshots=new Map(oldItems.filter(item=>item.skuLineId).map(item=>[item.skuLineId,item]));
    const claimed=new Set(order.items.map(item=>item.skuLineId).filter(Boolean));
    const unclaimed=new Map();
    for(const line of snapshots.values()){
      if(claimed.has(line.skuLineId)) continue;
      const productId=productOf(line);
      unclaimed.set(productId,unclaimed.has(productId)?null:line);
    }
    const withoutLineId=new Map();
    for(const item of order.items){
      if(!item.skuLineId){
        const productId=productOf(item);
        withoutLineId.set(productId,(withoutLineId.get(productId)??0)+1);
      }
    }
    const used=new Set();
    for(const item of order.items){
      const productId=productOf(item);
      const old=item.skuLineId?snapshots.get(item.skuLineId)
        :!Object.hasOwn(item,'variantId')&&withoutLineId.get(productId)===1?unclaimed.get(productId):null;
      if(old){
        if(used.has(old.skuLineId)||productOf(item)!==productOf(old)||(item.variantId!=null&&item.variantId!==old.variantId)){
          throw Error('Variante storica incompatibile con la riga ordine');
        }
        used.add(old.skuLineId);
        for(const key of fields) item[key]=old[key];
        continue;
      }
      if(item.skuLineId) throw Error('Identificatore riga SKU non valido');
      if(item.variantId==null){
        if(!previous) snapshotFilaments(item,filaments);
        for(const key of fields) delete item[key];
        continue;
      }
      const variant=variants.get(item.variantId);
      if(!variant||variant.productId!==productOf(item)||products.get(variant.productId)?.archived!==false){
        throw Error('Variante non disponibile per il prodotto');
      }
      const purchased=new Set((item.filamentCosts??[]).map(part=>{
        const filament=filaments.get(part.id);
        if(!filament?.canonicalColorId) throw Error('Filamento privo di associazione canonica');
        return materialCode(filament.material)+'/'+filament.canonicalColorId;
      }));
      const expected=new Set(variant.parts.map(part=>part.material+'/'+part.colorId));
      if(purchased.size!==expected.size||[...purchased].some(part=>!expected.has(part))){
        throw Error('I filamenti della riga non corrispondono alla composizione della variante');
      }
      snapshotFilaments(item,filaments);
      item.skuLineId=randomUUID();
      item.sku=variant.sku;
    }
  }
}

module.exports={initialize,upsertColor,linkFilamentColors,createVariant,applyCatalogChanges,applyOrderSnapshots};
