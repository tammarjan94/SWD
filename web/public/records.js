'use strict';
window.TMDArchive=(()=>{
 const windows=['December · monthly outlook','Previous month · NMME','December · period totals','Archive · model groups','Archive · NMME','Archive · May for Jun–Sep','Archive · Dec for Jun–Aug','Archive · Dec monthly'];
 const periods=['Calendar year',...'January February March April May June July August September October November December'.split(' '),'January–February','Pre-monsoon','Monsoon','Post-monsoon','June–August'];
 const prov=['All four provinces','Sindh','Punjab','KPK','Balochistan'],ref=['GPCC','CHIRPS','GPCP'],names=['Below','Near','Above'];
 const groups=['All months','Winter months','Pre-monsoon months','Monsoon months','Post-monsoon months'];
 const targets=[[-1,-2,-3,-4,-5,1,2,3,4,5,6,7,8,9,10,11,12],[-1,-2,-3,-4,-5,1,2,3,4,5,6,7,8,9,10,11,12],[0,13,14,15,16],[-1,6,7,8,9],[-1,6,7,8,9],[15],[17],[-1,6,7,8]];
 const group=m=>[1,2,12,13].includes(m)?-2:[3,4,5,14].includes(m)?-3:[6,7,8,9,15].includes(m)?-4:-5;
 let cached;
 function data(){
  return cached??=Promise.all([fetch('annual.json').then(r=>r.json()),fetch('cases.tsv').then(r=>r.text())]).then(([areas,cases])=>{
   const rows=cases.trim().split(/\r?\n/),n=Number(rows.shift());
   if(n!==7248||n!==rows.length)throw Error();
   return {areas,rows:rows.map(x=>x.split('\t')).reverse()};
  }).catch(e=>{cached=null;throw e});
 }
 async function open(){
  const {sheet,escape:E}=window.webSheet;
  sheet('Regional data archive','<div id="tmdArchive">Opening historical records…</div>');
  const root=document.querySelector('#tmdArchive');
  let pack;
  try{pack=await data()}catch{root.textContent='Archive unavailable. Reopen when connected.';return}
  const {areas,rows}=pack;
  const f={mode:0,scope:0,unit:0,target:-1,year:0,product:0,miss:false};
  function select(k,title,options){
   return `<label>${title}<select data-field="${k}">${options.map((a,i)=>{const [v,text]=Array.isArray(a)?a:[i,a];return `<option value="${v}" ${+v===f[k]?'selected':''}>${E(text)}</option>`}).join('')}</select></label>`;
  }
  const rowName=a=>E(areas[a[3]].name)+' · '+periods[a[2]]+' '+a[1];
  function draw(limit=10){
   const units=['Sub-regions','Whole province'];
   if(f.scope)units.push(...areas.slice(6*(f.scope-1)+1,6*f.scope).map(a=>a.name));
   const list=rows.filter(a=>{
    const m=+a[2],y=+a[1],area=+a[3];
    if(+a[0]!==f.mode||f.scope&&Math.floor(area/6)!==f.scope-1||f.unit===0&&area%6===0||f.unit!==0&&area%6!==f.unit-1)return false;
    if(f.target>=0&&f.target!==m||f.target<-1&&group(m)!==f.target)return false;
    return f.year===0||f.year===1&&y>=2025||f.year===2&&y>=2021&&y<=2024||f.year===y;
   });
   const hits=ref.map((_,j)=>list.filter(a=>a[4]===a[8+4*j]).length);
   const idx=8+4*f.product,scored=f.miss?list.filter(a=>a[4]!==a[idx]):list;
   const years=[[0,'All years'],[1,'2025–26'],[2,'2021–24'],...[2026,2025,2024,2023,2022,2021,2020,2019].map(y=>[y,y])];
   root.innerHTML=`<div class="wa-grid">${select('mode','Issue window',windows)}${select('scope','Province',prov)}${select('unit','Unit',units)}${select('year','Year',years)}${select('target','Period',targets[f.mode].map(m=>[m,m<0?groups[-m-1]:periods[m]]))}${select('product','Reference',ref)}</div>
   <small>Original 24-area geography · ${f.mode<3?'2019–September 2026':'2021–26'}. The Sindh R5.3 replay is in Seasonal.</small>
   ${list.length?`<div class="wa-summary"><small>${ref[f.product]} · Category accuracy</small><h2>${(100*hits[f.product]/list.length).toFixed(1)}% · ${hits[f.product]}/${list.length}</h2><small>${list.length-hits[f.product]} missed · Always above ${list.filter(a=>+a[idx]===2).length}/${list.length}</small><small>${hits.map((h,i)=>ref[i]+' '+h).join(' · ')}</small></div>`:'<p>No historical cases for this selection.</p>'}
   <div class="row"><h3>${scored.length} cases</h3><button data-op="miss">${f.miss?'Show all':'Misses only'}</button></div>
   ${scored.slice(0,limit).map(a=>`<details><summary>${rowName(a)}<small>${names[a[4]]} → ${names[a[idx]]} · ${a[idx+1]} mm · ${a[4]===a[idx]?'Hit':'Miss'}</small></summary>
   <p>Issued ${E(a[5])} · ${names[a[4]]} normal · ${(+a[6]/10).toFixed(1)}% weight<br>Weighted estimate ${a[7]} mm</p>
   ${ref.map((n,j)=>`<small>${n} · ${names[a[8+4*j]]} · ${a[9+4*j]} mm<br>Near normal ${a[10+4*j]}–${a[11+4*j]} mm</small>`).join('')}</details>`).join('')}
   ${limit<scored.length?'<button data-op="more">Show more</button>':''}
   ${scored.length?'<button data-op="csv">Save selected cases · CSV</button>':''}
   <details><summary>2024 expert panel · Provincial review</summary><p>The Grand Weather Alliance panel of 36 forecasters matched the PMD category for all four provinces in June–September 2024. A single season cannot establish long-term accuracy.</p>
   <small>Mean forecast departure → PMD departure<br>Sindh +103.9% → +110.2% (302.3 mm)<br>Punjab +19.4% → +39.5% (365.2 mm)<br>KPK +8.1% → −6.3% (273.9 mm)<br>Balochistan +140.2% → +94.4% (131.2 mm)</small>
   <p>CHIRPS and GPCC departures respectively were +61.6% and +76.9% in Sindh, +45.2% and +33.9% in Punjab, −1.1% and −18.6% in KPK, and +99.4% and +100.6% in Balochistan.</p>
   <p>Umar Muhammad Tariq had the smallest provincial mean absolute error at 12.59 percentage points. Umair Dero led the gauge comparison at 25 of 45. Ghulam Murtaza matched CHIRPS at 41 of 64 locations. PMD used 1961–2010 normals, while the panel and gridded references used 1991–2020.</p></details>
   <a href="/annual.csv" download="TMD-Outlook-2027.csv">Original calendar · CSV</a>
   <a href="/annual.html" download="TMD-Outlook-2027.html">Original printable outlook · HTML</a>`;
   root.onchange=e=>{
    const k=e.target.dataset.field;if(!k)return;
    f[k]=+e.target.value;if(k==='mode'){f.target=targets[f.mode][0];f.year=0}if(k==='scope'&&f.unit>1)f.unit=0;
    draw();
   };
   root.onclick=e=>{
    const op=e.target.closest('button')?.dataset.op;
    if(op==='more')draw(limit+12);
    if(op==='miss'){f.miss=!f.miss;draw()}
    if(op==='csv'){
     const cell=v=>'"'+String(v).replaceAll('"','""')+'"';
     const header=['Area','Period','Year','Issue','Forecast','Forecast_mm',...ref.flatMap(r=>[r,r+'_mm'])];
     const lines=scored.map(a=>[areas[a[3]].name,periods[a[2]],a[1],a[5],names[a[4]],a[7],...ref.flatMap((_,i)=>[names[a[8+4*i]],a[9+4*i]])]);
     WebHost.download(new Blob([[header,...lines].map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=UTF-8'}),'TMD-'+ref[f.product]+'-backtest.csv');
    }
   };
  }
  draw();
 }
 return {open};
})();
