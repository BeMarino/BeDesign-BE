const test=require('node:test');
const assert=require('node:assert/strict');
const catalog=require('../catalog');
const variants=require('../variants');

function fixture(){
  const data=variants.initialize(catalog.migrate({
    products:[{id:'p',categoryId:'01',name:'Vaso'}],orders:[],colors:[
      {id:'spool1',brand:'A',material:'PLA Matte',canonicalColorId:'001'},
      {id:'spool2',brand:'B',material:'PLA+',canonicalColorId:'001'},
      {id:'spool3',brand:'A',material:'PETG',canonicalColorId:'002'}
    ]
  }));
  variants.upsertColor(data,null,{name:'Rosso',hex:'#ff0000'});
  variants.upsertColor(data,null,{name:'Blu',hex:'#0000ff'});
  return data;
}

const create=(data,parts)=>variants.createVariant(data,{productId:'p',parts}).variant;
const component=(material,colorId)=>({material,colorId});
const spool=filamentId=>({filamentId});

test('same canonical color and material share a SKU across spool brands',()=>{
  const data=fixture();
  const first=create(data,[spool('spool1')]);
  const second=create(data,[spool('spool2')]);
  assert.equal(first.sku,'01-0001-PLA-001');
  assert.equal(second.id,first.id);
  assert.equal(data.variants.length,1);
});

test('multi-material SKU sorts color IDs and rejects differently ordered compositions',()=>{
  const data=fixture();
  const parts=[component('PETG','002'),component('PLA','001'),component('PLA','001')];
  const variant=create(data,parts);
  assert.equal(variant.sku,'01-0001-MIX-001+002');
  assert.deepEqual(variant.parts,parts);
  assert.throws(()=>create(data,[...parts].reverse()),{status:409});
});

test('reclassification keeps SKU aliases and historic order snapshots',()=>{
  const original=fixture();
  const variant=create(original,[spool('spool1')]);
  const ordered=structuredClone(original);
  ordered.orders.push({id:'o',items:[{
    id:'p',variantId:variant.id,filamentCosts:[{id:'spool1',priceKg:24,grams:50}]
  }]});
  variants.applyOrderSnapshots(ordered,original);
  const updated=structuredClone(ordered);
  updated.products[0].categoryId='02';
  variants.applyCatalogChanges(updated,ordered);
  variants.applyOrderSnapshots(updated,ordered);
  assert.equal(updated.variants[0].sku,'02-0001-PLA-001');
  assert.deepEqual(updated.variants[0].aliases,['01-0001-PLA-001']);
  assert.deepEqual(updated.orders,ordered.orders);
  assert.equal(updated.orders[0].items[0].sku,'01-0001-PLA-001');
});

test('legacy writes preserve color links and do not invent SKU history',()=>{
  const before=fixture();
  const after=structuredClone(before);
  delete after.colors[0].canonicalColorId;
  after.orders.push({id:'old',items:[{id:'p',sku:'fabricated'}]});
  variants.applyCatalogChanges(after,before);
  variants.applyOrderSnapshots(after,before);
  assert.equal(after.colors[0].canonicalColorId,'001');
  assert.deepEqual(after.orders[0].items[0],{id:'p'});
});

test('order variant must match the selected filament composition',()=>{
  const before=fixture();
  const variant=create(before,[spool('spool1')]);
  const after=structuredClone(before);
  after.orders.push({id:'o',items:[{id:'p',variantId:variant.id,filamentCosts:[{id:'spool3'}]}]});
  assert.throws(()=>variants.applyOrderSnapshots(after,before),/composizione/);
});
