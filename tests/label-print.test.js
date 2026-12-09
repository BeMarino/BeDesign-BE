const {test}=require('node:test'),assert=require('node:assert/strict'),{validate,config}=require('../label-print');const file='a'.repeat(32)+'.pdf',orders=[{id:'a',shipping:[{file}]}];test('quadrant and attachment validation',()=>{const x={order:'a',file,slot:3};assert.equal(validate({items:[x]},orders,'/tmp').items[0].slot,3);assert.throws(()=>validate({items:[x,x]},orders,'/tmp'));assert.throws(()=>validate({items:[{...x,order:'b'}]},orders,'/tmp'));assert.throws(()=>validate({items:[{...x,slot:100}]},orders,'/tmp'));});test('CUPS configuration validation',()=>{assert.equal(config({host:'192.168.1.2',printer:'HP'}).port,631);assert.throws(()=>config({host:'-h',printer:'HP'}));});
test('crop defaults, margin and inactive orders',()=>{const x={order:'a',file,slot:0};const v=validate({items:[x]},orders,'/tmp');assert.equal(v.crop,true);assert.equal(v.cropMargin,3);assert.equal(validate({items:[x],crop:false},orders,'/tmp').crop,false);assert.throws(()=>validate({items:[x],cropMargin:21},orders,'/tmp'));for(const status of ['Consegnato','Annullato'])assert.throws(()=>validate({items:[x]},[{...orders[0],status}],'/tmp'));});

test('product names come from stored order',()=>{const x={order:'a',file,slot:0,names:['fake']};assert.deepEqual(validate({items:[x]},[{...orders[0],items:[{name:'Vaso'},{name:'  Wall art  '}]}],'/tmp').items[0].names,['Vaso','Wall art']);});

test('quantity and historical colors from order items',()=>{const x={order:'a',file,slot:0};assert.deepEqual(validate({items:[x]},[{...orders[0],items:[{name:'Vaso',qty:2,colors:['Nero · Bambu · PLA','Bianco · Bambu · PLA']},{name:'Piatto',qty:1,filamentCosts:[{label:'Verde · Marca · PETG'}]},{name:'Vaso',qty:3,colors:['Rosso']}]}],'/tmp').items[0].names,['2 x Vaso - Nero, Bianco','1 x Piatto - Verde','3 x Vaso - Rosso']);});
test('records print submission only for the selected order attachments', () => {
  const {markPrinted} = require('../label-print');
  const selected = {file: 'selected.pdf'};
  const other = {file: 'other.pdf'};
  const previous = {file: 'previous.pdf', printedAt: '2026-12-01T10:00:00.000Z'};
  const orders = [
    {id: 'first', shipping: [selected, other]},
    {id: 'second', shipping: [previous]},
  ];
  const printedAt = '2026-12-09T10:00:00.000Z';

  markPrinted(orders, [{order: 'first', file: selected.file}], printedAt);

  assert.equal(selected.printedAt, printedAt);
  assert.equal(other.printedAt, undefined);
  assert.equal(previous.printedAt, '2026-12-01T10:00:00.000Z');
});
