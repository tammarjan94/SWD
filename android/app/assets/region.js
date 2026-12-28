'use strict';
// The original Seasonal tab owns the whole view, including the optional station tools.
const RegionalSeason=(()=>{
 const M=['Year',...'January February March April May June July August September October November December'.split(' '),'Winter','Pre-monsoon','Monsoon','Post-monsoon'];
 const spans={0:[1,12],13:[1,2],14:[3,5],15:[6,9],16:[10,11]};
 const subs={0:[1,2,24,4,5,25],6:[7,8,9,10,11],12:[13,14,15,16,17],18:[19,20,21,22,23]};
 const provinces=[0,6,12,18],names={0:'Sindh',1:'Southeastern Sindh',2:'Eastern Sindh',24:'Lower Sindh',25:'Coastal Sindh',4:'Upper Sindh',5:'Western Sindh',6:'Punjab',7:'Northern Punjab',8:'Northeastern Punjab',9:'Central & Eastern Punjab',10:'Southern Punjab',12:'Khyber Pakhtunkhwa',13:'Northern KPK',14:'Eastern KPK',18:'Balochistan',19:'Northern Balochistan',20:'Eastern Balochistan',22:'Western Balochistan',23:'Makran & Southern Coast'};
 const labels=['Below normal','Near normal','Above normal'];
 const srcNames={era:'ERA5',chirps:'CHIRPS',gpcc:'GPCC',chirp:'CHIRP satellite',climat:'Rain gauges'};
 const srcName=k=>srcNames[k]||'Gauge '+k.slice(6),I=(...a)=>Art.icon(...a);
 const num=x=>!Number.isFinite(x)?'—':x.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});
 const signed=x=>!Number.isFinite(x)?'—':(x>=.05?'+':x<=-.05?'−':'')+num(Math.abs(x));
 const mm=x=>num(x)+(Number.isFinite(x)?' mm':'');
 const short=i=>M[i].slice(0,3), range=p=>spans[p]?spans[p].map(short).join('–'):M[p];
 const sum=a=>a.reduce((x,y)=>x+y,0),avg=a=>sum(a)/a.length;
 const isMonth=p=>p>0&&p<13,group=p=>!isMonth(p)?p:p<3?13:p<6?14:p<10?15:p<12?16:0;
 const mk=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const monthList=p=>{const [a,b]=spans[group(p)];return mk(b-a+1,i=>i+a)};
 const label=(v,lo,hi)=>labels[Monsoon53.category(v,lo,hi)]||'Unavailable';
 const sw=(a,k,t)=>`<button data-r="${a}" aria-pressed="${k}">${t}</button>`;
 const detail=(title,body)=>`<details class="rg-fold"><summary>${title}${I('down',17)}</summary>${body}</details>`;
 function percent(p){
  const a=p.map(x=>Math.floor(100*x));
  const order=[0,1,2].sort((i,j)=>100*p[j]-a[j]-(100*p[i]-a[i]));
  for(let i=0,n=100-sum(a);i<n;i++)a[order[i]]++;
  return a;
 }
 // Equal-area cell weights use the same indices and validation rules as AnnualGrid.
 function key(m){return m===1?'202612':'2027'+String(m-1).padStart(2,'0')}
 function grid(buffer,m,areas){
  const n=360*181,b=buffer.byteLength-4*n*12,V=new DataView(buffer),F=i=>V.getFloat32(i);
  if(b<2300||b>16000||V.getInt32(0)!==0x43444601)throw Error('Grid type');
  const h=new TextDecoder('latin1').decode(new Uint8Array(buffer,0,b-4*554));
  if(!h.includes('NMME prate '+key(m)+' ensemble mean anomaly')||!h.includes('mm/s'))throw Error('Source');
  const lat=b-4*194,ref=12*(2027-1960)+m-2;
  for(let j=0;j<360;j++)if(F(lat-1440+j*4)!==j)throw Error('Longitude');
  for(let j=0;j<=180;j++)if(F(lat+j*4)!==90-j)throw Error('Latitude');
  if(F(b-4)!==ref)throw Error('Issue');
  for(let j=0;j<9;j++)if(F(b-4*(13-j))!==ref+j)throw Error('Lead');
  const days=new Date(Date.UTC(2027,m,0)).getUTCDate();
  const values=areas.map(r=>{
   const mass=sum(r.weights.map(x=>x[1]));
   if(Math.abs(mass-1)>1e-6)throw Error('Coverage');
   return sum(r.weights.map(([i,w])=>{
    const v=F(b+4*(n+i))*days*86400;
    if(!(Math.abs(v)<2500))throw Error('Missing');
    return v*w;
   }))/mass;
  });
  if(!values.some(v=>Math.abs(v)>.001))throw Error('Empty');
  return values;
 }
 function revise(areas,id,m,v){
  const z=areas[id],parent=z.parent??id,r=z.periods[m],b=areas[parent].periods[m];
  const scale=(n,r)=>Math.max(-2.5,Math.min(2.5,n/Math.max(5,r.sd)));
  const a=scale(v[id],r),c=scale(v[parent],b),x=.8*a+.2*c;
  const tilt=[.6*Math.max(-x,0)-.32*Math.max(x,0),.1-.32*Math.abs(x)-.1*Math.abs(a-c),.55*Math.max(x,0)-.38*Math.max(-x,0)];
  const h=r.base.map((p,j)=>{const u=p*Math.exp(tilt[j]);return u/(1-p+u)});
  const p=h.map(q=>q/sum(h)),k=[1,0,2].sort((i,j)=>p[j]-p[i])[0];
  return {...r,p,k,mm:sum(p.map((q,j)=>q*r.amount[j])),raw:v[id],known:[m],models:[],counts:[],revised:true,
   brief:`The previous month’s NMME run projects a ${signed(v[id])} mm rainfall departure here and ${signed(v[parent])} mm across the province. The regional signal carries 80% of the weight after standardisation.`,
   context:'This update covers precipitation only. Switch to the original outlook for climate indicators.',
   evidence:'The update starts with local 1981–2010 category frequencies. Seasonal totals retain their original issue.'};
 }
 // Render the underlying WFP district unions. The highlight identifies geography, never rainfall.
 function map(areas,id){
  const province=areas[id].parent??id,all=areas[province].map.flat(),xx=all.map(a=>a[0]),yy=all.map(a=>a[1]);
  const x=Math.min(...xx),y=Math.max(...yy),ratio=Math.cos(y*Math.PI/180);
  const w=(Math.max(...xx)-x)*ratio,h=y-Math.min(...yy),s=Math.min(128/w,139/h);
  const pt=([u,v])=>[(72+((u-x)*ratio-w/2)*s).toFixed(1),(76+(y-v-h/2)*s).toFixed(1)].join(',');
  const list=subs[province].filter(n=>n!==id).concat(province===id?[]:[id]);
  const part=n=>{
   const active=n===id||province===id;
   const d=areas[n].map.map(poly=>'M'+poly.map(pt).join('L')+'Z').join('');
   return `<path d="${d}" stroke-linejoin="round" fill="${active?'url(#rgink)':'#4495a1'}" fill-opacity="${active?1:.6}" stroke="${active?'#c6fff2':'#9ddee0'}" stroke-width="${active?1.15:.65}"/>`;
  };
  return `<svg viewBox="0 0 144 152" aria-hidden="true"><defs><linearGradient id="rgink" x2="0.7" y2="1"><stop stop-color="#aeffdd"/><stop offset="1" stop-color="#41dfc2"/></linearGradient></defs>${list.map(part).join('')}</svg>`;
 }
 const curves=`<svg class="rg-contours" viewBox="0 0 400 230" preserveAspectRatio="none" aria-hidden="true">${mk(16,j=>`<path d="M${150+13*j} -20 C${235+12*j} 58, ${50+8*j} 130, ${255+9*j} 160 S475 210 465 ${40+j*10}"/>`).join('')}</svg>`;
 let data;
 async function archive(){
  if(!data)data=Promise.all(['annual','zones','frozen','verification'].map(async k=>{
   const r=await fetch(k+'.json');if(!r.ok)throw Error(k);return r.json();
  })).catch(e=>{data=null;throw e});
  return data;
 }
 function open(root,place,ctx,localOpen){
  const {get,save,escape:E,sheet,dismiss,renderHeader}=ctx;
  let id=get('seasonRegion'),year=2027,period=15,source='era',shared=false,closed=false,tools,controller;
  const valid=provinces.concat(...Object.values(subs));
  if(!valid.includes(id))id=1;
  let areas,temps,book,obs,revision=get('rainfallRevision'),live=false;
  const canReview=()=>subs[0].includes(id),past=()=>year<2027;
  const name=k=>names[k]||areas?.[k]?.name||'Southeastern Sindh';
  const zone=()=>name(id),move=()=>window.scrollTo(0,0);
  const sheetRoot=()=>document.getElementById('sheetbody');
  function modal(title,html,onTap){
   sheet(title,`<div class="rg-panel">${html}</div>`);
   sheetRoot().firstChild.onclick=e=>{const b=e.target.closest('[data-r]');if(b)onTap(b.dataset.r)};
  }
  function choose(prov=areas?.[id]?.parent??id){
   if(!areas)return;
   modal('Forecast region',`<div class="rg-prov">${provinces.map(p=>sw('prov'+p,p===prov,p===12?'KPK':name(p))).join('')}</div>
     <div class="rg-list">${[prov,...subs[prov]].map(k=>sw('area'+k,k===id,(k===prov?'All of ':'')+E(name(k))+(k===id?I('tick',18):''))).join('')}</div>
     <small>Regional forecasts use district groups. Your saved weather location stays the same.</small>`,v=>{
    if(v.startsWith('prov')){dismiss();choose(Number(v.slice(4)));return}
    id=+v.slice(4);save('seasonRegion',id);
    if(!canReview()&&past()){year=2027;period=15;live=false}
    if(canReview()&&!book[past()?year:2026].regions[id].sources[source])source='era';
    dismiss();draw();move();
   });
  }
  function years(){
   modal('Forecast year',sw('2027',!past(),'2027 · Regional outlook')+
    (canReview()?`<p>1 May monsoon forecasts · R5.3</p><div class="rg-years">${mk(15,i=>sw(2026-i,year===2026-i,2026-i)).join('')}</div>
      <p>These simulations reconstruct a 1 May forecast for each year. They use historical archives and were not issued live.</p>`:'<p>For 2012–2026 monsoon replays, select one of the six Sindh regions.</p>'+sw('areas',false,'Choose a region')),
    v=>{dismiss();if(v==='areas')return choose(0);year=+v;period=15;live=false;draw();move()});
  }
  function pickPeriod(monthly){
   const a=past()?[6,7,8,9]:mk(12,i=>i+1);
   const html=monthly?`<div class="rg-years">${a.map(m=>sw(m,period===m,M[m])).join('')}</div>`:
    `<div class="rg-list">${[13,14,15,16].map(p=>sw(p,p===period,(p===13?'Winter · WD':M[p])+'<small>'+range(p)+'</small>')).join('')}</div><p>Winter covers January and February. December is listed separately in Months.</p>`;
   modal((monthly?'Months':'Seasons')+' · '+year,html,v=>{dismiss();change(+v)});
  }
  function change(p){period=p;live=false;draw();move()}
  function forecast(k=source,one=shared){return Monsoon53.forecast(book,year,id,k,one)}
  function getActual(k=source){return obs[[year,id,k].join('/')]}
  function revised(m){return revision&&revision.m===m&&revision.key===key(m)&&revision.values?.length===areas.length&&revision.values.every(Number.isFinite)}
  function calendar(m){return live&&revised(m)?revise(areas,id,m,revision.values):areas[id].periods[m]}
  function reading(m){
   if(!past()){
    const f=calendar(m),t=f.known;
    const temp=t.length&&!f.revised?avg(t.map(k=>temps[id][k-1])):null;
    return {...f,temp,target:f.normal,cls:labels[f.k],side:'Normal'};
   }
   const f=forecast(),j=m===15?0:m-5,mm=f.values[j],target=getActual()[j],lo=f.lo[j],hi=f.hi[j];
   return {mm,target,lo,hi,phase:f.phase,rule:f.rule,timing:f.timing,cls:label(mm,lo,hi),observed:label(target,lo,hi),side:source==='era'?'ERA5':'Actual'};
  }
  function stamp(f){
   return past()?`1 May ${year} replay · R5.3 · ${srcName(source)}`:f.revised?`${short(period===1?12:period-1)} ${period===1?2026:2027} update · NMME`:'December 2026 outlook';
  }
  function intro(f){
   const h=past();
   const seasons=sw('0',period===0,'Full year')+sw('seasons',period>=13,'Seasons '+I('down',15))+sw('months',isMonth(period),'Months '+I('down',15));
   const replay=[15,6,7,8,9].map(p=>sw(p,period===p,p===15?'Monsoon':short(p))).join('');
   return `<div class="rg-title"><h1>${h?'Monsoon review':'Seasonal forecast'}</h1>
    <button data-r="year" aria-label="Forecast year ${year}">${year} ${I('down',16)}</button></div>
    <div class="rg-tabs ${h?'rg-past':''}">${h?replay:seasons}</div>
    ${h?`<div class="rg-controls"><button data-r="src">${srcName(source)} ${I('down',14)}</button><button data-r="basis">${shared?'Shared forecast':'Source-specific'} ${I('down',14)}</button></div>`:''}
    ${!h&&isMonth(period)&&revised(period)?`<div class="rg-tabs">${sw('original',!live,'Original')+sw('revision',live,'Monthly update')}</div>`:''}`;
  }
  function hero(f){
   const h=past(),ok=Number.isFinite(f.target),d=ok?f.mm-f.target:null,dir=h?'Forecast error':'Departure';
   const title=period===0?'Full year':M[period],tag=isMonth(period)?M[group(period)]:(period===13?'Western disturbances':range(period));
   return `<div class="rg-hero">${curves}
    <div class="rg-stage"><div class="rg-lead"><div class="rg-cap">${isMonth(period)&&period===12?'Winter':tag} ${year}</div>
     <h2>${title}</h2><div class="rg-total">${num(f.mm)} <span>mm</span></div>
     <div class="rg-kind">${h?'Forecast rainfall':'Expected rainfall'}</div></div>
     <button class="rg-map" data-r="area" aria-label="Choose another region">${map(areas,id)}</button></div>
    <div class="rg-stats"><div><span>${h?f.side+' rainfall':'Normal rainfall'}</span><b>${mm(f.target)}</b></div>
       <div><span>${dir}</span><b>${ok?signed(d)+' mm':'—'}</b></div>
       ${f.temp!=null?`<div><span>Temp. anomaly</span><b>${signed(f.temp)} °C</b></div>`:''}</div>
    </div>`;
  }
  function guidance(f){
   if(past()){
    const ok=Number.isFinite(f.target);
    return `<div class="rg-card"><div class="rg-row"><h2>Rainfall category</h2><b class="rg-badge ${ok&&f.cls!==f.observed?'rg-miss':''}">${ok?f.cls===f.observed?'Match':'Miss':'Incomplete'}</b></div>
      <div class="rg-pair"><div><small>Forecast</small><b>${f.cls}</b></div><div><small>Verified</small><b>${f.observed}</b></div></div>
      <small>Near normal · ${num(f.lo)}–${mm(f.hi)} for ${srcName(source)}.</small></div>`;
   }
   const v=percent(f.p);
   const note=f.gap<.0005?'Top categories tied at display precision.':f.gap<.05?'The two leading categories are close.':'';
   return `<div class="rg-card"><div class="rg-row"><h2>Leading category</h2><b class="rg-badge rg-cat${f.k}">${f.cls}</b></div>
     <div class="rg-mix" aria-hidden="true">${v.map((x,i)=>x?`<div class="rg-c${i}" style="flex:${x}"></div>`:'').join('')}</div>
     <div class="rg-legend">${v.map((n,i)=>`<div><small><i class="rg-c${i}"></i>${labels[i].split(' ')[0]}</small><b>${n}%</b></div>`).join('')}</div>
     ${note?`<small>${note}</small>`:''}
     <small>${num(f.mm)} mm is the weighted mean. Near normal spans ${num(f.lo)}–${mm(f.hi)}.</small>
    </div>`;
  }
  function breakdown(){
   const ms=monthList(period),h=past(),rows=ms.map(m=>[m,reading(m)]);
   const scale=Math.max(1,...rows.flatMap(([,f])=>[f.mm,f.target??0]));
   const dg=group(period);
   return `<div class="rg-card"><div class="rg-row"><h2>Monthly rainfall</h2><span>mm</span></div>
    <div class="rg-barhead"><span>Month</span><span></span><span><i class="rg-dot"></i>Forecast</span><span><i></i>${h?'Actual':'Normal'}</span></div>
    ${rows.map(([m,f])=>`<button data-r="${m}" class="rg-bars" aria-pressed="${period===m}">
     <span>${short(m)}</span><span class="rg-barslot"><i style="width:${100*f.mm/scale}%"></i><i style="width:${Number.isFinite(f.target)?100*f.target/scale:0}%"></i></span>
     <b>${num(f.mm)}</b><span>${num(f.target)}</span></button>`).join('')}
    ${isMonth(period)?`<button class="rg-link" data-r="${dg}">View ${dg?M[dg].toLowerCase():'full year'} total ${I('right',15)}</button>`:''}
    <small>${h?'Tap a month for its category and error.':`Tap a month for details. Monthly amounts and ${dg?'seasonal':'annual'} totals are estimated separately.`}</small></div>`;
  }
  function explain(f){
   if(past()){
    const order=['era','chirps','gpcc','chirp','climat'];
    const sources=Object.keys(book[year].regions[id].sources).sort((a,b)=>order.indexOf(a.replace(/\d/g,''))-order.indexOf(b.replace(/\d/g,'')));
    const j=period===15?0:period-5;
    const items=sources.map(k=>{
     const q=forecast(k),actual=getActual(k)[j],diff=q.values[j]-actual;
     return `<button class="rg-table" data-r="src-${k}" aria-pressed="${source===k}"><span>${srcName(k)}</span><b>${num(q.values[j])}</b><span>${num(actual)}</span><span>${Number.isFinite(actual)?signed(diff):'—'}</span></button>`;
    });
    return `<div class="rg-card"><h2>Verification by source</h2>
     <div class="rg-table"><span>Rainfall · mm</span><span>Forecast</span><span>Actual</span><span>Error</span></div>${items.join('')}
     <small>${shared?'One forecast is scored against each reference.':'Each reference has its own calibration. Select Shared forecast to compare the same amount across sources.'} Errors are forecast minus actual. A dash marks missing data.</small>
     <small>ERA5 is a reanalysis. CHIRP is satellite-based. CHIRPS blends satellite and station data. GPCC uses gauges. Listed CLIMAT stations are individual checks, not area averages.</small></div>
     <div class="rg-card"><h2>Forecast basis</h2>
     <p>The ${year} issue used the ${E(f.phase)} branch. ${f.rule==='Parent'?'The original seasonal estimate was retained.':'A '+(f.rule==='Half'?'partial':'full')+' correction adjusted the amount within its original category.'} ${f.timing==='Timing'?'The original monthly rainfall shares were retained.':f.timing==='PeakMix'?'The peak-month blend set the monthly shares.':'Monthly shares were adjusted using earlier timing errors.'}</p>
     <small>The R5.3 rainfall model uses pre-monsoon ocean, rainfall and land signals. Where corrections were fitted, only earlier summers were eligible. The boundaries shown on the map are illustrative. The replay uses the original regional sample points.</small></div>`;
   }
   const models=f.models.map(([a,b])=>`<div class="rg-model"><span>${E(a.replace(/_/g,' '))}</span><b>${signed(b)} mm</b></div>`).join('');
   const known=f.known.length,count=f.revised?0:f.counts[f.k];
   const sentence=f.revised?f.brief:(known?`${f.models.filter(x=>x[1]>0).length} of ${f.models.length} models favour wetter conditions in ${f.data.replace(' model coverage','')}. The combined model projects ${mm(Math.abs(f.raw))} ${f.raw>=0?'more':'less'} rain than its average.${f.known.length<monthListOrOne(period).length?period===15?' September uses historical patterns.':' September through December use historical patterns.':''}`:
     'The December model run does not extend to this period. This estimate uses historical patterns only.')+` ${count} of 10 years with similar Pacific conditions were ${f.cls.toLowerCase()}.`;
   return `<div class="rg-card"><h2>Forecast assessment</h2>
    <p>${E(sentence)}</p>${f.temp!=null?`<p>The ${f.data.replace(' model coverage','')} temperature outlook is ${num(Math.abs(f.temp))} °C ${f.temp<0?'below':'above'} the model average.</p>`:''}<h3>What to watch</h3><p>${E(f.watch)}</p>
    ${detail('Climate drivers',`<p class="rg-text">${E(f.context)}</p><p class="rg-text">${E(f.evidence)}</p>`)}
    ${detail('How the forecast was calculated',`<p>${E(f.brief)}</p>${models?'<h3>Model rainfall departures</h3>'+models:''}
      <p>Normal rainfall is the 1981–2010 GPCC average. The two thresholds split historical rainfall into three categories. The outlook names the category with the highest weight. Expected rainfall is a weighted average across all three categories, so it can fall in a different range.</p>
      <small>Weights describe the outlook. They do not measure forecast accuracy. ${E(f.qualifier||'')}</small>`)}</div>`;
  }
  const monthListOrOne=p=>isMonth(p)?[p]:monthList(p);
  function coverage(f){
   if(past())return `<div class="rg-issue">${I('hours',15)}<span>${stamp(f)}</span></div>`;
   const t=f.known,part=t.length&&t.length<monthListOrOne(period).length;
   const tag=f.revised?'Rainfall only':!t.length?'History only':part?(period===15?'Jun–Aug model, Sep history':'Jan–Aug model, Sep–Dec history'):'Model + history';
   return `<div class="rg-issue">${I('hours',15)}<span>${f.revised?stamp(f):'Dec 2026 outlook'} · ${tag}</span></div>`;
  }
  function review(){
   if(!canReview())return '';
   return `<div class="rg-card"><div class="rg-row"><h2>Monsoon record</h2><span>R5.3</span></div>
    <p>${past()?'Compare the 1 May forecast with measured and gridded rainfall.':'The 1 May 2027 forecast requires April 2027 inputs. The December outlook uses a different method.'}</p>
    <button class="rg-main" data-r="year">${past()?'Change forecast year':'Review 2012–2026 forecasts'} ${I('right',16)}</button>
    ${past()?'<button class="rg-link" data-r="current">Return to 2027 outlook '+I('arrow',16)+'</button>':''}
    <details class="rg-fold" id="rgSkill"><summary>Historical accuracy ${I('down',17)}</summary><div></div></details>
    </div>`;
  }
  function skill(){
   const results={};
   for(const [key,truth] of Object.entries(obs)){
    const [y,r,s]=key.split('/'),c=s.startsWith('climat')?'climat':s;
    const a=results[c]??=[0,0,0,0,0,0];
    const q=Monsoon53.forecast(book,y,r,s,past()&&shared);
    for(let j=0;j<5;j++){
     if(!Number.isFinite(truth[j]))continue;
     const cat=x=>Monsoon53.category(x,q.lo[j],q.hi[j]),i=j===0?0:3;
     a[i]+=Number(cat(q.values[j])===cat(truth[j]));a[i+1]++;a[i+2]+=Math.abs(q.values[j]-truth[j]);
    }
   }
   const score=(v,n)=>`<span>${(100*v[n]/v[n+1]).toFixed(2)}%<small>${v[n]}/${v[n+1]} · ${num(v[n+2]/v[n+1])}</small></span>`;
   return `<p>${past()&&shared?'Shared':'Source-specific'} forecasts · All six Sindh regions, 2012–2026. Each cell shows the category hit rate, the number correct and the mean absolute error in mm.</p>
    <div class="rg-skill"><b>Reference</b><b>Season</b><b>Month</b></div>${Object.keys(srcNames).map(k=>`<div class="rg-skill"><span>${srcName(k)}</span>${score(results[k],0)}${score(results[k],3)}</div>`).join('')}
    <p>These are development backtests, not independent future results. A correct category can still have a large rainfall error. Missing reports are excluded.</p>`;
  }
  function draw(){
   if(closed||!areas)return;
   tools?.close();tools=null;
   const f=reading(period);
   root.innerHTML=`<div class="rg-view">${intro(f)}${hero(f)}${coverage(f)}${guidance(f)}${breakdown()}${explain(f)}${review()}
    <div class="rg-actions"><button data-r="copy">Copy brief</button><button data-r="png">Save PNG</button><button data-r="pdf">Save PDF</button></div>
    <div class="rg-card rg-more"><details id="rgLocal" class="rg-fold"><summary>Local forecast tools ${I('down',17)}</summary><small>Separate station guidance · Charts, systems, 30-day outlook and more</small></details></div>
    <div class="rg-foot">TMD 2.9.6 · Regional rainfall<br>District outlines adapted from WFP Pakistan via HDX<br>CC BY 3.0 IGO · Follow PMD for official warnings.</div></div>`;
   const local=root.querySelector('#rgLocal'),skillBlock=root.querySelector('#rgSkill');
   local.ontoggle=()=>{
    if(local.open&&!tools&&!closed&&local.isConnected){
     const panel=document.createElement('div');local.appendChild(panel);tools=localOpen(panel,place,ctx);
     local.scrollIntoView({block:'start'});
    }
   };
   if(skillBlock)skillBlock.ontoggle=()=>{if(skillBlock.open)skillBlock.lastChild.innerHTML=skill()};
   renderHeader();
  }
  function selectSource(){
   const keys=Object.keys(book[year].regions[id].sources);
   const order=['era','chirps','gpcc','chirp',...keys.filter(k=>k.startsWith('climat'))];
   modal('Verification source',`<div class="rg-list">${order.map(k=>sw('src-'+k,k===source,srcName(k))).join('')}</div><p>Only stations in the original regional panel appear here.</p>`,v=>{dismiss();action(v)});
  }
  function selectBasis(){
   modal('Forecast comparison',`<div class="rg-list">${sw('own',!shared,'Source-specific')}${sw('common',shared,'Shared forecast')}</div><p>Source-specific estimates are calibrated separately for each dataset. Shared mode compares one regional forecast with all available references.</p>`,v=>{dismiss();shared=v==='common';draw()});
  }
  function update(){
   if(!areas)return start();
   const local=root.querySelector('#rgLocal');
   if(local?.open&&tools&&local.getBoundingClientRect().top<window.innerHeight){tools.refresh();return}
   if(past())return modal('Archived forecast','<p>R5.3 preserves the 1 May issue. Switch to the 2027 calendar for monthly updates.</p>'+sw('current',false,'2027 outlook'),()=>{dismiss();action('current')});
   const iso=new Date(Date.now()+5*3600000).toISOString().slice(0,7).replace('-','');
   modal('Monthly updates',`<p>Choose a 2027 month to check the preceding month’s NMME rainfall run. Each download uses about 3 MB. The December outlook and R5.3 archive stay fixed.</p>
    <div class="rg-years">${mk(12,j=>`<button data-r="${j+1}" ${iso<key(j+1)?'disabled':''}>${M[j+1]}</button>`).join('')}</div>
    ${revision&&revised(revision.m)?sw('saved',true,'View saved update · '+M[revision.m]):''}
    <p>Later months unlock as their issue dates arrive. Availability depends on NOAA publication.</p><small role="status" id="rgStatus"></small>`,async v=>{
     if(v==='saved'){period=revision.m;live=true;dismiss();draw();move();return}
     const status=document.getElementById('rgStatus'),m=+v;
     if(iso<key(m)||controller)return;
     const ctl=controller=new AbortController(),timer=setTimeout(()=>ctl.abort(),45000);
     status.textContent='Checking '+M[m]+'…';
     try{
      const r=await fetch('/net/nmme?issue='+key(m)+'&model=NMME&variable=prate',{signal:ctl.signal,cache:'no-store'});
      if(!r.ok)throw Error('Unavailable');
      const values=grid(await r.arrayBuffer(),m,areas);
      if(closed||!status.isConnected||document.getElementById('overlay').hidden)return;
      revision={m,key:key(m),values};save('rainfallRevision',revision);
      period=m;live=true;dismiss();draw();move();
     }catch(e){status.textContent='No valid update was received. The saved outlook is unchanged.'}
     finally{clearTimeout(timer);controller=null}
    });
  }
  function publish(kind){
   const f=reading(period),h=past(),title=(isMonth(period)?M[period]:M[period]+' · '+range(period))+' '+year;
   const method=stamp(f)+(h?' · '+(shared?'Shared forecast':'Source-specific'):f.revised?'':' · '+f.data);
   const intro=`${h?'':'Top category · '}${f.cls}   /   ${mm(f.mm)} forecast   /   ${mm(f.target)} ${h?'verified':'normal'}`;
   const totals=monthList(period).map(m=>{
    const q=reading(m);return [M[m],num(q.mm),num(q.target),q.cls];
   });
   const head=['Month','Forecast',h?'Actual':'Normal',h?'Category':'Top category'];
   const note=h?`R5.3 historical simulation. ${f.phase} branch. ${srcName(source)} verification. Missing reports are shown with a dash.`:
    (f.revised?'Rainfall-only revision. ':('Category weights · '+percent(f.p).map((n,i)=>labels[i]+' '+n+'%').join('  /  ')+'. '))+
    f.watch+' Period and monthly totals are estimated independently.';
   const caption='TMD   /   '+zone()+'    •    '+title;
   const text=[caption,method,intro,'Rainfall in mm',head.join('   /   '),...totals.map(row=>row.join('   /   ')),note,'TMD 2.9.6 · Regional rainfall'].join('\n');
   if(kind==='copy'){
    if(window.Device?.copySeason)window.Device.copySeason(text);
    else navigator.clipboard?.writeText(text);
    return;
   }
   const c=document.createElement('canvas'),g=c.getContext('2d');
   c.width=1080;c.height=890+70*totals.length;
   const fill=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
   const put=(str,x,y,size=29,color='#163547',weight=500)=>{g.font=weight+' '+size+'px sans-serif';g.fillStyle=color;g.fillText(str,x,y,1010-x)};
   fill(0,0,c.width,c.height,'#f4f8fa');fill(0,0,1080,350,'#10364a');
   put('TMD    /    REGIONAL RAINFALL',60,73,26,'#72ebd5',700);
   put(zone(),60,150,52,'#ffffff',700);put(title,60,210,35,'#d5edf2');
   put(method,60,257,26,'#d5edf2');put(intro,60,314,31,'#9ef1db',700);
   const pos=[64,323,547,765];head.forEach((s,i)=>put(s+(i===1||i===2?' · mm':''),pos[i],422,26,'#365d74',600));
   let y=450;
   for(const row of totals){
    fill(40,y,1000,68,'#ffffff');row.forEach((s,i)=>put(s,pos[i],y+45,28,i===1?'#006e62':'#193d52',i===1?700:500));y+=70;
   }
   y+=76;g.font='500 29px sans-serif';let line='';
   for(const word of note.split(' ')){
    if(g.measureText(line+' '+word).width>940){put(line,60,y);line='';y+=42}
    line+=(line?' ':'')+word;
   }
   put(line,60,y);put('TMD 2.9.6    /    Follow PMD for official forecasts and warnings.',60,c.height-50,24,'#3a6471');
   const png=c.toDataURL('image/png'),key=year+'-'+String(isMonth(period)?period:spans[period][0]).padStart(2,'0');
   if(window.Device?.exportSeason)window.Device.exportSeason(png.split(',')[1],kind==='pdf',key);
   else{const a=document.createElement('a');a.download='TMD-'+key+'.png';a.href=png;a.click()}
  }
  function action(v){
   if(v==='year')return years();
   if(v==='area')return choose();
   if(v==='months'||v==='seasons')return pickPeriod(v==='months');
   if(v==='basis')return selectBasis();
   if(v==='src')return selectSource();
   if(v.startsWith('src-')){source=v.slice(4);draw();move();return}
   if(v==='current'){year=2027;change(15);return}
   if(v==='original'||v==='revision'){live=v==='revision';draw();return}
   if(['copy','png','pdf'].includes(v))return publish(v);
   if(v==='reload')return start();
   if(/^\d+$/.test(v))change(+v);
  }
  async function start(){
   root.innerHTML='<div class="loading"><h2>Seasonal forecast</h2><small>Opening regional outlook…</small></div>';
   try{
    const [original,extra,issues,observations]=await archive();if(closed)return;
    areas=original.concat(extra.extra);temps=extra.temperature;book=issues;obs=observations;
    if(!valid.every(i=>areas[i].id===i&&areas[i].periods.length===17))throw Error('Missing region');
    draw();
   }catch(error){
    if(!closed){console.error('Regional archive',error);root.innerHTML='<div class="rg-card"><h2>Seasonal forecast</h2><p>The saved regional data could not be opened.</p><button data-r="reload">Reload forecast</button></div>'}
   }
  }
  root.onclick=e=>{const b=e.target.closest('button[data-r]');if(b&&!b.closest('#rgLocal'))action(b.dataset.r)};
  start();
  return {choose:()=>choose(),regionName:zone,refresh:update,
   wake:()=>tools?.wake(),pause:()=>tools?.pause(),
   exitFull(){
    const l=root.querySelector('#rgLocal');
    if(l?.open){if(!tools?.exitFull())l.open=false;return true}
    if(isMonth(period)){change(group(period));return true}
    if(past()){year=2027;change(15);return true}
    return false;
   },
   close(){closed=true;controller?.abort();tools?.close();root.onclick=null;root.innerHTML=''}
  };
 }
 return {open,grid,revise,percent};
})();
if(typeof module!=='undefined')module.exports=RegionalSeason;
