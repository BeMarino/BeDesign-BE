(function(root){
const palette=['#087c91','#6b55ad','#c66d28','#3c8b54','#ae4d7b','#4976b1','#947121','#487d79','#88645f','#68768d'];
const numeric=new Intl.NumberFormat('it-IT',{maximumFractionDigits:2});
const currency=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'});
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const finite=value=>Number.isFinite(value);
const color=(chart,index)=>/^#[0-9a-f]{6}$/i.test(chart.colors?.[index]??'')
  ?chart.colors[index]:palette[index%palette.length];
const label=(chart,index)=>chart.dateLabels?chart.labels[index].split('-').reverse().join('/'):chart.labels[index];
const display=(value,unit)=>!finite(value)?'—':unit==='EUR'?currency.format(value)
  :numeric.format(value)+(unit==='%'?'%':unit&&unit!=='articoli'&&unit!=='prodotti'?' '+unit:'');
const mark=(chart,index,series,value)=>escape(label(chart,index)+' · '+series+' · '+display(value,chart.unit));

function scale(values){
 const low=Math.min(0,...values.filter(finite));
 const high=Math.max(0,...values.filter(finite));
 return {low,high:high===low?high+1:high};
}
function horizontal(chart){
 const values=chart.series[0].values;
 const {low,high}=scale(values);
 const position=value=>(value-low)/(high-low)*100;
 return `<div class="stats-horizontal">${values.map((value,i)=>`<div class="stats-bar-row" title="${mark(chart,i,chart.series[0].name,value)}">
  <span>${escape(label(chart,i))}</span><div class="stats-bar-track"><i style="left:${Math.min(position(value),position(0))}%;width:${Math.abs(position(value)-position(0))}%;background:${color(chart,i)}"></i></div><b>${escape(display(value,chart.unit))}</b></div>`).join('')}</div>`;
}
function heatmap(chart){
 const values=chart.series[0].values;
 const max=Math.max(1,...values);
 return `<div class="stats-heat">${values.map((value,i)=>`<div style="background:color-mix(in srgb,var(--accent) ${Math.round(value/max*38)}%,var(--surface))" title="${mark(chart,i,chart.series[0].name,value)}"><b>${escape(label(chart,i))}</b><span>${escape(display(value,chart.unit))}</span></div>`).join('')}</div>`;
}
function donut(chart){
 const values=chart.series[0].values;
 const total=chart.denominator??values.reduce((sum,value)=>sum+value,0);
 if(total<=0)return '<p>Nessun valore positivo nel periodo.</p>';
 let start=0;
 const wedges=values.map((value,i)=>{
  const from=start;start+=100*value/total;
  return color(chart,i)+' '+from+'% '+start+'%';
 });
 return `<div class="stats-donut-layout"><div class="stats-donut" style="background:conic-gradient(${wedges.join(',')})"><b>${escape(display(total,chart.unit))}</b></div>
 <ul class="stats-legend">${values.map((value,index)=>`<li title="${mark(chart,index,chart.series[0].name,value)}"><i style="background:${color(chart,index)}"></i>${escape(label(chart,index))} · ${escape(display(value,chart.unit))} (${numeric.format(value/total*100)}%)</li>`).join('')}</ul></div>`;
}
function plot(chart){
 const width=630,height=225,left=62,right=14,top=12,bottom=29;
 const w=width-left-right,h=height-top-bottom;
 const all=chart.series.flatMap(s=>s.values);
 const {low,high}=scale(all);
 const y=value=>top+(high-value)/(high-low)*h;
 const n=chart.labels.length;
 const step=w/Math.max(1,n);
 const x=i=>left+step*(i+.5);
 const parts=[];
 for(let i=0;i<5;i++){
  const value=low+(high-low)*i/4,pos=y(value);
  parts.push(`<path class="stats-gridline" d="M${left} ${pos}H${width-right}"/><text x="${left-5}" y="${pos+3}" text-anchor="end">${escape(numeric.format(value))}</text>`);
 }
 parts.push(`<path class="stats-zero" d="M${left} ${y(0)}H${width-right}"/>`);
 for(let i=0;i<n;i++)if(i===0||i===n-1||(n<=5||i%Math.ceil(n/5)===0)){
  const value=label(chart,i);
  parts.push(`<text x="${x(i)}" y="${height-7}" text-anchor="middle">${escape(chart.dateLabels?value.slice(0,5):value)}</text>`);
 }
 chart.series.forEach((series,j)=>{
  const fill=palette[j%palette.length];
  if(chart.type==='bars'){
   const bar=Math.max(.15,Math.min(50,step*.8/chart.series.length));
   series.values.forEach((value,i)=>{
    if(!finite(value))return;
    parts.push(`<rect x="${x(i)+bar*(j-chart.series.length/2)}" y="${Math.min(y(0),y(value))}" width="${bar}" height="${Math.max(.5,Math.abs(y(0)-y(value)))}" fill="${fill}"><title>${mark(chart,i,series.name,value)}</title></rect>`);
   });
   return;
  }
  let segment=[];
  function flush(){
   if(!segment.length)return;
   const d=segment.map(([i,value])=>`${x(i)} ${y(value)}`).join(' L');
   if(chart.type==='area'){
    const first=segment[0][0],last=segment.at(-1)[0];
    parts.push(`<path d="M${d} L${x(last)} ${y(0)} L${x(first)} ${y(0)} Z" fill="${fill}" opacity=".18"/>`);
   }
   parts.push(`<path d="M${d}" fill="none" stroke="${fill}" stroke-width="2"/>`);
   if(n<=120)for(const [i,value] of segment)
    parts.push(`<circle cx="${x(i)}" cy="${y(value)}" r="${n<80?3:1.5}" fill="${fill}"><title>${mark(chart,i,series.name,value)}</title></circle>`);
   segment=[];
  }
  series.values.forEach((value,i)=>{if(finite(value))segment.push([i,value]);else flush();});
  flush();
 });
 return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(chart.title)}">${parts.join('')}</svg>
 ${chart.series.length>1?`<ul class="stats-legend">${chart.series.map((s,i)=>`<li><i style="background:${palette[i%palette.length]}"></i>${escape(s.name)}</li>`).join('')}</ul>`:''}`;
}
function renderChart(chart){
 const labels=chart.labels;
 const available=labels.length&&chart.series.some(series=>series.values.some(finite));
 const graphic=!available?'<p>Nessun dato disponibile.</p>':({
  horizontal,heatmap,donut,bars:plot,line:plot,area:plot
 }[chart.type]??plot)(chart);
 const details=available?`<details data-chart="${escape(chart.key)}"><summary>Valori del grafico</summary><div class="stats-table-scroll"></div></details>`:'';
 return `<article class="stats-chart"><h3>${escape(chart.title)}</h3>${graphic}${chart.note?`<p><small>${escape(chart.note)}</small></p>`:''}${details}</article>`;
}
function attach(container,charts){
 const byKey=new Map(charts.map(chart=>[chart.key,chart]));
 for(const details of container.querySelectorAll('details[data-chart]')){
  details.addEventListener('toggle',()=>{
   if(!details.open)return;
   const box=details.querySelector('.stats-table-scroll');
   if(box.hasChildNodes())return;
   const chart=byKey.get(details.dataset.chart);
   box.innerHTML=`<table><thead><tr><th scope="col">Voce</th>${chart.series.map(s=>`<th scope="col">${escape(s.name)}${chart.unit?' ('+escape(chart.unit)+')':''}</th>`).join('')}</tr></thead><tbody>${chart.labels.map((_,i)=>`<tr><th scope="row">${escape(label(chart,i))}</th>${chart.series.map(s=>`<td>${escape(display(s.values[i],chart.unit))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  });
 }
}
root.statsGraphics={render:charts=>`<div class="stats-chart-grid">${charts.map(renderChart).join('')}</div>`,attach};

})(globalThis);
