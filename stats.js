const pricing=require('./pricing');
const charts=require('./stats-charts');
const historicalCosts=require('./public/costs').cost;

const timeZone='Europe/Rome';
const dayMs=86400000;
const romeDate=new Intl.DateTimeFormat('en-CA',{
  timeZone,year:'numeric',month:'2-digit',day:'2-digit'
});
const groups=new Set(['day','week','month','year']);
const statuses=new Set(['active','cancelled','all','delivered']);
const validNumber=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
const cents=value=>Math.round(value*100);
const day=value=>new Date(value*dayMs).toISOString().slice(0,10);

function civilDay(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time=Date.parse(value+'T00:00:00.000Z');
  return Number.isFinite(time)&&day(time/dayMs)===value?time/dayMs:null;
}

function localDay(value){
  if(typeof value==='string'){
    const dateOnly=civilDay(value);
    if(dateOnly!==null) return dateOnly;
    if(!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return null;
  }else if(!(value instanceof Date)) return null;
  const date=new Date(value);
  if(!Number.isFinite(date.getTime())) return null;
  const parts=Object.fromEntries(romeDate.formatToParts(date).map(part=>[part.type,part.value]));
  return civilDay([parts.year.padStart(4,'0'),parts.month,parts.day].join('-'));
}

function bucketStart(date,groupBy){
  const [year,month]=day(date).split('-');
  switch(groupBy){
    case 'week': return date-(new Date(date*dayMs).getUTCDay()+6)%7;
    case 'month': return civilDay(year+'-'+month+'-01');
    case 'year': return civilDay(year+'-01-01');
    default: return date;
  }
}

function nextBucket(date,groupBy){
  if(groupBy==='day') return date+1;
  if(groupBy==='week') return date+7;
  const next=new Date(date*dayMs);
  if(groupBy==='month') next.setUTCMonth(next.getUTCMonth()+1);
  else next.setUTCFullYear(next.getUTCFullYear()+1);
  return next.getTime()/dayMs;
}

function range(query,now){
  const today=localDay(now);
  const preset=query.preset??(query.from!=null||query.to!=null?'custom':'month');
  let from=today,end=today+1;
  switch(preset){
    case 'today': break;
    case 'yesterday': from--;end--;break;
    case 'last7': case 'last15': case 'last30': case 'last90':
      from=end-Number(preset.slice(4));break;
    case 'week': case 'month': case 'year':
      from=bucketStart(today,preset);break;
    case 'custom': {
      from=civilDay(query.from);
      const to=civilDay(query.to);
      if(from===null||to===null||to<from) throw Error('Intervallo date non valido');
      end=to+1;
      break;
    }
    default: throw Error('Periodo non valido');
  }
  return {from,end};
}

function total(order){
  if(pricing.valid(order.salePrice))return cents(order.salePrice);
  try{return cents(pricing.normalize({...order}).salePrice);}
  catch{return null;}
}

function split(amount,items){
  if(amount===null) return items.map(()=>null);
  if(amount===0) return items.map(()=>0);
  const weights=items.map(item=>pricing.valid(item.price)&&validNumber(item.qty)&&pricing.valid(item.price*item.qty)
    ?BigInt(cents(item.price*item.qty)):null);
  if(weights.some(weight=>weight===null)) return items.map(()=>null);
  const sum=weights.reduce((value,weight)=>value+weight,0n);
  if(sum===0n) return items.map(()=>null);
  const shares=weights.map((weight,index)=>{
    const numerator=BigInt(amount)*weight;
    return {index,cents:Number(numerator/sum),remainder:numerator%sum};
  });
  const missing=amount-shares.reduce((value,share)=>value+share.cents,0);
  const priority=[...shares].sort((a,b)=>a.remainder===b.remainder?a.index-b.index:a.remainder>b.remainder?-1:1);
  for(let i=0;i<missing;i++)priority[i].cents++;
  return shares.map(share=>share.cents);
}

function lineMetrics(item){
  const qty=validNumber(item.qty)?item.qty:0;
  const parts=Array.isArray(item.filamentCosts)?item.filamentCosts:[];
  const estimated=parts.some(part=>part.estimatedGrams||part.estimatedPrice);
  const storedCost=estimated?null:validNumber(item.unitCost)?item.unitCost:historicalCosts(parts);
  let grams=0;
  for(const part of parts)if(!part.estimatedGrams&&validNumber(part.grams))grams+=part.grams*qty;
  return {qty,grams,cost:storedCost===null?null:cents(storedCost*qty),
    missingGrams:!parts.length||parts.some(part=>part.estimatedGrams||!validNumber(part.grams))};
}

function counters(){
  return {orders:0,units:0,revenue:0,paid:0,cost:0,grams:0,
    missingRevenueOrders:0,missingPaidOrders:0,missingCostLines:0,missingGramLines:0,
    unallocatedRevenue:0,unallocatedOrders:0};
}

function accumulateLine(target,line){
  target.units+=line.qty;
  target.grams+=line.grams;
  if(line.cost===null)target.missingCostLines++;
  else target.cost+=line.cost;
  if(line.missingGrams)target.missingGramLines++;
}

function accumulateOrder(target,financial){
  target.orders++;
  if(financial.revenue===null)target.missingRevenueOrders++;
  else target.revenue+=financial.revenue;
  if(financial.paid===null)target.missingPaidOrders++;
  else target.paid+=financial.paid;
  if(financial.unallocated){target.unallocatedOrders++;target.unallocatedRevenue+=financial.unallocatedRevenue;}
  financial.lines.forEach(line=>accumulateLine(target,line));
}

function present(value){
  const profit=value.revenue-value.cost;
  return {...value,revenue:value.revenue/100,paid:value.paid/100,cost:value.cost/100,
    unallocatedRevenue:value.unallocatedRevenue/100,profit:profit/100,
    margin:value.revenue?profit/value.revenue*100:null,
    averageOrder:value.orders>value.missingRevenueOrders
      ?value.revenue/(value.orders-value.missingRevenueOrders)/100:null};
}

function addRanking(map,key,label,line,revenue){
  if(!map.has(key))map.set(key,{id:key,label,...counters(),missingRevenueLines:0});
  const group=map.get(key);
  accumulateLine(group,line);
  if(revenue===null)group.missingRevenueLines++;
  else group.revenue+=revenue;
}

function compare(current,previous){
  const keys=['revenue','paid','cost','profit','orders','units','grams'];
  return Object.fromEntries(keys.map(key=>{
    const delta=current[key]-previous[key];
    return [key,{delta,percent:previous[key]>0?delta/previous[key]*100:null}];
  }));
}

function describe(period){
  return {from:day(period.from),to:day(period.end-1),endExclusive:day(period.end)};
}

function report(data,query={},now=new Date()){
  const groupBy=query.groupBy??'day',status=query.status??'active';
  if(!groups.has(groupBy)||!statuses.has(status))throw Error('Raggruppamento o stato non valido');
  const selected=charts.filters(query);
  const useLineFilters=charts.lineDimensions.some(key=>selected[key].size);
  const options=charts.filterOptions(data),analytics=charts.collect(data);
  const variants=new Map((data.variants??[]).map(variant=>[variant.id,variant]));
  const current=range(query,now);
  const previous={from:current.from-(current.end-current.from),end:current.from};
  const bins=new Map();
  for(let first=bucketStart(current.from,groupBy);first<current.end;first=nextBucket(first,groupBy)){
    if(bins.size===4000)throw Error('Intervallo troppo ampio per questo raggruppamento');
    const period={from:Math.max(first,current.from),end:Math.min(nextBucket(first,groupBy),current.end)};
    bins.set(first,{period,metrics:counters(),created:0});
  }
  const metrics=counters(),prior=counters(),products=new Map(),categories=new Map();
  const labels=new Map((data.products??[]).map(product=>[product.id,product.name]));
  const categoryLabels=new Map((data.categories??[]).map(category=>[category.id,category.name]));
  let missingOrderDates=0,missingCreated=0;
  for(const product of data.products??[]){
    if(!charts.matches(product.categoryId??charts.unknown,selected.category)||
       !charts.matches(product.id,selected.product))continue;
    const created=localDay(product.createdAt);
    if(created===null){missingCreated++;continue;}
    if(created>=current.from&&created<current.end)bins.get(bucketStart(created,groupBy)).created++;
  }
  for(const order of data.orders){
    const cancelled=order.status==='Annullato'||!!order.cancellation;
    const orderStatus=cancelled?'Annullato':order.status??charts.unknown;
    const source=order.source??charts.unknown;
    const items=order.items??[];
    const rows=items.map(item=>charts.describeItem(item,variants.get(item.variantId)));
    options.addOrder(source,orderStatus);
    rows.forEach((row,index)=>options.addLine(row,items[index]));
    if((status==='cancelled'&&!cancelled)||(status==='active'&&cancelled)||
      (status==='delivered'&&(cancelled||orderStatus!=='Consegnato'))||
      !charts.matches(source,selected.source)||!charts.matches(orderStatus,selected.orderStatus))continue;
    const indices=rows.map((row,index)=>charts.matchesLine(row,selected)?index:-1).filter(index=>index!==-1);
    if(useLineFilters&&!indices.length)continue;
    const date=localDay(order.date);
    if(date===null){missingOrderDates++;continue;}
    if(date<previous.from||date>=current.end)continue;
    const gross=total(order),paid=pricing.valid(order.paid)?cents(order.paid):null;
    const allocated=split(gross,items);
    const partial=useLineFilters&&indices.length<items.length;
    const shares=indices.map(index=>allocated[index]);
    const revenue=partial?(shares.some(value=>value===null)?null:shares.reduce((a,b)=>a+b,0)):gross;
    const splitPaid=partial?split(paid,items):null;
    const attributedPaid=partial?indices.map(index=>splitPaid[index]):null;
    const financial={
      revenue,
      paid:partial?(attributedPaid.some(value=>value===null)?null:attributedPaid.reduce((a,b)=>a+b,0)):paid,
      lines:indices.map(index=>lineMetrics(items[index])),
      unallocated:useLineFilters?gross!==null&&gross>0&&shares.some(value=>value===null)
        :gross!==null&&gross>0&&(!items.length||allocated.some(value=>value===null)),
      unallocatedRevenue:partial?0:gross??0,
    };
    if(date<current.from){accumulateOrder(prior,financial);continue;}
    accumulateOrder(metrics,financial);
    accumulateOrder(bins.get(bucketStart(date,groupBy)).metrics,financial);
    analytics.order(source,(new Date(date*dayMs).getUTCDay()+6)%7,revenue);
    indices.forEach((index,position)=>{
      const item=items[index],row=rows[index],line=financial.lines[position],share=allocated[index];
      const label=labels.get(row.product)??item.name??'Prodotto sconosciuto';
      addRanking(products,row.product===charts.unknown?'name:'+label:row.product,label,line,share);
      addRanking(categories,row.category,categoryLabels.get(row.category)??'Categoria sconosciuta',line,share);
      analytics.line(row,line.qty);
    });
  }
  const presented=present(metrics),presentedPrior=present(prior);
  const ranking=groups=>[...groups.values()].sort((a,b)=>b.units-a.units||String(a.label).localeCompare(String(b.label),'it')).map(present);
  const series=[...bins.values()].map(({period,metrics})=>({...describe(period),...present(metrics)}));
  const rankedProducts=ranking(products),rankedCategories=ranking(categories);
  return {timeZone,dateBasis:'orderDate',groupBy,status,period:describe(current),
    previousPeriod:describe(previous),metrics:presented,previousMetrics:presentedPrior,
    comparison:compare(presented,presentedPrior),missingOrderDates,series,
    products:rankedProducts,categories:rankedCategories,filterOptions:options.result(),
    charts:charts.buildCharts({series,metrics:presented,prior:presentedPrior,products:rankedProducts,
      categories:rankedCategories,analytics:analytics.results(),created:[...bins.values()].map(bin=>bin.created),missingCreated})};

}

module.exports={report};
