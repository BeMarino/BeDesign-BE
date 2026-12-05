const statusNames=['Ordine ricevuto','Da stampare','In stampa','Post-produzione',
  'Da impacchettare','Pronto per la consegna','Consegnato','Annullato'];
const sourceNames={VIN:'Vinted',AMZ:'Amazon',PVT:'Privato',ECM:'E-commerce',
  ETS:'Etsy',EBY:'eBay',ALT:'Altro'};
const dimensions=['category','product','sku','material','color','source','orderStatus'];
const lineDimensions=dimensions.slice(0,5);
const unknown='__unknown__';

function filters(query){
  return Object.fromEntries(dimensions.map(key=>{
    const values=Array.isArray(query[key])?query[key]:query[key]==null?[]:[query[key]];
    if(values.length>200||values.some(value=>typeof value!=='string'||!value||value.length>255)){
      throw Error('Filtro non valido: '+key);
    }
    return [key,new Set(values)];
  }));
}

function describeItem(item,variant){
  const parts=Array.isArray(item.filamentCosts)?item.filamentCosts:[];
  const composition=variant?.parts??[];
  const materials=new Set([...composition.map(part=>part.material),...parts.map(part=>part.material)].filter(Boolean));
  const colors=new Set([...composition.map(part=>part.colorId),...parts.map(part=>part.canonicalColorId)].filter(Boolean));
  return {
    category:item.categoryId??unknown,product:item.productId??item.id??unknown,
    sku:item.sku??unknown,material:materials.size?[...materials]:[unknown],
    color:colors.size?[...colors]:[unknown],parts
  };
}

function matches(value,selected){
  return !selected.size||(Array.isArray(value)?value.some(id=>selected.has(id)):selected.has(value));
}

function matchesLine(row,selected){
  return lineDimensions.every(key=>matches(row[key],selected[key]));
}

function filterOptions(data){
  const maps=Object.fromEntries(dimensions.map(key=>[key,new Map()]));
  const labels={
    category:new Map((data.categories??[]).map(row=>[row.id,row.name])),
    product:new Map((data.products??[]).map(row=>[row.id,row.name])),
    color:new Map((data.canonicalColors??[]).map(row=>[row.id,row.name])),
  };
  function add(key,value,fallback){
    if(value==null)return;
    const label=value===unknown?'Sconosciuto':labels[key]?.get(value)??fallback??value;
    if(!maps[key].has(value))maps[key].set(value,label);
  }
  for(const key of ['category','product','color'])for(const [id,label] of labels[key])add(key,id,label);
  return {
    addOrder(source,status){add('source',source,sourceNames[source]);add('orderStatus',status);},
    addLine(row,item){
      add('category',row.category);
      add('product',row.product,item.name);
      add('sku',row.sku);
      row.material.forEach(value=>add('material',value));
      row.color.forEach(value=>add('color',value));
    },
    result(){
      return Object.fromEntries(dimensions.map(key=>[key,[...maps[key]]
        .sort((a,b)=>key==='orderStatus'?statusNames.indexOf(a[0])-statusNames.indexOf(b[0]):String(a[1]).localeCompare(String(b[1]),'it'))
        .map(([id,label])=>({id,label}))]));
    },
  };
}

function addMetric(map,id,label,value,color){
  const previous=map.get(id)??{label,value:0,...(color?{color}:{})};
  previous.value+=value;
  map.set(id,previous);
}

function collect(data){
  const colors=new Map((data.canonicalColors??[]).map(row=>[row.id,row]));
  const channels=new Map(),colorItems=new Map(),materialGrams=new Map();
  const weekdays=Array(7).fill(0);
  return {
    order(source,weekday,revenue){
      if(revenue!==null){
        addMetric(channels,source,sourceNames[source]??(source===unknown?'Canale sconosciuto':source),revenue/100);
        weekdays[weekday]+=revenue/100;
      }
    },
    line(row,qty){
      for(const id of row.color){
        if(id===unknown)continue;
        const color=colors.get(id);
        addMetric(colorItems,id,color?.name??id,qty,color?.hex);
      }
      for(const part of row.parts){
        if(!part.estimatedGrams&&typeof part.grams==='number'&&Number.isFinite(part.grams)&&part.grams>=0){
          const material=part.material??unknown;
          addMetric(materialGrams,material,material===unknown?'Materiale sconosciuto':material,part.grams*qty);
        }
      }
    },
    results(){return {channels:[...channels.values()],colorItems:[...colorItems.values()],
      materialGrams:[...materialGrams.values()],weekdays};},
  };
}

