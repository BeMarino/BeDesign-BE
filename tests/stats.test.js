const test=require('node:test');
const assert=require('node:assert/strict');
const {report}=require('../stats');
const {fill}=require('../public/costs');

const item=(id,fields={})=>({
  id,name:id,categoryId:'01',qty:1,price:10,unitCost:2,
  filamentCosts:[{id:'spool',priceKg:20,grams:100}],...fields
});
const order=(id,date,fields={})=>({id,date,status:'Consegnato',items:[item('p')],...fields});
const dataset=(...orders)=>({orders,categories:[{id:'01',name:'Vasi'}]});
const days=(from,to,fields={})=>({from,to,...fields});

test('Rome date boundaries handle spring and autumn clock changes',()=>{
  let result=report(dataset(
    order('before','2026-03-28T22:59:59Z'),
    order('first','2026-03-28T23:00:00Z'),
    order('last','2026-03-29T21:59:59Z'),
    order('after','2026-03-29T22:00:00Z')
  ),days('2026-03-29','2026-03-29'));
  assert.equal(result.metrics.orders,2);
  assert.equal(result.previousMetrics.orders,1);
  result=report(dataset(
    order('repeat-time-a','2026-10-25T02:25:00+02:00'),
    order('repeat-time-b','2026-10-25T02:25:00+01:00')
  ),days('2026-10-25','2026-10-25'));
  assert.equal(result.metrics.orders,2);
});

test('presets include today in Rome and compare the same number of civil days',()=>{
  const now=new Date('2026-12-05T23:15:00Z');
  const data=dataset(order('today','2026-12-06'),order('yesterday','2026-12-05'));
  const today=report(data,{preset:'today'},now);
  assert.deepEqual(today.period,{from:'2026-12-06',to:'2026-12-06',endExclusive:'2026-12-07'});
  assert.equal(today.metrics.orders,1);
  assert.equal(today.previousMetrics.orders,1);
  assert.equal(report(data,{preset:'yesterday'},now).period.from,'2026-12-05');
  assert.equal(report(data,{preset:'last7'},now).series.length,7);
});

test('weekly, monthly and yearly buckets are chronological and keep empty periods',()=>{
  const data=dataset(order('one','2026-12-02'));
  const week=report(data,days('2026-12-01','2026-12-14',{groupBy:'week'}));
  assert.deepEqual(week.series.map(({from,to,orders})=>[from,to,orders]),[
    ['2026-12-01','2026-12-06',1],['2026-12-07','2026-12-13',0],['2026-12-14','2026-12-14',0]
  ]);
  assert.equal(report(data,days('2026-11-01','2026-12-31',{groupBy:'month'})).series.length,2);
  assert.equal(report(data,days('2025-01-01','2026-12-31',{groupBy:'year'})).series.length,2);
  assert.throws(()=>report(data,days('2026-02-30','2026-03-02')),/Intervallo/);
});

test('final sale includes adjustments, reconciles cents and counts orders once',()=>{
  const data=dataset(order('discount','2026-12-01',{salePrice:29.99,paid:20,items:[item('p'),item('q'),item('r')]}),
    order('surcharge','2026-12-02',{salePrice:10.01,paid:8}));
  const r=report(data,days('2026-12-01','2026-12-02'));
  assert.equal(r.metrics.orders,2);
  assert.equal(r.metrics.units,4);
  assert.equal(r.metrics.revenue,40);
  assert.equal(Object.hasOwn(r.metrics,'paid'),false);
  assert.equal(r.metrics.cost,8);
  assert.equal(r.metrics.profit,32);
  assert.equal(r.metrics.grams,400);
  assert.equal(r.products.find(product=>product.id==='r').revenue,9.99);
  assert.equal(r.categories[0].revenue,40);
});

