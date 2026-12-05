const {isDeepStrictEqual: equal}=require('node:util');

const fallback='99';
const initialNames=[
  'Vasi e portavasi','Accessori per piante','Wall art','Scritte decorative',
  'Illuminazione',"Complementi d'arredo",'Organizzazione casa','Accessori bagno',
  'Accessori cucina','Accessori gaming','Accessori tecnologici','Animali','Natale',
  'Ricorrenze','Portachiavi','Gadget','Ricambi e componenti','Accessori sportivi','Modellismo'
];
const metadata=['modelId','createdAt','updatedAt'];
const positiveId=n=>Number.isSafeInteger(n)&&n>0;
const modelContent=p=>Object.fromEntries(Object.entries(p).filter(([key])=>!metadata.includes(key)));
const storedDate=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))
  && new Date(value).toISOString()===value?value:null;

function migrate(data){
  data.categories??=initialNames.map((name,index)=>({
    id:String(index+1).padStart(2,'0'),name,active:true
  })).concat({id:fallback,name:'Altro',active:true});
  if(!data.categories.some(c=>c.id===fallback)){
    data.categories.push({id:fallback,name:'Altro',active:true});
  }
  const categories=new Set(data.categories.map(c=>c.id));
  const models=new Set();
  let nextModelId=positiveId(data.catalogCounters?.nextModelId)?data.catalogCounters.nextModelId:1;
  let nextCategoryId=Math.max(20,data.catalogCounters?.nextCategoryId||20);
  for(const id of categories){
    const number=Number(id);
    if(id!==fallback&&positiveId(number)) nextCategoryId=Math.max(nextCategoryId,number+1);
  }
  for(const product of data.products){
    if(positiveId(product.modelId)) nextModelId=Math.max(nextModelId,product.modelId+1);
  }
  for(const product of data.products){
    if(!positiveId(product.modelId)||models.has(product.modelId)) product.modelId=nextModelId++;
    models.add(product.modelId);
    if(!categories.has(product.categoryId)) product.categoryId=fallback;
    product.createdAt=storedDate(product.createdAt);
    product.updatedAt=storedDate(product.updatedAt);
    product.archived=product.archived===true;
  }
  data.catalogCounters={...data.catalogCounters,nextModelId,nextCategoryId};
  return data;
}

function applyProducts(data,before,now=new Date().toISOString()){
  const previous=new Map(before.products.map(p=>[p.id,p]));
  const categories=new Map(before.categories.map(c=>[c.id,c]));
  data.categories=before.categories;
  data.catalogCounters={...before.catalogCounters};

  const seen=new Set();
  for(const candidate of data.products){
    if(!candidate||typeof candidate.id!=='string'||!candidate.id||seen.has(candidate.id)){
      throw Error('ID prodotto non valido o duplicato');
    }
    const old=previous.get(candidate.id);
    seen.add(candidate.id);
    candidate.categoryId??=old?.categoryId??fallback;
    candidate.archived??=old?.archived??false;
    if(typeof candidate.archived!=='boolean') throw Error('Stato prodotto non valido');
    const category=categories.get(candidate.categoryId);
    if(!category||(candidate.categoryId!==old?.categoryId&&!category.active)){
      throw Error('Categoria non disponibile');
    }
    candidate.modelId=old?old.modelId:data.catalogCounters.nextModelId++;
    candidate.createdAt=old?old.createdAt:now;
    candidate.updatedAt=old&&equal(modelContent(candidate),modelContent(old))?old.updatedAt:now;
  }
  for(const old of before.products){
    if(!seen.has(old.id)){
      data.products.push(old.archived?old:{...old,archived:true,updatedAt:now});
    }
  }
  return data;
}

function changeCategory(data,id,action,input){
  const existing=data.categories.find(c=>c.id===id);
  if(action!=='create'&&!existing) throw Object.assign(Error('Categoria non trovata'),{status:404});
  if(action==='delete'){
    const referenced=data.products.some(p=>p.categoryId===id)
      ||data.orders.some(o=>(o.items||[]).some(item=>item.categoryId===id));
    if(id===fallback||referenced) throw Error('Categoria riservata o referenziata');
    data.categories=data.categories.filter(c=>c!==existing);
    return null;
  }
  const name=typeof input.name==='string'?input.name.trim():'';
  const active=input.active??existing?.active??true;
  if(!name||name.length>100||typeof active!=='boolean'||(id===fallback&&!active)){
    throw Error('Nome o stato categoria non valido');
  }
  if(existing){
    Object.assign(existing,{name,active});
    return existing;
  }
  const counter=data.catalogCounters;
  if(counter.nextCategoryId===Number(fallback)) counter.nextCategoryId++;
  const category={id:String(counter.nextCategoryId++),name,active};
  data.categories.push(category);
  return category;
}

module.exports={migrate,applyProducts,changeCategory};