const financial=[
  ['Fatturato','revenue'],['Costi registrati','cost'],['Guadagno','profit']
];
function chart(key,title,type,unit,labels,series,extra={}){
  return {key,title,type,unit,labels,series,...extra};
}
function summarySeries(name,values){return {name,values};}
function ranked(key,title,type,unit,rows,{other=false,note=''}={}){
  const values=rows.filter(row=>Number.isFinite(row.value)&&(type!=='donut'||row.value!==0))
    .sort((a,b)=>b.value-a.value||String(a.label).localeCompare(String(b.label),'it'));
  const top=values.slice(0,10);
  if(other&&values.length>10)
    top.push({label:'Altre voci',value:values.slice(10).reduce((sum,row)=>sum+row.value,0)});
  const actualType=type==='donut'&&values.some(row=>row.value<0)?'horizontal':type;
  return chart(key,title,actualType,unit,top.map(row=>row.label),
    [summarySeries(title,top.map(row=>row.value))],{
      colors:top.map(row=>row.color??null),note,
      denominator:type==='donut'?values.reduce((sum,row)=>sum+row.value,0):null
    });
}
function buildCharts({series,metrics,prior,products,categories,analytics,created,missingCreated}){
  const dates=series.map(period=>period.from);
  const values=key=>series.map(row=>row[key]);
  const temporal=(key,title,type,unit,metric)=>
    chart(key,title,type,unit,dates,[summarySeries(title,values(metric))],{dateLabels:true});
  const metricRows=(rows,key)=>rows.map(row=>({label:row.label,value:row[key]}));
  let sum=0;
  const cumulative=values('profit').map(profit=>{sum+=Math.round(profit*100);return sum/100;});
  return [
    chart('financial','Fatturato, costi e guadagno','bars','EUR',dates,
      financial.map(([label,key])=>summarySeries(label,values(key))),{dateLabels:true}),
    temporal('sales','Andamento vendite','line','EUR','revenue'),
    chart('cumulative','Guadagno cumulativo','area','EUR',dates,
      [summarySeries('Guadagno',cumulative)],{dateLabels:true}),
    ranked('categories','Vendite per categoria','donut','EUR',metricRows(categories,'revenue'),{other:true}),
    ranked('channels','Vendite per piattaforma','donut','EUR',analytics.channels,{other:true}),
    ranked('bestSellers','Prodotti più venduti','horizontal','articoli',metricRows(products,'units')),
    ranked('profitable','Prodotti più redditizi','horizontal','EUR',metricRows(products,'profit'),
      {note:'Guadagno calcolato sui costi registrati.'}),
    ranked('colors','Colori più richiesti','horizontal','articoli',analytics.colorItems,
      {note:'Un articolo multicolore è contato in ciascun colore utilizzato. Le quantità possono sovrapporsi.'}),
    ranked('materials','Materiali più utilizzati','donut','g',analytics.materialGrams,
      {other:true,note:'Grammi registrati per materiale. Le bobine senza materiale storico sono indicate separatamente.'}),
    temporal('consumption','Consumo filamento','bars','g','grams'),
    chart('weekdays','Vendite per giorno della settimana','heatmap','EUR',
      ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'],[summarySeries('Fatturato',analytics.weekdays)]),
    temporal('average','Valore medio ordini','line','EUR','averageOrder'),
    ranked('categoryMargin','Margine per categoria','horizontal','%',metricRows(categories,'margin'),
      {note:'Percentuale sul fatturato attribuito alla categoria, usando i costi registrati.'}),
    chart('newProducts','Nuovi prodotti inseriti','line','prodotti',dates,[summarySeries('Nuovi prodotti',created)],
      {dateLabels:true,note:`Applica solo periodo, categoria e prodotto. ${missingCreated} prodotti con data sconosciuta.`}),
    chart('comparison','Confronto con il periodo precedente','bars','EUR',
      financial.map(([label])=>label),[
        summarySeries('Periodo selezionato',financial.map(([,key])=>metrics[key])),
        summarySeries('Periodo precedente',financial.map(([,key])=>prior[key]))
      ]),
  ];
}

module.exports={filters,matches,matchesLine,lineDimensions,describeItem,filterOptions,collect,buildCharts,unknown};