test('zero weights, zero revenue and cancellations are handled separately',()=>{
  const data=dataset(order('zero-list','2026-12-01',{salePrice:5,items:[item('p',{price:0})]}),
    order('cancelled','2026-12-01',{status:'Annullato',salePrice:20}),
    order('no-date',null));
  const result=report(data,days('2026-12-01','2026-12-01'));
  assert.equal(result.metrics.orders,1);
  assert.equal(result.metrics.revenue,5);
  assert.equal(result.metrics.unallocatedRevenue,5);
  assert.equal(result.products[0].missingRevenueLines,1);
  assert.equal(result.missingOrderDates,1);
  assert.equal(result.comparison.revenue.percent,null);
  assert.equal(report(data,days('2026-12-01','2026-12-01',{status:'cancelled'})).metrics.revenue,20);
  assert.equal(report(data,days('2026-12-02','2026-12-02')).metrics.margin,null);
});

test('historical material cost is unaffected by current filament prices or estimates',()=>{
  const data=dataset(order('old','2026-12-01',{items:[item('p'),item('q',{unitCost:null,grams:null,filamentCosts:[{id:'spool'}]})]}));
  data.products=[{id:'q',grams:5}];
  data.colors=[{id:'spool',priceKg:990}];
  assert.equal(fill(data),1);
  const result=report(data,days('2026-12-01','2026-12-01')).metrics;
  assert.equal(result.cost,2);
  assert.equal(result.grams,100);
  assert.equal(result.missingCostLines,1);
  assert.equal(result.missingGramLines,1);
});

test('cross-filters combine AND between dimensions and OR within a dimension',()=>{
  const data=dataset(
    order('one','2026-12-01',{source:'VIN',salePrice:30,paid:15,items:[
      item('p',{categoryId:'01',price:20,sku:'01-0001-PLA-001',
        filamentCosts:[{material:'PLA',canonicalColorId:'001',grams:100}]}),
      item('q',{categoryId:'02',price:10,sku:'02-0002-PETG-002',
        filamentCosts:[{material:'PETG',canonicalColorId:'002',grams:80}]})
    ]}),
    order('two','2026-12-01',{source:'PVT',items:[
      item('r',{categoryId:'02',sku:'02-0003-PLA-001',
        filamentCosts:[{material:'PLA',canonicalColorId:'001',grams:100}]})
    ]})
  );
  const query=days('2026-12-01','2026-12-01',{category:['01','02'],material:'PLA',
    color:'001',source:'VIN',orderStatus:'Consegnato'});
  const result=report(data,query);
  assert.equal(result.metrics.orders,1);
  assert.equal(result.metrics.units,1);
  assert.equal(result.metrics.revenue,20);
  assert.equal(Object.hasOwn(result.metrics,'paid'),false);
  assert.equal(result.metrics.grams,100);
  assert.equal(result.series[0].revenue,20);
  assert.deepEqual(result.products.map(row=>row.id),['p']);
  assert.equal(report(data,{...query,sku:'02-0003-PLA-001'}).metrics.orders,0);
});

test('all charts use real data, with overlapping colors and independent catalog dates',()=>{
  const data=dataset(order('one','2026-12-01',{source:'VIN',items:[
    item('p',{qty:2,filamentCosts:[
      {material:'PLA',canonicalColorId:'001',grams:10},
      {material:'PETG',canonicalColorId:'002',grams:5}
    ]})
  ]}));
  data.products=[{id:'p',categoryId:'01',createdAt:'2026-12-01T10:00:00Z'},{id:'q',categoryId:'01'}];
  data.canonicalColors=[{id:'001',name:'Rosso',hex:'#FF0000'},{id:'002',name:'Blu',hex:'#0000FF'}];
  const result=report(data,days('2026-12-01','2026-12-01'));
  assert.equal(result.charts.length,15);
  assert.equal(new Set(result.charts.map(chart=>chart.key)).size,15);
  const charts=new Map(result.charts.map(chart=>[chart.key,chart]));
  assert.deepEqual(charts.get('colors').series[0].values,[2,2]);
  assert.equal(charts.get('materials').denominator,30);
  assert.deepEqual(charts.get('cumulative').series[0].values,[16]);
  assert.deepEqual(charts.get('newProducts').series[0].values,[1]);
  const filtered=report(data,days('2026-12-01','2026-12-01',{source:'PVT'}));
  assert.equal(filtered.metrics.orders,0);
  assert.deepEqual(filtered.charts.find(chart=>chart.key==='newProducts').series[0].values,[1]);
});
