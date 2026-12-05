const {isDeepStrictEqual:equal}=require('node:util');

const rounded=value=>Math.round(value*1000)/1000;

function preserve(data,before){
  const previous=new Map(before.colors.map(spool=>[spool.id,spool]));
  for(const spool of data.colors){
    const original=previous.get(spool.id);
    if(original){
      if(original.availableGrams!=null)spool.availableGrams=original.availableGrams;
      else delete spool.availableGrams;
    }else if(spool.availableGrams!=null){
      if(!Number.isFinite(spool.availableGrams)||spool.availableGrams<0||
        !Number.isSafeInteger(Math.round(spool.availableGrams*1000))){
        throw Error('Giacenza iniziale non valida');
      }
      spool.availableGrams=rounded(spool.availableGrams);
    }else delete spool.availableGrams;
  }
}

function consumption(order){
  const used=new Map(),missing=new Map();
  for(const item of order?.items??[]){
    for(const part of item.filamentCosts??[]){
      if(part.estimatedGrams||part.estimatedPrice||part.estimatedSpool)continue;
      if(typeof part.id!=='string'||!Number.isFinite(item.qty)||item.qty<=0)continue;
      if(!Number.isFinite(part.grams)||part.grams<0){
        missing.set(part.id,(missing.get(part.id)??0)+item.qty);
        continue;
      }
      used.set(part.id,(used.get(part.id)??0)+part.grams*item.qty);
    }
  }
  return {used,missing};
}

function debit(data,before){
  const spools=new Map(data.colors.filter(spool=>spool.availableGrams!=null).map(spool=>[spool.id,spool]));
  const previous=new Map(before.orders.map(order=>[order.id,order]));
  for(const order of data.orders){
    const original=previous.get(order.id);
    const debits=new Map(original?.stockDebits??[]);
    if(debits.size)order.stockDebits=[...debits];
    else delete order.stockDebits;
    if(!spools.size||order.cancellation||order.status==='Annullato'||equal(order.items,original?.items))continue;
    const oldUsage=consumption(original);
    const current=consumption(order);
    for(const [id,quantity] of current.missing){
      if(spools.has(id)&&quantity>(oldUsage.missing.get(id)??0)){
        throw Error('Indica i grammi usati per '+spools.get(id).name);
      }
    }
    for(const [id,grams] of oldUsage.used){
      if(spools.has(id)&&grams>(debits.get(id)??0))debits.set(id,rounded(grams));
    }
    for(const [id,grams] of current.used){
      const spool=spools.get(id);
      const baseline=Math.max(debits.get(id)??0,oldUsage.used.get(id)??0);
      const extra=rounded(grams-baseline);
      if(!spool||extra<=0)continue;
      if(extra>spool.availableGrams){
        throw Error('Giacenza insufficiente per '+spool.name+' ('+spool.availableGrams+' g disponibili)');
      }
      spool.availableGrams=rounded(spool.availableGrams-extra);
      debits.set(id,rounded(grams));
    }
    if(debits.size)order.stockDebits=[...debits];
  }
}

function adjust(spool,action,kilos){
  if(action==='finish'){spool.availableGrams=0;return;}
  if(action!=='refill'||!Number.isFinite(kilos)||kilos<=0||!Number.isSafeInteger(Math.round(kilos*1000000))){
    throw Error('Indica una quantità positiva in kg');
  }
  const added=rounded(kilos*1000);
  const total=rounded((spool.availableGrams??0)+added);
  if(added<=0||!Number.isSafeInteger(Math.round(total*1000)))throw Error('Quantità non valida');
  spool.availableGrams=total;
}

module.exports={preserve,debit,adjust};
