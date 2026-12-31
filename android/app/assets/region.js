'use strict';
// The original Seasonal tab owns the whole view, with a separate city preference.
const RegionalSeason=(()=>{
 const M=['Year',...'January February March April May June July August September October November December'.split(' '),'Winter','Pre-monsoon','Monsoon','Post-monsoon'];
 const spans={0:[1,12],13:[1,2],14:[3,5],15:[6,9],16:[10,11]};
 const subs={0:[2,1,24,4,25,5,26]},names={0:'Overall Sindh',2:'Eastern Sindh',1:'Southeastern Sindh',24:'Lower Sindh',4:'Upper Sindh',25:'Coastal Sindh',5:'Western Sindh',26:'Central Sindh'};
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
 function key(m,y=2027){return m===1?(y-1)+'12':y+String(m-1).padStart(2,'0')}
 function grid(buffer,m,areas,target=m,y=2027){
  const lead=target-m+1;
  if(!Number.isInteger(lead)||lead<1||lead>8||m<1||target>12)throw Error('Target month');
  const n=360*181,b=buffer.byteLength-4*n*12,V=new DataView(buffer),F=i=>V.getFloat32(i);
  if(b<2300||b>16000||V.getInt32(0)!==0x43444601)throw Error('Grid type');
  const h=new TextDecoder('latin1').decode(new Uint8Array(buffer,0,b-4*554));
  if(!h.includes('NMME prate '+key(m,y)+' ensemble mean anomaly')||!h.includes('mm/s'))throw Error('Source');
  const lat=b-4*194,ref=12*(y-1960)+m-2;
  for(let j=0;j<360;j++)if(F(lat-1440+j*4)!==j)throw Error('Longitude');
  for(let j=0;j<=180;j++)if(F(lat+j*4)!==90-j)throw Error('Latitude');
  if(F(b-4)!==ref)throw Error('Issue');
  for(let j=0;j<9;j++)if(F(b-4*(13-j))!==ref+j)throw Error('Lead');
  const days=new Date(Date.UTC(y,target,0)).getUTCDate();
  const values=areas.map(r=>{
   const mass=sum(r.weights.map(x=>x[1]));
   if(Math.abs(mass-1)>1e-6)throw Error('Coverage');
   return sum(r.weights.map(([i,w])=>{
    const v=F(b+4*(lead*n+i))*days*86400;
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
  return {...r,p,k,gap:p[k]-p.slice().sort((a,b)=>b-a)[1],mm:sum(p.map((q,j)=>q*r.amount[j])),raw:v[id],known:[m],models:[],counts:[],revised:true,
   brief:`The previous month’s NMME run projects a ${signed(v[id])} mm rainfall departure here and ${signed(v[parent])} mm across the province. The regional signal carries 80% of the weight after standardisation.`,
   context:'This update covers precipitation only. Switch to the original outlook for climate indicators.',
   evidence:'The update starts with local 1981–2010 category frequencies. Seasonal totals retain their original issue.'};
 }
 // Render the underlying WFP district unions. The highlight identifies geography, never rainfall.
 function map(areas,id,historical=false){
  const province=areas[id].parent??id,all=areas[province].map.flat(),xx=all.map(a=>a[0]),yy=all.map(a=>a[1]);
  const x=Math.min(...xx),y=Math.max(...yy),ratio=Math.cos(y*Math.PI/180);
  const w=(Math.max(...xx)-x)*ratio,h=y-Math.min(...yy),s=Math.min(128/w,139/h);
  const pt=([u,v])=>[(72+((u-x)*ratio-w/2)*s).toFixed(1),(76+(y-v-h/2)*s).toFixed(1)].join(',');
  const list=subs[province].filter(n=>!historical||n!==26).filter(n=>n!==id).concat(province===id?[]:[id]);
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
  if(!data)data=Promise.all(['annual','zones','frozen','verification','sindh','issued'].map(async k=>{
   const r=await fetch(k+'.json');if(!r.ok)throw Error(k);return r.json();
  })).catch(e=>{data=null;throw e});
  return data;
 }
 function open(root,place,ctx){
  const {get,save,escape:E,sheet,dismiss,renderHeader}=ctx,Ix=SWDIssues,V=SWDMonsoonView;
  let id=get('seasonRegion'),year=2027,period=15,source='era',shared=false,closed=false,controller;
  const valid=Ix.ids;
  if(!valid.includes(id))id=0;
  let areas,baseAreas,temps,book,obs,province,originalEast,augustReview=null,chosen=null,warning='',syncing=false,lastCheck=0;
  const records=[],canReview=()=>id!==26,past=()=>year<2027;
  const name=k=>names[k]||'Overall Sindh';
  const dateLabel=s=>Number(s.slice(8))+' '+short(Number(s.slice(5,7)))+' '+s.slice(0,4);
  const monsoon=m=>m===15||Ix.months.includes(m);
  const titleOf=r=>!r?(splitIssue()?'Reconstructed outlook':'Initial Monsoon Outlook'):r.kind==='month'?M[r.m]+' rainfall update':r.kind==='april'?'Revised Monsoon Outlook':'Final Monsoon Forecast';
  const available=()=>[2027,...records.filter(r=>r.kind==='december').map(r=>r.year)].sort((a,b)=>b-a);
  const splitIssue=()=>year===2027&&(id===2||id===26);
  const firstIssue=()=>splitIssue()?'2026-12-28':areas[0].periods[15].issue;
  function setYear(y){
   const packet=records.find(r=>r.year===y&&r.kind==='december');
   areas=packet?Ix.annual(baseAreas,packet):baseAreas;
   year=y;period=15;chosen=null;
  }
  function record(r,persist=false){
   Ix.validate(r,province);
   const key=Ix.uid(r),old=records.find(a=>Ix.uid(a)===key);
   if(old){if(JSON.stringify(old)!==JSON.stringify(r))throw Error('Conflicting issue');return false}
   if(r.kind!=='month'&&records.some(x=>x.year===r.year&&x.kind===r.kind))throw Error('Duplicate named issue');
   if(r.kind==='may'&&Object.values(book).some(prev=>Ix.six.every(i=>JSON.stringify(prev.regions[i].X)===JSON.stringify(r.packet.regions[i].X))))throw Error('Reused historical fields');
   if(persist){
    const slot='swdIssue.'+key,prior=get(slot);
    if(prior&&JSON.stringify(prior)!==JSON.stringify(r))throw Error('Saved issue differs');
    if(!prior)save(slot,r);
    if(!get(slot))warning='Storage is full or unavailable. This issue is visible only in this session.';
   }
   records.push(r);records.sort((a,b)=>a.issued.localeCompare(b.issued));
   return true;
  }
  function choices(m){
   return records.filter(r=>r.year===year&&r.kind!=='december'&&(r.kind==='month'?m===r.m:monsoon(m)&&(r.kind!=='may'||id!==26)));
  }
  function active(m){
   if(past())return null;
   const options=choices(m);
   return chosen===null?options[options.length-1]:options.find(r=>Ix.uid(r)===chosen);
  }
  function missing(){
   const day=Ix.today(),has=k=>records.some(r=>r.year===year&&r.kind===k);
   const gaps=[];
   if(available()[0]===year&&day>=year+'-12-01')gaps.push('Next summer’s December calendar is unavailable. Showing '+year+'.');
   if(monsoon(period)){
    if(day>=year+'-04-01'&&!has('april')&&!has('may'))gaps.push('1 April revision unavailable. A verified March NMME rainfall grid is required.');
    if(id===26)gaps.push('Central Sindh has no frozen R5.3 sample. The calendar remains separate.');
    else if(!has('may'))gaps.push(day<year+'-05-01'?'The 1 May final forecast needs April '+year+' inputs.':'Final issue unavailable. A verified April R5.3 input packet is missing.');
   }
   if(isMonth(period)&&day.replaceAll('-','').slice(0,6)>=key(period,year)&&!hasMonth(period))
    gaps.push('No validated '+short(period===1?12:period-1)+' NMME monthly update. Showing the saved issue.');
   return gaps.join(' ');
  }
  const hasMonth=m=>records.some(r=>r.year===year&&r.kind==='month'&&r.m===m);
  const zone=()=>name(id),move=()=>window.scrollTo(0,0);
  const sheetRoot=()=>document.getElementById('sheetbody');
  function modal(title,html,onTap){
   sheet(title,`<div class="rg-panel">${html}</div>`);
   sheetRoot().firstChild.onclick=e=>{const b=e.target.closest('[data-r]');if(b)onTap(b.dataset.r)};
  }
  function choose(){
   if(!areas)return;
   modal('Forecast region',`<div class="rg-list">${valid.map(k=>sw('area'+k,k===id,E(name(k))+(k===id?I('tick',18):''))).join('')}</div>
     <small>This selection only changes Seasonal. Your saved city stays the same.</small>`,v=>{
    const next=Number(v.slice(4));if(!valid.includes(next))return;
    id=next;save('seasonRegion',id);chosen=null;
    if(!canReview()&&past()){setYear(available()[0])}
    if(id===0)source='gpcc';
    else if(canReview()&&!book[past()?year:2026].regions[id].sources[source])source='era';
    dismiss();draw();move();
   });
  }
  function years(){
   modal('Forecast year',available().map(y=>sw(y,year===y,y+' · Regional outlook')).join('')+
    (canReview()?`<p>1 May monsoon forecasts · R5.3</p><div class="rg-years">${mk(15,i=>sw(2026-i,year===2026-i,2026-i)).join('')}</div>
      <p>These simulations reconstruct a 1 May forecast for each year. They use historical archives and were not issued live.</p>`:'<p>For 2012–2026 monsoon replays, select Overall Sindh or an original region. Central Sindh has a separate calendar test.</p>'+sw('areas',false,'Choose a region')),
    v=>{dismiss();if(v==='areas')return choose(0);setYear(+v);draw();move()});
  }
  function pickPeriod(monthly){
   const a=past()?[6,7,8,9]:mk(12,i=>i+1);
   const html=monthly?`<div class="rg-years">${a.map(m=>sw(m,period===m,M[m])).join('')}</div>`:
    `<div class="rg-list">${[13,14,15,16].map(p=>sw(p,p===period,(p===13?'Winter · WD':M[p])+'<small>'+range(p)+'</small>')).join('')}</div><p>Winter covers January and February. December is listed separately in Months.</p>`;
   modal((monthly?'Months':'Seasons')+' · '+year,html,v=>{dismiss();change(+v)});
  }
  function change(p){period=p;chosen=null;draw();move()}
  function forecast(k=source,one=shared){return id===0?Ix.overall(book,year,province,one):Monsoon53.forecast(book,year,id,k,one)}
  function getActual(k=source){return id===0?province.history[year].actual_mm:obs[[year,id,k].join('/')]}
  function originalReading(m){
   if(!past()){
    const r=areas[id].periods[m],rec=active(period);
    if(rec?.kind==='may'&&monsoon(m)){
     const set={[year]:rec.packet};
     const q=id===0?Ix.overall(set,year,province,true):Monsoon53.forecast(set,year,id,'gpcc',true);
     const normal=id===2?originalEast.periods[m]:r;
     const j=m===15?0:m-5,v=q.values[j];
     return {...normal,mm:v,phase:q.phase,target:normal.normal,cls:label(v,normal.lo,normal.hi),side:'Normal',final:true,record:rec,temp:null};
    }
    const f=rec?.kind==='april'&&monsoon(m)?Ix.early(areas,id,m,rec.fields):
     rec?.kind==='month'&&rec.m===m?revise(areas,id,m,rec.values):r;
    const temp=f.known.length&&!f.revised&&!f.early&&!f.annualUpdate?avg(f.known.map(k=>temps[id][k-1])):null;
    return {...f,temp,target:f.normal,cls:labels[f.k],side:'Normal',record:f===r?null:rec};
   }
   const f=forecast(),j=m===15?0:m-5,mm=f.values[j],target=getActual()[j],lo=f.lo[j],hi=f.hi[j];
   return {mm,target,lo,hi,phase:f.phase,rule:f.rule,timing:f.timing,cls:label(mm,lo,hi),observed:label(target,lo,hi),side:source==='era'?'ERA5':'Actual'};
  }
  // The combined forecast is a presentation/assembly layer. Original saved issues and
  // original R5.3 computations remain accessible with their original issue selection.
  const combined=()=>id===0&&!past()&&monsoon(period)&&chosen===null;
  const finalDue=()=>Ix.today()>=year+'-05-01';
  const mayRecord=()=>records.find(r=>r.year===year&&r.kind==='may');
  function finalMonth(m){
   const normal=areas[0].periods[m],rec=mayRecord();
   if(m===8)return V.august({...normal,target:normal.normal},augustReview,year,true);
   if(!rec)return V.unavailable({...normal,target:normal.normal});
   const q=Ix.overall({[year]:rec.packet},year,province,true),v=q.values[m-5];
   return {...normal,mm:v,phase:q.phase,target:normal.normal,cls:label(v,normal.lo,normal.hi),
    side:'Normal',final:true,record:rec,temp:null,engine:'R5.3',status:'AVAILABLE',stage:'final'};
  }
  function reading(m){
   if(!combined()||!monsoon(m))return originalReading(m);
   if(finalDue()){
    if(m!==15)return finalMonth(m);
    const normal=areas[0].periods[15],rows=Ix.months.map(finalMonth);
    return V.combine({...normal,target:normal.normal,record:mayRecord()||null},rows,'final');
   }
   if(m!==15)return originalReading(m);
   const normal=originalReading(15);
   return V.combine(normal,Ix.months.map(originalReading),'provisional');
  }
  function forecastEvidence(f){
   const indices=period===15?[0,1,2,3]:isMonth(period)&&monsoon(period)?[period-6]:[];
   const analogues=f.final&&indices.length&&f.record?.packet?V.nearest(book,f.record.packet,year,id,indices,province.weights):[];
   return V.evidence(f,year,analogues);
  }
  function stamp(f){
   if(f.combined&&f.stage==='final')return '1 May '+year+' · Combined monsoon final';
   if(f.combined&&f.engine==='Recovery11 W0')return '1 May '+year+' · Recovery11 W0 · '+f.status;
   if(f.combined&&f.engine==='R5.3'&&!V.valid(f))return '1 May '+year+' · R5.3 · Unavailable';
   if(f.combined&&f.stage==='provisional')return (f.record?.issued?dateLabel(f.record.issued):dateLabel(f.issue))+' · Provisional monthly sum';
   if(past())return '1 May '+year+' replay · R5.3 · '+srcName(source)+(shared?' · Shared':' · Source-specific');
   const issued=dateLabel(f.record?.issued||f.issue);
   if(splitIssue()&&!f.record)return '28 Dec 2026 · Reconstructed outlook';
   if(splitIssue()&&f.revised&&f.record.m===1)return '28 Dec 2026 · January rainfall update';
   return issued+' · '+(f.record?titleOf(f.record):period===15?titleOf(null):'Regional outlook');
  }
  function basis(f){
   if(f.combined&&f.stage==='final')return 'June, July and September · R5.3; August · Recovery11. No partial totals.';
   if(f.combined&&f.engine==='Recovery11 W0')return '1 May 00:00 PKT cutoff · Scientific release gate remains locked.';
   if(f.combined&&!V.valid(f))return f.message;
   if(f.combined&&f.stage==='provisional')return 'Four provisional monthly estimates · final forecast due 1 May.';
   if(past())return 'Inputs before 1 May '+year+' · '+(id===0?'Six original samples, area weighted':'Original sample points')+' · '+(period===15?'Jun–Sep':M[period]);
   if(f.final)return 'R5.3 shared · Through '+dateLabel(f.record.cutoff)+' · Original six-region footprint';
   if(f.early)return 'Calendar · March NMME through '+dateLabel(f.record.cutoff)+' · '+(period===15?'Jun–Sep':M[period]);
   if(f.revised)return 'NMME · Rainfall only · Through '+dateLabel(f.record.cutoff);
   const part=f.known.length&&f.known.length<monthListOrOne(period).length;
   return 'Calendar · '+(!f.known.length?'GPCC history and Pacific analogues':part?(period===15?'Jun–Aug NMME, Sep history':'Jan–Aug NMME, Sep–Dec history'):'NMME and GPCC history')+' · Inputs to '+dateLabel(f.cutoff||f.issue);
  }
  function intro(f){
   const h=past();
   const seasons=sw('0',period===0,'Full year')+sw('seasons',period>=13,'Seasons '+I('down',15))+sw('months',isMonth(period),'Months '+I('down',15));
   const replay=[15,6,7,8,9].map(p=>sw(p,period===p,p===15?'Monsoon':short(p))).join('');
   return `<div class="rg-title"><h1><button class="rg-areaname" data-r="area">${E(zone())} ${I('down',14)}</button>${h?'Monsoon review':'Seasonal forecast'}</h1>
    <button data-r="year" aria-label="Forecast year ${year}">${year} ${I('down',16)}</button></div>
    <div class="rg-tabs ${h?'rg-past':''}">${h?replay:seasons}</div>
    ${h?`<div class="rg-controls"><button data-r="src" ${id===0?'disabled':''}>${srcName(source)} ${id===0?'':I('down',14)}</button><button data-r="basis">${shared?'Shared forecast':'Source-specific'} ${I('down',14)}</button></div>`:''}
    ${!h&&(choices(period).length||id===0&&monsoon(period))?`<button class="rg-versions" data-r="versions">${I('hours',15)} ${combined()&&finalDue()?'Current combined final':f.record?titleOf(f.record):'December outlook'} ${I('down',14)}</button>`:''}`;
  }
  function hero(f){
   if(!past()){
    const v=V.format(f),ok=V.valid(f),d=V.pct(f),tag=isMonth(period)?M[group(period)]:(period===13?'Western disturbances':range(period));
    const primary=!ok?(f.status==='WITHHELD'?'Withheld':f.status==='PENDING'?'Pending':'Unavailable'):v.hidden?(d===null?'—':num(Math.abs(d))+'%'):num(f.mm);
    const sub=!ok?'No forecast issued':v.hidden?(d===null?'Departure unavailable':Math.abs(d)<.05?'At normal':d>0?'Above historical mean':'Below historical mean'):'Expected rainfall';
    const cls=ok?v.category:'Forecast not available';
    return `<div class="rg-hero">${curves}
     <div class="rg-stage"><div class="rg-lead"><div class="rg-cap">${isMonth(period)&&period===12?'Winter':tag} ${year}</div>
     <h2>${period===0?'Full year':M[period]}</h2><div class="rg-total rg-live-total ${!ok?'rg-unavailable':''}">${E(primary)}${ok&&!v.hidden?' <span>mm</span>':''}</div>
     <div class="rg-kind">${E(sub)}</div></div><button class="rg-map" data-r="area" aria-label="Choose another region">${map(f.final?Object.assign(areas.slice(),{2:originalEast}):areas,id,!!f.final)}</button></div>
     <div class="rg-stats"><div><span>Rainfall outlook</span><b>${E(cls)}</b></div>${ok&&!v.hidden?`<div><span>Historical normal</span><b>${E(v.normal)}</b></div><div><span>Departure</span><b>${d===null?'—':(d>=0?'+':'−')+num(Math.abs(d))+'%'}</b></div>`:''}
     ${!ok?`<div><span>Status</span><b>${E(f.status||'Unavailable')}</b></div>`:''}</div></div>`;
   }
   const h=past(),ok=Number.isFinite(f.target),d=ok?f.mm-f.target:null,dir=h?'Forecast error':'Departure';
   const title=period===0?'Full year':M[period],tag=isMonth(period)?M[group(period)]:(period===13?'Western disturbances':range(period));
   return `<div class="rg-hero">${curves}
    <div class="rg-stage"><div class="rg-lead"><div class="rg-cap">${isMonth(period)&&period===12?'Winter':tag} ${year}</div>
     <h2>${title}</h2><div class="rg-total">${num(f.mm)} <span>mm</span></div>
     <div class="rg-kind">${h?'Forecast rainfall':'Expected rainfall'}</div></div>
     <button class="rg-map" data-r="area" aria-label="Choose another region">${map(past()||f.final?Object.assign(areas.slice(),{2:originalEast}):areas,id,past()||f.final)}</button></div>
    <div class="rg-stats"><div><span>${h?f.side+' rainfall':'Normal rainfall'}</span><b>${mm(f.target)}</b></div>
       <div><span>${dir}</span><b>${ok?signed(d)+' mm':'—'}</b></div>
       ${f.temp!=null?`<div><span>Temp. anomaly</span><b>${signed(f.temp)} °C</b></div>`:''}</div>
    </div>`;
  }
  function guidance(f){
   if(!past()){
    const v=V.format(f);
    if(!V.valid(f))return `<div class="rg-card"><div class="rg-row"><h2>Forecast status</h2><b class="rg-badge rg-miss">${E(f.status||'Unavailable')}</b></div><p>${E(f.message||'Required validated forecast inputs are unavailable.')}</p>${f.engine==='Recovery11 W0'?'<small>Extreme alert (A3) and dry outlook are not issued. No unqualified replacement is used.</small>':''}</div>`;
    const method=f.combined?'Monthly amounts are combined before category classification.':f.final?'Frozen R5.3 category thresholds.':'Category from the saved outlook; departure from the historical arithmetic mean.';
    return `<div class="rg-card"><div class="rg-row"><h2>Rainfall outlook</h2><b class="rg-badge">${E(v.category)}</b></div><p>Expected departure: <strong>${E(v.departure)}</strong>.</p><small>${E(method)}${f.message?' '+E(f.message):''}</small></div>`;
   }
   if(past()){
    const ok=Number.isFinite(f.target);
    return `<div class="rg-card"><div class="rg-row"><h2>Rainfall category</h2><b class="rg-badge ${ok&&f.cls!==f.observed?'rg-miss':''}">${ok?f.cls===f.observed?'Match':'Miss':'Incomplete'}</b></div>
      <div class="rg-pair"><div><small>Forecast</small><b>${f.cls}</b></div><div><small>Verified</small><b>${f.observed}</b></div></div>
      <small>Near normal · ${num(f.lo)}–${mm(f.hi)} for ${srcName(source)}.</small></div>`;
   }
  }
  function breakdown(){
   const ms=monthList(period),h=past(),rows=ms.map(m=>[m,reading(m)]);
   if(!h){
    const dg=group(period);
    return `<div class="rg-card"><div class="rg-row"><h2>Monthly rainfall outlook</h2></div>
     <div class="rg-outlookhead"><span>Month</span><span>Category</span><span>Forecast</span></div>
     ${rows.map(([m,f])=>{const v=V.format(f);return `<button data-r="${m}" class="rg-outlookline" aria-pressed="${period===m}">
      <span>${short(m)}</span><span>${E(V.valid(f)?v.category:f.status||'Unavailable')}</span><b>${E(v.value)}</b></button>`}).join('')}
     ${isMonth(period)?`<button class="rg-link" data-r="${dg}">View ${dg?M[dg].toLowerCase():'full year'} total ${I('right',15)}</button>`:''}
     <small>${combined()?(finalDue()?'Final total requires all four validated months.':'Provisional monthly outlooks; the final combination is due 1 May.'):period===0?'Full-year calendar estimates are separate from the 1 May monsoon combination.':'Tap a month for details of its saved forecast.'}</small></div>`;
   }
   const scale=Math.max(1,...rows.flatMap(([,f])=>[f.mm,f.target??0]));
   const dg=group(period);
   return `<div class="rg-card"><div class="rg-row"><h2>Monthly rainfall</h2><span>mm</span></div>
    <div class="rg-barhead"><span>Month</span><span></span><span><i class="rg-dot"></i>Forecast</span><span><i></i>${h?'Actual':'Normal'}</span></div>
    ${rows.map(([m,f])=>`<button data-r="${m}" class="rg-bars" aria-pressed="${period===m}">
     <span>${short(m)}</span><span class="rg-barslot"><i style="width:${100*f.mm/scale}%"></i><i style="width:${Number.isFinite(f.target)?100*f.target/scale:0}%"></i></span>
     <b>${num(f.mm)}</b><span>${num(f.target)}</span></button>`).join('')}
    ${isMonth(period)?`<button class="rg-link" data-r="${dg}">View ${dg?M[dg].toLowerCase():'full year'} total ${I('right',15)}</button>`:''}
    <small>${h?'Tap a month for its category and error.':`${active(period)?.kind==='may'?'Monthly amounts sum to the frozen seasonal total.':active(period)?.kind==='month'?'Only the selected month is revised. Other rows show the initial calendar.':'Tap a month for details. Monthly amounts and period totals are estimated separately.'}`}</small></div>`;
  }
  function explain(f){
   if(!past()){
    const x=forecastEvidence(f),valid=V.valid(f);
    const list=a=>a.map(t=>'<li>'+E(t)+'</li>').join('');
    return `<div class="rg-card rg-assessment"><h2>Forecast assessment</h2>
     <h3>Similar historical years</h3><p class="rg-analogue-years">${x.years.length?x.years.map(y=>'<span>'+y+'</span>').join(''):'Not available for this issue.'}</p>
     <small>${E(x.method)}. Similar inputs do not guarantee similar rainfall.</small>
     <h3>Supporting factors</h3>${valid?`<ul>${list(x.factors)}</ul>`:'<p>No qualified supporting signals for this forecast.</p>'}
     ${x.cautions.length?`<h3>Limitations and monitoring</h3><ul>${list(x.cautions)}</ul>`:''}
     ${f.engine==='Recovery11 W0'?'<small>Recovery13 review: historical rainfall 34/38 within ±20% GPCC; A3 35/38. Independent skill unverified; no qualified backup. No numeric forecast is derived from these scores.</small>':''}
     ${combined()&&!finalDue()?'<small>August uses the saved provisional outlook until 1 May. Recovery11 has no qualified final issue; no future forecast is claimed.</small>':''}
     </div>`;
   }
   if(past()&&id===0)return `<div class="rg-card"><h2>Overall Sindh · GPCC</h2><p>The ${E(f.phase)} branch used the original six regional samples. Their district area shares sum to 100%. Central Sindh was part of the original Eastern group.</p><small>${shared?'One common forecast':'The GPCC-specific forecast'} is compared with GPCC district rainfall. The error is forecast minus observed.</small></div>`;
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
     <small>The R5.3 rainfall model uses pre-monsoon ocean, rainfall and land signals. Where corrections were fitted, only earlier summers were eligible. The map shows the original six groups. Eastern includes the present Central districts. The replay uses the original regional sample points.</small></div>`;
   }
  }
  const monthListOrOne=p=>isMonth(p)?[p]:monthList(p);
  function coverage(f){
   return `<div class="rg-issue">${I('hours',15)}<span><strong>${stamp(f)}</strong><br>${basis(f)}</span></div>`;
  }
  function geography(f){
   if(past())return '';
   const r=areas[id],scores=r.scores;
   const names=id===0?'29 districts across seven non-overlapping calendar regions.':r.districts.join(', ')+'.';
   const audit=scores&&!f.final?`<p>December calendar · GPCC</p>${scores.map((t,i)=>`<small>${i?'2019–2026':'2012–2018'} · ${t.method} · ${t.hits}/${t.n} categories correct · Mean absolute error ${mm(t.mae)}.</small>`).join('')}<small>Small retrospective samples. The calendar test is independent of the May R5.3 benchmark.</small>`:'';
   const footprint=f.final?'Original six groups. Eastern includes Central for this issue.':names;
   return `<div class="rg-card rg-more">${detail('Area and data coverage','<p>'+E(footprint)+'</p>'+audit+(id===2?'<small>May replays use the original Eastern sample, which predates this calendar split.</small>':''))}</div>`;
  }
  function review(){
   const finalNote=id===0?'Final · R5.3 + Recovery11':'Final · R5.3';
   const schedule=past()?'':`<div class="rg-card"><div class="rg-row"><h2>Monsoon ${year}</h2><button data-r="versions" class="rg-link">Issues ${I('right',15)}</button></div>
    ${[[null,dateLabel(firstIssue()),splitIssue()?'Reconstruction':'Initial outlook'],['april','1 Apr '+year,'Revision'],['may','1 May '+year,finalNote]].map(([k,d,t])=>`<div class="rg-model"><span>${d} · ${t}</span><b>${k==='may'&&id===0?(finalDue()?'Incomplete':'Pending'):!k||records.some(r=>r.year===year&&r.kind===k)&&(k!=='may'||id!==26)?'Saved':k==='may'&&id===26?'No sample':'Pending'}</b></div>`).join('')}
    <small>${E(missing())}</small><small role="status" id="rgNotice">${E(warning)}</small></div>`;
   if(!canReview())return schedule;
   return schedule+`<div class="rg-card"><div class="rg-row"><h2>Monsoon record</h2><span>R5.3</span></div>
    <p>${past()?'Compare the 1 May forecast with measured and gridded rainfall.':'Review the original six-region benchmark and the province as a whole.'}</p>
    <button class="rg-main" data-r="year">${past()?'Change forecast year':'Review 2012–2026 forecasts'} ${I('right',16)}</button>
    ${past()?'<button class="rg-link" data-r="current">Return to '+available()[0]+' outlook '+I('arrow',16)+'</button>':''}
    <details class="rg-fold" id="rgSkill"><summary>Historical accuracy ${I('down',17)}</summary><div></div></details>
    </div>`;
  }
  function skill(){
   if(id===0){
    const common=past()&&shared;
    let season=0,monthly=0,mae=0,near=0;
    for(let y=2012;y<=2026;y++){
     const z=Ix.overall(book,y,province,common);
     province.history[y].actual_mm.forEach((v,j)=>{
      const cls=x=>label(x,z.lo[j],z.hi[j]),hit=+(cls(v)===cls(z.values[j]));
      if(j)monthly+=hit;
      else{season+=hit;mae+=Math.abs(v-z.values[j])/15;near+=+(Math.abs(v-z.values[j])<=.2*v)}
     });
    }
    return `<p>Overall Sindh · GPCC · ${common?'Shared':'Source-specific'}</p><p>Season ${season}/15 · Month ${monthly}/60<br>Seasonal mean absolute error ${mm(mae)}<br>Within 20% of observed rainfall · ${near}/15</p><small>Historical comparisons cannot guarantee future accuracy.</small>`;
   }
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

   const f=reading(period);
   root.innerHTML=`<div class="rg-view">${intro(f)}${hero(f)}${coverage(f)}${guidance(f)}${breakdown()}${explain(f)}${geography(f)}${review()}
    <div class="rg-actions"><button data-r="copy">Copy brief</button><button data-r="png">Save PNG</button><button data-r="pdf">Save PDF</button></div>
    <div class="rg-foot">SWD 2.9.7 · Regional rainfall<br>District outlines adapted from WFP Pakistan via HDX<br>CC BY 3.0 IGO · Follow PMD for official warnings.</div></div>`;
   const skillBlock=root.querySelector('#rgSkill');
   if(skillBlock)skillBlock.ontoggle=()=>{if(skillBlock.open)skillBlock.lastChild.innerHTML=skill()};
   renderHeader();
  }
  function selectSource(){
   if(id===0)return;
   const keys=Object.keys(book[year].regions[id].sources);
   const order=['era','chirps','gpcc','chirp',...keys.filter(k=>k.startsWith('climat'))];
   modal('Verification source',`<div class="rg-list">${order.map(k=>sw('src-'+k,k===source,srcName(k))).join('')}</div><p>Only stations in the original regional panel appear here.</p>`,v=>{dismiss();action(v)});
  }
  function selectBasis(){
   modal('Forecast comparison',`<div class="rg-list">${sw('own',!shared,'Source-specific')}${sw('common',shared,'Shared forecast')}</div><p>Source-specific estimates are calibrated separately for each dataset. Shared mode compares one regional forecast with all available references.</p>`,v=>{dismiss();shared=v==='common';draw()});
  }
  function versions(){
   const m=monsoon(period)||isMonth(period)&&hasMonth(period)?period:15;
   const list=choices(m).slice().reverse();
   const initial=sw('initial',!active(m),(monsoon(m)||splitIssue()?titleOf(null):'Regional outlook')+'<small>'+dateLabel(firstIssue())+'</small>');
   modal('Saved issues · '+year,`<div class="rg-list">${id===0&&!past()?sw('combined',chosen===null,'Current combined outlook<small>Final 1 May · R5.3 + Recovery11</small>'):''}${list.map((r,i)=>sw('row'+i,chosen!==null&&active(m)===r,titleOf(r)+'<small>'+dateLabel(r.issued)+(r.kind==='may'&&id===0?' · Original R5.3 archive':'')+'</small>')).join('')}${initial}</div>
    <p>Each issue keeps its own data cutoff. The early calendar uses NMME and historical rainfall. The May final needs a separate R5.3 calculation.</p>${sw('updates',false,'Monthly updates')}`,v=>{
    dismiss();if(v==='updates')return update();
    chosen=v==='combined'?null:v==='initial'?'initial':Ix.uid(list[Number(v.slice(3))]);period=m;draw();move();
   });
  }
  async function receive(m,signal){
   const targetYear=year;
   const res=await fetch('/net/nmme?issue='+key(m,targetYear)+'&model=NMME&variable=prate',{signal,cache:'no-store'});
   if(!res.ok)throw Error('Unavailable');
   const data=await res.arrayBuffer();
   const entry=await Ix.fromGrid(data,m,areas,grid,false,targetYear);
   if(closed||signal.aborted||year!==targetYear)return;
   record(entry,true);
   return entry;
  }
  // The shared feed is small. If it misses a released cycle, try NOAA once a day.
  async function latest(){
   if(closed||past()||navigator.onLine===false||navigator.connection?.saveData)return false;
   const now=Ix.today(),m=Number(now.slice(5,7))%12+1;
   if(key(m,year)!==now.replaceAll('-','').slice(0,6)||hasMonth(m)||Number(now.slice(8))<6)return false;
   const tag='swdCheck.'+key(m,year);
   if(get(tag)===now)return false;
   save(tag,now);
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),45000);
   try{return Boolean(await receive(m,ctl.signal))}catch{return false}finally{clearTimeout(timer)}
  }
  async function sync(force=false){
   if(!areas||closed||syncing||!force&&Date.now()-lastCheck<6*3600000)return;
   lastCheck=Date.now();syncing=true;
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),18000);
   let changed=false;
   try{
    const url=window.WebHost?'/bulletin.json':'/net/bulletin?schema=1';
    const res=await fetch(url,{signal:ctl.signal,cache:'no-store'});
    if(!res.ok)throw Error();
    const feed=await res.json();
    if(closed)return;
    if(feed.schema!==1||!Array.isArray(feed.records)||feed.records.length>200)throw Error();
    warning='';
    for(const r of feed.records){
     try{changed=record(r,true)||changed}catch{warning='An invalid bulletin was skipped. Earlier issues are unchanged.'}
    }
   }catch{warning='Update feed unavailable. Showing saved issues.'}
   finally{clearTimeout(timer);syncing=false}
   if(closed||past())return;
   if(!force&&!changed&&await latest())changed=true;
   if(closed||past())return;
   if(changed&&chosen===null){
    if(available()[0]>year&&period===15&&document.getElementById('overlay').hidden)setYear(available()[0]);
    draw();
   }
   const notice=root.querySelector('#rgNotice');if(notice)notice.textContent=warning;
  }
  function update(){
   if(!areas)return start();
   if(past())return modal('Archived forecast','<p>R5.3 preserves the 1 May issue. Switch to the latest calendar for monthly updates.</p>'+sw('current',false,available()[0]+' outlook'),()=>{dismiss();action('current')});
   const iso=Ix.today().slice(0,7).replace('-','');
   const saved=records.filter(r=>r.year===year&&r.kind==='month').slice().reverse();
   modal('Monthly updates',`<p>Check the preceding NMME cycle for a ${year} month. Downloads use about 3 MB. New entries keep the original calendar and all earlier issues.</p>
    <div class="rg-years">${mk(12,j=>`<button data-r="${j+1}" ${iso<key(j+1,year)?'disabled':''}>${M[j+1]}</button>`).join('')}</div>
    <small role="status" id="rgStatus"></small>
    ${sw('check',false,'Check shared issues')}
    ${saved.length?'<p>Saved monthly updates</p><div class="rg-list">'+saved.map((r,i)=>sw('saved'+i,false,M[r.m]+'<small>'+dateLabel(r.issued)+'</small>')).join('')+'</div>':''}
    <small>Later cycles are available only after NOAA releases them.</small>`,async v=>{
     const status=document.getElementById('rgStatus');
     if(v.startsWith('saved')){
      const q=saved[Number(v.slice(5))];chosen=Ix.uid(q);period=q.m;dismiss();draw();move();return;
     }
     if(v==='check'){status.textContent='Checking…';await sync(true);if(status.isConnected)status.textContent=warning||'Shared issues checked. Reopen the list to see new entries.';return}
     const m=+v;
     if(m<1||m>12||iso<key(m,year)||controller)return;
     const ctl=controller=new AbortController(),timer=setTimeout(()=>ctl.abort(),45000);
     status.textContent='Checking '+M[m]+'…';
     try{
      const entry=await receive(m,ctl.signal);
      if(closed||!entry||!status.isConnected||document.getElementById('overlay').hidden)return;
      period=m;chosen=Ix.uid(entry);dismiss();draw();move();
     }catch(e){status.textContent='No valid NMME grid for '+key(m,year)+'. The saved outlook is unchanged.'}
     finally{clearTimeout(timer);controller=null}
    });
  }
  function publish(kind){
   const f=reading(period),h=past(),title=(isMonth(period)?M[period]:M[period]+' · '+range(period))+' '+year;
   const method=stamp(f);
   const v=V.format(f),x=h?null:forecastEvidence(f);
   const intro=h?`${f.cls}   /   ${mm(f.mm)} forecast   /   ${mm(f.target)} verified`:`${V.valid(f)?v.category:f.status||'Unavailable'}   /   ${v.value}${V.valid(f)&&!v.hidden?'   /   Normal '+v.normal:''}`;
   const totals=monthList(period).map(m=>{
    const q=reading(m),w=V.format(q);return h?[M[m],num(q.mm),num(q.target),q.cls]:[M[m],w.value,w.normal,V.valid(q)?w.category:q.status||'Unavailable'];
   });
   const head=['Month','Forecast',h?'Actual':'Normal','Category'];
   const note=h?basis(f)+'. '+(id===2?'Original Eastern sample before the Central split. ':'')+`R5.3 historical simulation. ${f.phase} branch. ${srcName(source)} verification. Missing reports are shown with a dash.`:
    basis(f)+'. '+(f.message||'')+' Similar years: '+(x.years.join(', ')||'Not available')+'. '+x.method+'. '+x.factors.concat(x.cautions).join(' ')+'. '+missing();
   const caption='SWD   /   '+zone()+'    •    '+title;
   const text=[caption,method,intro,h?'Rainfall in mm':'Above normal forecasts are expressed as percentage departures.',head.join('   /   '),...totals.map(row=>row.join('   /   ')),note,'SWD 2.9.7 · Regional rainfall'].join('\n');
   if(kind==='copy'){
    if(window.Device?.copySeason)window.Device.copySeason(text);
    else navigator.clipboard?.writeText(text);
    return;
   }
   const c=document.createElement('canvas'),g=c.getContext('2d');
   c.width=1080;c.height=Math.max(1110+70*totals.length,670+70*totals.length+42*Math.ceil(note.length/55));
   const fill=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
   const put=(str,x,y,size=29,color='#163547',weight=500)=>{g.font=weight+' '+size+'px sans-serif';g.fillStyle=color;g.fillText(str,x,y,1010-x)};
   fill(0,0,c.width,c.height,'#f4f8fa');fill(0,0,1080,350,'#10364a');
   put('SWD    /    REGIONAL RAINFALL',60,73,26,'#72ebd5',700);
   put(zone(),60,150,52,'#ffffff',700);put(title,60,210,35,'#d5edf2');
   put(method,60,257,26,'#d5edf2');put(intro,60,314,31,'#9ef1db',700);
   const pos=[64,260,570,765];head.forEach((s,i)=>put(s+(h&&(i===1||i===2)?' · mm':''),pos[i],422,26,'#365d74',600));
   let y=450;
   for(const row of totals){
    fill(40,y,1000,68,'#ffffff');row.forEach((s,i)=>put(s,pos[i],y+45,28,i===1?'#006e62':'#193d52',i===1?700:500));y+=70;
   }
   y+=76;g.font='500 29px sans-serif';let line='';
   for(const word of note.split(' ')){
    if(g.measureText(line+' '+word).width>940){put(line,60,y);line='';y+=42}
    line+=(line?' ':'')+word;
   }
   put(line,60,y);put('SWD 2.9.7    /    Follow PMD for official forecasts and warnings.',60,c.height-50,24,'#3a6471');
   const png=c.toDataURL('image/png'),key=year+'-'+String(isMonth(period)?period:spans[period][0]).padStart(2,'0');
   if(window.Device?.exportSeason)window.Device.exportSeason(png.split(',')[1],kind==='pdf',key);
   else{const a=document.createElement('a');a.download='SWD-'+key+'.png';a.href=png;a.click()}
  }
  function action(v){
   if(v==='year')return years();
   if(v==='versions')return versions();
   if(v==='area')return choose();
   if(v==='months'||v==='seasons')return pickPeriod(v==='months');
   if(v==='basis')return selectBasis();
   if(v==='src')return selectSource();
   if(v.startsWith('src-')){source=v.slice(4);draw();move();return}
   if(v==='current'){setYear(available()[0]);change(15);return}

   if(['copy','png','pdf'].includes(v))return publish(v);
   if(v==='reload')return start();
   if(/^\d+$/.test(v))change(+v);
  }
  async function start(){
   root.innerHTML='<div class="loading"><h2>Seasonal forecast</h2><small>Opening regional outlook…</small></div>';
   try{
    const [original,extra,issues,observations,patch,bundled]=await archive();if(closed)return;
    const district=Ix.geometry(original,extra,patch);
    originalEast=original[2];areas=baseAreas=district.areas;temps=district.temperature;province=patch.province;
    book=issues;obs=observations;if(id===0)source='gpcc';
    for(const r of bundled.records)record(r);
    try{
     for(const k of Object.keys(localStorage).filter(k=>k.startsWith('tmd.swdIssue.'))){
      try{record(get(k.slice(4)))}catch{warning='An unreadable saved issue was skipped.'}
     }
    }catch{warning='Device storage is unavailable.'}
    setYear(available()[0]);draw();sync();
    fetch('august-status.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)}).then(r=>r.ok?r.json():null)
     .then(d=>{if(!closed){augustReview=V.readReview(d);if(combined()&&finalDue())draw()}}).catch(()=>{});
   }catch(error){
    if(!closed){console.error('Regional archive',error);root.innerHTML='<div class="rg-card"><h2>Seasonal forecast</h2><p>The saved regional data could not be opened.</p><button data-r="reload">Reload forecast</button></div>'}
   }
  }
  root.onclick=e=>{const b=e.target.closest('button[data-r]');if(b)action(b.dataset.r)};
  start();
  return {choose:()=>choose(),regionName:zone,refresh:update,
   wake:()=>sync(),pause:()=>{},
   exitFull(){
    if(isMonth(period)){change(group(period));return true}
    if(past()){setYear(available()[0]);change(15);return true}
    return false;
   },
   close(){closed=true;controller?.abort();root.onclick=null;root.innerHTML=''}
  };
 }
 return {open,grid,revise,percent};
})();
if(typeof module!=='undefined')module.exports=RegionalSeason;
