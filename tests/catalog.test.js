const test=require('node:test');
const assert=require('node:assert/strict');
const {migrate,applyProducts,changeCategory}=require('../catalog');
const {apply}=require('../changes');
const {create}=require('../read-api');

const date='2026-12-05T17:00:00.000Z';
const legacy=()=>({
  products:[{id:'p',name:'Vaso',price:25,photos:['/api/photos/sample'],stl:'m',rotation:90}],
  colors:[],
  orders:[{id:'o',items:[{productId:'p',qty:3,price:25}]}],
});
const row=(data,revision)=>({body:JSON.stringify(data),revision});

test('catalog migration preserves references and is idempotent',()=>{
  const data=legacy(), original=structuredClone(data);
  migrate(data);
  assert.equal(data.categories.length,20);
  assert.deepEqual(data.products[0],{...original.products[0],modelId:1,categoryId:'99',createdAt:null,updatedAt:null,archived:false});
  assert.deepEqual(data.orders,original.orders);
  assert.deepEqual(migrate(structuredClone(data)),data);
});

test('migration repairs duplicate model IDs and preserves customized categories and counters',()=>{
  const data=migrate(legacy());
  changeCategory(data,'01','update',{name:'Vasi personalizzati'});
  changeCategory(data,'02','delete',{});
  data.products.push({id:'another',modelId:1,categoryId:'01',createdAt:date});
  data.catalogCounters.nextModelId=30;
  migrate(data);
  assert.equal(data.categories[0].name,'Vasi personalizzati');
  assert.equal(data.categories.some(c=>c.id==='02'),false);
  assert.deepEqual(data.products.map(p=>p.modelId),[1,30]);
  assert.equal(data.products[1].createdAt,date);
  assert.equal(data.catalogCounters.nextModelId,31);
});

test('legacy writes preserve product metadata; deletion archives the original product',()=>{
  const before=migrate(legacy());
  const unchanged=applyProducts(legacy(),before,date);
  assert.deepEqual(unchanged.products,before.products);
  const old=legacy().products[0];
  const changed=apply(structuredClone(before),[{kind:'products',id:'p',before:old,after:{...old,price:30}}]);
  applyProducts(changed,before,date);
  assert.equal(changed.products[0].modelId,1);
  assert.equal(changed.products[0].updatedAt,date);
  assert.equal(changed.products[0].createdAt,null);
  const deleted=applyProducts({...legacy(),products:[]},changed,date);
  assert.equal(deleted.products[0].archived,true);
  assert.deepEqual(deleted.orders,before.orders);
});

test('new products get distinct server-assigned IDs and dates across serial writes',()=>{
  let before=migrate(legacy());
  for(const id of ['one','two']){
    const next=structuredClone(before);
    next.products.unshift({id,modelId:777,createdAt:'untrusted',updatedAt:'untrusted'});
    before=applyProducts(next,before,date);
  }
  assert.deepEqual(before.products.map(p=>p.modelId),[3,2,1]);
  assert.deepEqual(before.products.slice(0,2).map(p=>p.createdAt),[date,date]);
});

test('category disablement preserves history and category IDs are never reused',()=>{
  const before=migrate(legacy());
  const category=changeCategory(before,null,'create',{name:'Una nuova categoria'});
  assert.equal(category.id,'20');
  before.products[0].categoryId=category.id;
  changeCategory(before,category.id,'update',{name:'Rinominata',active:false});
  assert.throws(()=>changeCategory(before,category.id,'delete',{}),/referenziata/);
  assert.equal(applyProducts(structuredClone(before),before,date).products[0].categoryId,'20');
  const next=structuredClone(before);
  next.products.push({id:'q',categoryId:'20'});
  assert.throws(()=>applyProducts(next,before,date),/non disponibile/);
  const free=changeCategory(before,null,'create',{name:'Libera'});
  changeCategory(before,free.id,'delete',{});
  assert.equal(changeCategory(before,null,'create',{name:'Ricevuta'}).id,'22');
  before.catalogCounters.nextCategoryId=99;
  assert.equal(changeCategory(before,null,'create',{name:'Numero 100'}).id,'100');
});

test('categories participate in full and incremental sync for authorized clients',()=>{
  const data=migrate(legacy()),sync=create();
  const first=sync.sync(row(data,1),true);
  assert.equal(first.data.categories.length,20);
  changeCategory(data,'01','update',{name:'Vasi personalizzati'});
  const next=sync.sync(row(data,2),true,first.token);
  assert.deepEqual(next.patches.categories.upsert,[data.categories[0]]);
  assert.deepEqual(sync.sync(row(data,2),false,first.token).data.categories,[]);
});
