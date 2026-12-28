'use strict';
const Systems=(()=>{
 const S=Synoptic,B=Bulletins,A=SystemMap,I=Art.icon,F=Number.isFinite,H=S.H;
 const models=['gfs_seamless','ecmwf_ifs025'],short=['GFS','ECMWF'];
 const cache=new Map();
 let world,latest;
 const regions=[['Selected place'],['Western route',33,57],['Arabian Sea',17,65],['Bay of Bengal',17,89],['South Asia',25,78]];
 const modes=[['rain','Rain'],['pressure','Pressure'],['wind','Wind'],['850','850'],['700','700'],['500','500'],['300','300']];
 const legend={
  rain:['6 h precipitation · mm','0.2','2','5','10','20','40+'],
  pressure:['Mean sea level pressure · 4 hPa contours'],
  wind:['Peak hourly 10 m wind · km/h','10','20','35','50','70','100+']
 };
 const degrees=p=>Math.abs(p.lat).toFixed(1)+'°'+(p.lat<0?'S':'N')+' '+Math.abs(p.lon).toFixed(1)+'°'+(p.lon<0?'W':'E');
 const num=(x,u='',d=0)=>F(x)?Number(x.toFixed(d))+u:'—';
 
 const detailRain=x=>!F(x)?'—':x>0&&x<.1?'&lt;0.1 mm':num(x,' mm',1);
 const name=t=>t.office?(t.name||t.path[0].stage):t.wd?'WD':t.type==='upper'?'Upper trough':t.type==='low'?'Low pressure':'UAC';
 const full=t=>t.office?(t.name||t.office+' track'):t.wd?'Western disturbance (WD)':t.type==='upper'?'Upper-level trough':t.type==='low'?'Surface low pressure':'Upper-air cyclonic circulation';
 function value(p){
  if(!p)return '—';
  if(p.office)return num(p.kt,' kt');
  return p.type==='low'?num(p.localValue??p.p,' hPa',1):num(p.z,' × 10⁻⁵ /s',1);
 }
 function compare(t,other,j){
  if(!t||t.office||!t.points[j]||!other)return null;
  const a=t.points[j],g=other.g;
  const list=other.tracks.filter(b=>b.type===t.type&&!!b.wd===!!t.wd&&b.points[j]&&!!b.points[j].closed===!!a.closed&&b.points[j].at===a.at&&
    (t.type!=='uac'||Math.abs(a.level-b.points[j].level)<=200))
    .map(b=>({t:b,d:S.km(a,b.points[j])})).filter(b=>b.d<Math.max(320,1.55*g.step)).sort((a,b)=>a.d-b.d);
  if(!list.length||list[1]?.d<list[0].d+120)return null;
  return list[0].t;
 }
 // A contemporaneous fix gets priority for a single nearby model low.
 // Never change its coordinates, label, wind, forecast or issue time.
 function paired(entries){
  const pairs=new Map();
  const fixes=entries.filter(e=>e.t.office&&e.p),lows=entries.filter(e=>e.t.type==='low'&&e.p);
  const match=(a,b)=>Math.abs(a.p.at-b.p.at)<=30*60000&&S.km(a.p,b.p)<=240;
  for(const fix of fixes){
   const list=lows.filter(low=>match(fix,low));
   if(list.length!==1)continue;
   const low=list[0];
   const rivals=fixes.filter(a=>match(a,low));
   if(rivals.some(a=>a!==fix&&(a.t.office===fix.t.office||S.km(a.p,fix.p)>140)))continue;
   pairs.set(fix.t,{low:low.t,point:low.p,d:S.km(low.p,fix.p)});
  }
  return pairs;
 }
 function effects(cities,path,at,office){
  const upcoming=path.filter(p=>p.at>=at-3*H&&p.at<=at+72*H);
  if(!upcoming.length)return [];
  const out=[];
  for(const row of cities||[]){
   if(!row)continue;
   const samples=row.filter(p=>p.at>=at&&p.at<=at+72*H&&upcoming.some(q=>Math.abs(p.at-q.at)<=(office?6:3)*H&&S.km(p,q)<(q.type==='upper'?1050:810)));
   const events=samples.filter(p=>p.rain>=1||p.gust>=45||p.wind>=35);
   if(!events.length)continue;
   const score=p=>Math.max(F(p.rain)?p.rain/10:0,F(p.gust)?p.gust/60:0,F(p.wind)?p.wind/45:0);
   const best=events.slice().sort((a,b)=>score(b)-score(a))[0];
   out.push({best,n:score(best),first:events[0]});
  }
  return out.sort((a,b)=>Number(!!b.best.home)-Number(!!a.best.home)||b.n-a.n);
 }
 function open(root,place,tz,esc,fmt){
  let g=S.grid(place),start=0,dt=0,layer='rain',selection,source=0,sets=[null,null],loading=[false,false],error=['',''],progress=[0,0],token;
  let matched=new Map(),issued=null,follow=false,frames=[],chosen=[],positions=[],hit,play=0,region=0,pin,inspected,stamp=0,pointSignal,closed=false;
  const el=k=>root.querySelector('#'+k);
  const time=ms=>fmt(ms,tz,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const clock=ms=>fmt(ms,tz,{hour:'numeric',minute:'2-digit'});
  const span=t=>fmt(t-6*H,tz,{month:'short',day:'numeric'})+' · '+clock(t-6*H)+' – '+(fmt(t-6*H,tz,{day:'numeric'})===fmt(t,tz,{day:'numeric'})?clock(t):time(t));
  const at=()=>start+dt*6*H;
  const dist=(d,t,point)=>t?.office?(d<25?'Within 25 km':'~'+Math.round(d/10)*10+' km'):d<(point?.fine||g.step)?'Within one grid interval':'~'+Math.round(d/(point?.fine?10:50))*(point?.fine?10:50)+' km';
  const gap=(d,p,q)=>p?.fine&&q?.fine?(d<10?'Within 10 km':'~'+Math.round(d/10)*10+' km apart'):d<g.step?'Same grid area':'~'+Math.round(d/50)*50+' km apart';
  const header=()=>region===-1?degrees(g):region===0?place.name:regions[region][0];
  const current=t=>t.office?B.current(t,at(),dt===0):t.points[dt];
  const allPoints=t=>t.office?t.path:t.points.filter(Boolean);
  const firstIndex=t=>t.office?0:t.first;
  const chip=(t,i)=>`<button data-pick="${i}" aria-pressed="${selection===t}" style="--sys:${A.colour(t)}"><i></i><span>${esc(name(t))}<small>${t.office?t.office+' · '+esc((current(t)||t.path[0]).stage):!current(t)?'From +'+t.first*6+' h':t.type==='low'?value(current(t)):t.type==='uac'?current(t).level+' hPa':t.wd?S.grade(current(t))+' rotation':'300–400 hPa'}</small></span></button>`;
  root.innerHTML=`<div class="syshead"><div><div class="tag">WEATHER SYSTEMS</div><h2 id="systitle"></h2></div><button class="sysicon" id="syshome" aria-label="Return to selected place">${I('gps',18)}</button><button class="sysicon" id="sysfull" aria-label="Expand map">${I('expand',18)}</button></div>
   <div class="sysbar"><label>Region<select id="sysregion" aria-label="Map region">${regions.map(([v],i)=>'<option value="'+i+'">'+v+'</option>').join('')}<option value="-1" disabled>Map centre</option></select></label>
   <label>View<select id="sysscale" aria-label="Regional grid size"><option value="340">Wide</option><option value="145">Closer</option></select></label>
   <button id="syscompare"></button></div>
   <div id="sysmodels" hidden></div>
   <div class="sysmodes">${modes.map(([k,n])=>`<button data-field="${k}" aria-label="${F(+k)?k+' hPa wind':n}">${n}</button>`).join('')}</div>
   <div class="sysview">
    <canvas id="sysatlas" width="1440" height="1080" aria-label="Weather systems, forecast tracks and local impact layers"></canvas>
    <span id="sysstamp"></span><small id="sysdistance"></small><span id="sysnorth">N ↑</span>
   </div>
   <div id="syslegend"></div>
   <div id="sysread"></div>
   <div class="systime"><button id="sysplay" aria-label="Play forecast"></button>
   <div><div class="row"><b id="systime"></b><small id="syslead"></small></div>
   <input type="range" id="sysslide" min="0" max="12" value="0" step="1" aria-label="Forecast lead in six-hour steps">
   <div class="row syshours">${[0,2,4,6,8,10,12].map(i=>`<button data-step="${i}">${i?'+'+i*6+'h':'Now'}</button>`).join('')}</div></div></div>
   <div id="sysstatus" role="status"></div>
   <div id="sysprobe"></div>
   <div id="syschoices"></div>
   <div id="sysdetail"></div>
   <div id="sysagency"></div>
   <details class="card syshelp"><summary>How to read the map ${I('down',17)}</summary>
    <p>Tap a system to follow it, or tap the map for a point forecast. Choose Closer for a smaller area. Use the timeline to view six-hour steps. Times use the selected location. Model tracks stop when the data or matching becomes uncertain.</p>
    <p><b>WD</b> is a western disturbance. The model checks the upper-level winds, height pattern, persistence and movement in the westerlies. A cut-off circulation can drift slowly. <b>T</b> marks another upper trough. <b>UAC</b> marks a separate upper-air cyclonic circulation. <b>L</b> marks a surface low.</p>
    <p>The small dot anchors the label to the estimated position. A hollow ring shows an open trough axis. A selected closed centre can use 49 extra model samples at 90 km intervals in Wide or 45 km in Closer. A finer estimate requires both a local minimum and supporting winds. Grid spacing is not an error bound. Positions may shift as new data arrive.</p>
    <p>Weak, moderate and strong refer to SWD’s estimate of rotation at 300–400 hPa. They describe the upper-air flow. They do not measure rainfall or surface winds. Track and intensity can differ between models.</p>
    <p><b>Agency tracks</b> show tropical systems from available IMD or JTWC bulletins. IMD can report lows, depressions, deep depressions and cyclonic storm categories. SWD preserves the issuing agency’s classification. A matching surface low is listed under the advisory when its time and position agree closely. JTWC winds use a different averaging period. Check the time on each advisory point.</p>
    <p>The coloured line follows the selected track. Dashes show later positions. Gold dots show an alternative model where a match exists. A line between points is a visual guide. Slashes mark missing or below-ground grid data.</p>
    <p>Rain colours show precipitation over the six hours ending at the displayed time, including snow water equivalent. Wind colours show peak hourly 10 m wind over that window. Upper-air arrows point downwind at the indicated pressure level. Model fields are coarse and interpolated. Town estimates use separate sample points.</p>
    <p>Model effects show possible weather near a track. A storm can affect places outside the displayed area. Rain has many causes. Consult official local warnings for decisions.</p></details>
   <div class="foot">Open-Meteo · NOAA GFS · ECMWF IFS<br>IMD · JTWC · Natural Earth · GeoNames<br><span id="syszone"></span></div>`;
  const canvas=el('sysatlas');
  const available=()=>!!sets[source]||issued?.all.length;
  const idx=t=>Math.max(0,Math.round((t-start)/(6*H)));
  function pathToText(p,q,t){
   if(!p||!q||p.diffuse||q.diffuse)return 'Uncertain';
   const m=S.movement(p,q);
   if(!m)return 'Uncertain';
   if(!t.office&&m.d<Math.max(p.fine||g.step,q.fine||g.step)*.62)return 'Small shift';
   return m.dir+' · ~'+(m.speed<4?Math.round(m.speed):Math.round(m.speed/5)*5)+' km/h';
  }
  const pending=new WeakSet(),tried=new WeakSet();
  const canImprove=p=>p&&!p.office&&F(p.anchor)&&!p.fine&&!p.diffuse&&Math.abs(p.lat)<=80;
  function positionText(p){
   if(p.office)return 'Advisory fix';
   if(p.diffuse)return 'Broad low · regional estimate';
   if(p.type==='upper'&&!p.closed)return 'Trough axis';
   return p.fine?'Refined centre':'Regional centre';
  }
  function centrePanel(p){
   if(p.office)return '';
   const isAxis=p.type==='upper'&&!p.closed;
   const checking=pending.has(p);
   const button=canImprove(p)&&!checking?'<button data-refine>'+(tried.has(p)?'Retry':'Refine position')+'</button>':'';
   const method=p.diffuse?'Several nearby pressure samples differ by less than 1 hPa. The dot represents the broader low.':isAxis?'The hollow marker follows the bend in the upper flow. An open trough has no unique centre.':
    (p.anchor?p.anchor+' hPa height minimum':'Sea level pressure minimum')+' · '+(p.fine||p.spacing)+' km sampling';
   const shift=p.fine&&p.seed?S.km(p,p.seed):0;
   const extra=p.fine&&shift>=20?'<small>~'+Math.round(shift/10)*10+' km from regional estimate</small>':'';
   const status=p.diffuse?'':checking?'Checking a smaller grid…':!p.fine&&tried.has(p)?'No reliable finer fix. Regional estimate retained.':'';
   return `<div class="sysfix"><div><b>${positionText(p)}</b><small>${method}</small>${extra}${status?'<small>'+status+'</small>':''}</div>${button}</div>`;
  }
  async function improve(t,j,i,requested=false){
   const p=t?.points?.[j],report=sets[i];
   if(closed||!report||!canImprove(p)||pending.has(p)||!requested&&tried.has(p))return;
   const m=S.mesh(p,g),signal=token.signal;
   if(!m)return;
   pending.add(p);tried.add(p);
   const key=start;
   Promise.resolve().then(()=>{if(!closed&&!signal.aborted&&sets[i]===report)draw()});
   let data;
   try{data=await Weather.net('wx',S.fineQuery(m,models[i]),signal)}catch(e){}
   pending.delete(p);
   if(closed||signal.aborted||sets[i]!==report||key!==start)return;
   if(Array.isArray(data)){
    // Keep the regional track geometry for matching. A patch can improve
    // other points only while the same level and centre remain within it.
    for(let k=t.first;k<=t.last;k++){
     const a=t.points[k];
     if(!canImprove(a))continue;
     const c=S.refine(a,m,data,t.points[k-1]);
     if(!c||!g.inside(c))continue;
     if(report.tracks.some(v=>v!==t&&v.type===t.type&&v.points[k]&&S.km(v.points[k],c)<S.km(a.seed,c)+45))continue;
     const limit=t.type==='upper'?760:510;
     if([t.points[k-1],t.points[k+1]].some(q=>q&&S.km(q,c)>limit))continue;
     Object.assign(a,c);
    }
   }
   draw();
  }
  function improveSelection(){
   if(closed||play||!selection||selection.office)return;
   improve(selection,dt,source);
   const alt=compare(selection,sets[1-source],dt);
   if(alt)improve(alt,dt,1-source);
  }
  function trackDetail(t,alt){
   const path=allPoints(t),p=current(t),office=t.office;
   const last=path[path.length-1];
   if(!p&&!office)return `<article class="card syspanel"><div class="tag">${short[source]} · TRACK LIMIT</div>
    <h2>${esc(full(t))}</h2><p>This track is supported from ${time(path[0].at)} to ${time(last.at)}. A gap does not prove weakening or dissipation.</p>
    <button class="action" data-jump="${dt<t.first?t.first:t.last}">Go to nearest supported step</button></article>`;
   const ref=p||path.find(v=>v.at>at())||last;
   const next=path.find(v=>v.at>=ref.at+12*H)||path.find(v=>v.at>ref.at);
   const nearest=path.filter(v=>v.at>=ref.at).sort((a,b)=>S.km(a,place)-S.km(b,place))[0];
   const h=next?Math.round((next.at-ref.at)/H):0;
   const txt=S.trend(ref,next);
   const summary=office?ref.stage+(ref.note?' · '+ref.note:''):t.type==='low'?'Sea level pressure · '+num(ref.s,' hPa',1)+' below its surroundings':t.type==='uac'?ref.level+' hPa · Model rotation':S.grade(ref)+' rotation · 300–400 hPa';
   const row=(a,b)=>`<div><small>${a}</small><b>${b}</b></div>`;
   const state=office?t.office+' ADVISORY'+(t.final?' · FINAL':''):short[source]+' · MODEL ESTIMATE';
   const idText=office?esc(t.name||t.office):esc(full(t));
   const match=alt?.points[dt],pair=matched.get(t);
   const gapKm=pair?(pair.d<10?'within 10 km':'~'+Math.round(pair.d/10)*10+' km away'):'';
   const ahead=alt?Math.min(alt.last,t.last,dt+4):0;
   const other=short[1-source];
   const diff=match&&ahead>dt?S.km(t.points[ahead],alt.points[ahead]):null;
   return `<article class="card syspanel">
    <div class="row"><span class="tag">${state}</span><small>${time(ref.at)}</small></div>
    <h2>${idText}</h2>
    <p>${esc(summary)}</p>
    ${!p?'<div class="sysnote">No agency position at this step. Check the date above.</div>':''}
    <div class="syspairs">
     ${row(office?'Agency position':ref.diffuse?'Low area':t.type==='upper'&&!ref.closed?'Axis point':'Estimated centre',degrees(ref))}${row(office?'Sustained wind':t.type==='low'?'Pressure':'Rotation',value(ref))}
     ${row(next?'Next '+h+' h':'Movement',pathToText(ref,next,t))}${row('Intensity trend',txt)}
    </div>
    ${centrePanel(ref)}
    ${pair?`<div class="sysfix"><div><b>${office} position shown</b><small>${short[source]} surface low · ${gapKm}</small><small>${degrees(pair.point)} · ${time(pair.point.at)}</small></div></div>`:''}
    ${next?`<p class="sysevolve">${time(next.at)} · ${office?esc(next.stage)+' · ':''}${value(next)}${next.note?' · '+esc(next.note):''}</p>`:'<p>The supported track ends here. Later movement is unknown.</p>'}
    <div class="systemnear"><b>${esc(place.name)}</b><span>${dist(S.km(ref,place),t,ref)} from this ${t.type==='upper'&&!ref.closed?'axis point':'centre'}</span><small>Closest remaining sample · ${dist(S.km(nearest,place),t,nearest)} · ${time(nearest.at)}</small></div>
    ${!office&&sets[1-source]?`<div class="sysnote">${match?other+' · '+gap(S.km(ref,match),ref,match)+(F(diff)?'<br>After '+(ahead-dt)*6+' h · '+gap(diff,t.points[ahead],alt.points[ahead]):''):'No clear match in '+other+' for this step.'}</div>`:''}
    <details class="syspath"><summary>Track &amp; intensity · ${path.length} points ${I('down',17)}</summary>
    ${path.map(v=>`<button data-jump="${idx(v.at)}" ${idx(v.at)>12?'disabled':''}><span>${time(v.at)}<small>${degrees(v)}${office?' · '+esc(v.stage):t.type==='uac'?' · '+v.level+' hPa':''}</small></span><b>${value(v)}</b></button>`).join('')}</details>
    ${office?'':'<small class="syscaveat">Model estimates are approximate. Centre movement and local rain can differ.</small>'}
   </article>`;
  }
  function impacts(t){
   const rows=sets[source]?.cities;
   if(!rows)return '';
   const local=rows.find(r=>r?.[0].home)?.[dt];
   const path=t?allPoints(t):[],results=t?effects(rows,path,at(),!!t.office):[];
   const sample=v=>`<button class="sysarea" data-when="${idx(v.at)}" data-city="${rows.findIndex(r=>r?.[0]?.name===v.name)}"><span><b>${esc(v.name)}</b><small>${span(v.at)}</small></span><span><b>${detailRain(v.rain)}</b><small>Gust ${num(v.gust,' km/h')}</small></span></button>`;
   const show=rows.filter(Boolean).length;
   return `<article class="card sysimpact"><div class="row"><h2>Possible effects</h2><small>${short[source]} · 6 h</small></div>
    ${local?'<h3>Selected place · This step</h3>'+sample(local):''}
    ${t?`<h3>Near the track · ${esc(name(t))}</h3>
    ${results.length?results.slice(0,6).map(o=>sample(o.best)).join(''):'<p>No matching signal in the sampled towns for this part of the track. Coverage is limited.</p>'}
    ${results.length>6?'<details class="syspath"><summary>Show '+(results.length-6)+' more places '+I('down',16)+'</summary>'+results.slice(6).map(o=>sample(o.best)).join('')+'</details>':''}`:''}
    <small class="syscaveat">${show} places sampled. ${t?'Each row shows a stronger six-hour window near the remaining path. Proximity cannot establish the cause. ':''}These are regional model estimates. See Forecast for TJ Rain 5.6.</small>
    <details class="syspath"><summary>How places are selected ${I('down',16)}</summary><p>Checks for 1 mm of precipitation, 35 km/h winds or 45 km/h gusts in a six-hour window near a track point. A broad search covers 810 km around lower systems or 1,050 km around upper troughs. Only sampled towns are listed. These thresholds are display filters.</p></details>
   </article>`;
  }
  function agencies(){
   function link(k,text){return `<button data-advisory="${k}">${text}${I('external',13)}</button>`}
   const summary=(key,label)=>{
    const list=issued?.[key];
    const shown=list?.filter(t=>t.path.some(p=>g.inside(p)));
    const text=!issued?'Checking…':!list?'Feed unavailable or stale':shown.length?shown.length+' in view':'No recent track in view';
    return `<div class="pair"><span>${label}</span><strong>${text}</strong></div>`;
   };
   const rows=(issued?.all||[]).filter(t=>t.path.some(p=>g.inside(p)));
   return `<article class="card sysimpact"><h2>Tropical bulletins</h2>
   ${summary('imd','IMD · North Indian Ocean')}${summary('jtwc','JTWC')}
   ${rows.map(t=>`<button class="sysarea" data-pick="${chosen.indexOf(t)}"><span><b>${esc(t.name||t.office)} · ${esc(t.path[0].stage)}</b><small>${t.office} · ${time(t.at)}${t.final?' · Final':''}</small></span><b>${value(t.path[0])}</b></button>`).join('')}
   <p>Coverage varies by agency. Missing tracks do not rule out storms. Follow local official warnings.</p>
   <div class="syslinks">${link('pmd','PMD')}${link('imd','IMD')}${link('jtwc','JTWC')}</div></article>`;
  }
  function probe(){
   if(!pin){el('sysprobe').innerHTML='';return}
   const x=inspected?.[dt];
   el('sysprobe').innerHTML=`<article class="card syspin"><div class="row"><b>${esc(pin.name||'Map point')}</b><button data-unpin aria-label="Close point">${I('close',17)}</button></div>
    <small>${degrees(pin)} · ${short[source]}</small>
    ${x?`<p>${span(x.at)}</p><div class="trio"><div>Precip.<b>${detailRain(x.rain)}</b></div><div>Wind<b>${num(x.wind,' km/h')}</b></div><div>Gust<b>${num(x.gust,' km/h')}</b></div></div>`:'<p>'+(inspected===null?'Point forecast unavailable':'Checking point…')+'</p>'}
    <button class="source" data-centre>Centre a closer view here ${I('arrow',17)}</button></article>`;
  }
  function setPlay(on){
   if(play){clearInterval(play);play=0}
   if(on)play=setInterval(()=>jump((dt+1)%S.T,true),1750);
   el('sysplay').innerHTML=I(play?'pause':'play',18,play?'none':'currentColor');
   el('sysplay').setAttribute('aria-label',play?'Pause forecast':'Play forecast');
  }
  function draw(){
   if(closed)return;
   const report=sets[source],other=sets[1-source];
   frames=report?.frames||[];
   const agency=(issued?.all||[]).filter(t=>t.path.some(p=>g.inside(p)));
   const tracks=report?.tracks||[];
   const visible=tracks.filter(t=>current(t)).sort((a,b)=>b.rank-a.rank);
   const upcoming=tracks.filter(t=>t.first>dt).sort((a,b)=>Number(b.wd)-Number(a.wd)||a.first-b.first);
   chosen=[...agency,...visible,...upcoming];
   if(selection&&!agency.includes(selection)&&!tracks.includes(selection))selection=null;
   if(!selection){selection=agency[0]||visible[0]||null;follow=false}
   if(selection&&!chosen.includes(selection))chosen.push(selection);
   positions=chosen.map(t=>({t,p:current(t)})).filter(a=>a.p);
   matched=paired(positions);
   if(matched.size){
    const shadowed=new Set();
    for(const [fix,link] of matched){
     shadowed.add(link.low);
     if(selection===link.low)selection=fix;
    }
    chosen=chosen.filter(t=>!shadowed.has(t));
    positions=positions.filter(u=>!shadowed.has(u.t));
   }
   const alt=compare(selection,other,dt);
   hit=A.draw(canvas,{g,earth:world,frame:frames[dt],mode:layer,place,entries:positions,selected:selection,alternate:alt,pin,time:at()});
   el('systitle').textContent=header();
   el('sysregion').value=String(region);
   el('sysscale').value=g.step;
   el('syscompare').textContent=loading[1-source]?'Loading…':other?'Hide '+short[1-source]:'Compare '+short[1-source];
   el('syscompare').disabled=loading[1-source]||loading[source];
   el('sysmodels').hidden=!other;
   el('sysmodels').innerHTML=other?short.map((label,i)=>`<button data-model="${i}" aria-pressed="${i===source}">${label}</button>`).join(''):'';
   for(const b of root.querySelectorAll('[data-field]'))b.setAttribute('aria-pressed',String(layer===b.dataset.field));
   el('sysstamp').textContent=report?short[source]+' · '+(dt?'+'+dt*6+' h':'Base hour'):loading[source]?'Loading '+short[source]+'…':'No model field';
   const selectedPoint=selection?current(selection):null;
   el('sysdistance').textContent=selectedPoint?.office?selectedPoint.office+' · Dated fix':selectedPoint?.fine?'Centre · '+selectedPoint.fine+' km samples':g.step+' km grid';
   el('systime').textContent=time(at());
   el('syslead').textContent=dt?'+'+(dt*6)+' h':'Base hour';
   el('sysslide').value=dt;
   el('sysplay').disabled=el('sysslide').disabled=!available();
   for(const b of root.querySelectorAll('[data-step]')){b.disabled=!available();b.setAttribute('aria-pressed',String(+b.dataset.step===dt))}
   const about=el('sysread'),s0=selection?current(selection):null;
   if(selection&&s0){
    const path=allPoints(selection),s1=path.find(v=>v.at>=s0.at+12*H)||path.find(v=>v.at>s0.at),d=S.trend(s0,s1);
    about.innerHTML=`<button data-report style="--sys:${A.colour(selection)}">
      <span><b>${esc(selection.office?selection.office+' · '+s0.stage:name(selection))}</b>
      <small>${selection.office?time(s0.at):selection.wd?S.grade(s0)+' rotation':selection.type==='low'?value(s0):selection.type==='upper'?'300–400 hPa':s0.level+' hPa'}</small></span>
      <span><b>${d}</b><small>${s1?'Next '+Math.round((s1.at-s0.at)/H)+' h · '+pathToText(s0,s1,selection):'No later point'}</small></span>${I('down',14)}
    </button>`;
   }else about.innerHTML=selection?'<div class="sysnote">No matching position at this step. Choose another track or time.</div>':'';
   const key=legend[layer]||[layer+' hPa · Arrows point downwind'];
   el('syslegend').innerHTML=`<small>${key[0]}</small>${key.length>1?`<div class="sysscale ${layer}">${key.slice(1).map(x=>'<span>'+x+'</span>').join('')}</div>`:''}`;
   let s=[];
   if(loading[source])s.push('Sampling '+short[source]+' grid · '+progress[source]+' of 5 sections…');
   if(loading[1-source])s.push('Comparing '+short[1-source]+' · '+progress[1-source]+' of 5 sections…');
   if(report&&report.count<221)s.push('Partial grid · '+report.count+' of 221 points. Missing data can shorten a track.');
   if(report&&!report.cities)s.push('Town forecasts unavailable. Tap the map to check another point.');
   if(error[source])s.push(error[source]);
   if(error[1-source])s.push(error[1-source]);
   if(!s.length)s.push('Tap a centre to follow it, or tap the map for a local estimate.');
   el('sysstatus').innerHTML=s.map(esc).join('<br>')+(!report&&!loading[source]?'<button data-reload>Retry</button>':'');
   el('sysstatus').className=loading.some(Boolean)?'sysbusy':'';
   probe();
   let pos=el('syschoices').querySelector('.sysstrip')?.scrollLeft||0;
   el('syschoices').innerHTML=chosen.length?`<div class="row"><h3>Tracks in view</h3><small>${alt?'Dotted · '+short[1-source]:'Dashed · Forecast'}</small></div>
    <div class="sysstrip">${chosen.map(chip).join('')}</div>`:'';
   if(chosen.length)el('syschoices').querySelector('.sysstrip').scrollLeft=pos;
   const old=el('sysdetail').querySelector('.syspanel .syspath')?.open;
   let content='';
   if(selection)content=trackDetail(selection,alt);
   else if(report)content=`<article class="card sysimpact"><h2>No supported track at this step</h2><p>${upcoming.length?'Tap a later track above to see when it develops.':'This model shows no persistent centre meeting the tracking criteria here. Rain may still occur.'}</p></article>`;
   el('sysdetail').innerHTML=content+impacts(selection);
   const fold=el('sysdetail').querySelector('.syspanel .syspath');if(old&&fold)fold.open=true;
   el('sysagency').innerHTML=agencies();
   el('syszone').textContent=tz.replace(/_/g,' ')+' · Model base '+time(start);
  }
  function select(t){
   if(!t)return;
   setPlay(false);selection=t;follow=true;
   if(!current(t))dt=firstIndex(t);
   pin=null;pointSignal?.abort();
   draw();reveal();improveSelection();
  }
  function reveal(){
   const a=el('syschoices').querySelector('[aria-pressed=true]'),strip=el('syschoices').querySelector('.sysstrip');
   if(a)strip.scrollLeft=a.offsetLeft-(strip.clientWidth-a.clientWidth)/2;
  }
  function jump(n,auto=false){
   if(!auto)setPlay(false);
   dt=Math.max(0,Math.min(12,n));
   if(selection&&!selection.office&&!current(selection)&&!follow)selection=null;
   draw();reveal();
  }
  function chooseModel(i){
   if(!sets[i]||source===i)return;
   if(!selection?.office)selection=compare(selection,sets[i],dt);
   source=i;setPlay(false);pin=null;pointSignal?.abort();draw();reveal();improveSelection();
  }
  function expand(on){
   root.classList.toggle('enlarged',on);document.documentElement.classList.toggle('sysopen',on);
   el('sysfull').innerHTML=I(on?'collapse':'expand',18);
   el('sysfull').setAttribute('aria-label',on?'Exit expanded view':'Expand map');
   if(on)root.scrollTop=0;
  }
  function exitFull(){if(!root.classList.contains('enlarged'))return false;expand(false);return true}
  async function inspect(p,row){
   setPlay(false);pointSignal?.abort();
   const request=pointSignal=new AbortController();
   pin=p;inspected=row;draw();
   if(row)return;
   let data;
   try{
    const raw=await Weather.net('wx',S.query([p],models[source],true),request.signal);
    data=S.decode(Array.isArray(raw)?raw[0]:raw,p,start,true);
   }catch(e){}
   if(request.signal.aborted||closed)return;
   inspected=data||null;probe();
  }
  async function loadModel(i,force=false){
   if(loading[i]||closed)return;
   const signal=token.signal,grid=g,when=start;
   const id=[grid.lat.toFixed(4),grid.lon.toFixed(4),grid.step,i,when,Weather.key(place)].join(':');
   if(!force&&cache.has(id)){sets[i]=cache.get(id);draw();improveSelection();return}
   loading[i]=true;progress[i]=0;error[i]='';draw();
   const response=Array(S.N*S.M).fill(null);
   const nodes=S.places(grid,place,world),model=models[i];
   const cities=nodes.length?Weather.net('wx',S.query(nodes,model,true),signal).catch(()=>null):Promise.resolve(null);
   const read=async n=>{
    const cells=grid.nodes.slice(n,n+51);
    try{
     const array=await Weather.net('wx',S.query(cells,model),signal);
     if(Array.isArray(array)&&array.length===cells.length)array.forEach((p,j)=>response[n+j]=p);
    }catch(e){}
    if(!signal.aborted){progress[i]++;draw()}
   };
   // Bound simultaneous requests. A missing segment leaves a real gap.
   const jobs=[0,51,102,153,204];
   const work=async()=>{while(jobs.length&&!signal.aborted)await read(jobs.shift())};
   await Promise.all([work(),work(),work()]);
   const city=await cities;
   if(signal.aborted||closed)return;
   try{
    const batch=S.build(response,grid,when);
    if(city){
     const data=Array.isArray(city)?city:[city];
     const rows=nodes.map((p,k)=>S.decode(data[k],p,when,true));
     if(rows.some(Boolean))batch.cities=rows;
    }
    sets[i]=batch;
    if(batch.count===grid.nodes.length&&batch.cities){
     cache.set(id,batch);
     if(cache.size>4)cache.delete(cache.keys().next().value);
    }
   }catch(e){error[i]=short[i]+' regional data incomplete. Try another model or refresh later.'}
   loading[i]=false;
   if(!sets[source]&&sets[1-source])source=1-source;
   draw();improveSelection();
  }
  async function reload(force=false){
   setPlay(false);token?.abort();pointSignal?.abort();pin=null;selection=null;
   follow=false;const control=token=new AbortController();
   start=Math.floor(Date.now()/H)*H;stamp=Date.now();dt=0;
   sets=[null,null];loading=[false,false];error=['',''];progress=[0,0];
   issued=null;draw();
   if(!world)try{world=await (await fetch('earth.json')).json()}catch(e){}
   if(control.signal.aborted)return;
   if(latest&&Date.now()-latest.checked<10*60000&&!force)issued=latest;
   else B.load(control.signal).then(data=>{
    if(control.signal.aborted||closed)return;
    issued={...data,checked:Date.now()};if(issued.imd&&issued.jtwc)latest=issued;
    if(!follow&&issued.all.some(t=>t.path.some(p=>g.inside(p))))selection=null;
    draw();
   });
   loadModel(source,force);
  }
  function reset(center,n,r){
   region=r;g=S.grid(center,n);reload();
  }
  function top(){
   if(root.classList.contains('enlarged'))root.scrollTo(0,0);
   else window.scrollTo(0,0);
  }
  el('sysslide').oninput=e=>jump(+e.target.value);
  el('sysregion').onchange=e=>{
   const n=+e.target.value;
   if(n>=0)reset(n===0?place:{lat:regions[n][1],lon:regions[n][2]},340,n);
  };
  el('sysscale').onchange=e=>reset(region===0?place:g,+e.target.value,region);
  el('sysfull').onclick=()=>{if(!exitFull())expand(true)};
  el('syshome').onclick=()=>reset(place,340,0);
  el('syscompare').onclick=()=>{
   if(sets[1-source]){sets[1-source]=null;draw();return}
   loadModel(1-source);
  };
  el('sysplay').onclick=()=>{
   if(play)return setPlay(false);
   jump((dt+1)%S.T);setPlay(true);
  };
  canvas.onclick=e=>{
   const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
   const t=hit?.(x,y);
   if(t)select(t);else inspect(g.point(x*16,y*12));
  };
  function click(e){
   const btn=e.target.closest('button');if(!btn)return;
   const d=btn.dataset;
   if('report' in d){setPlay(false);el('sysdetail').scrollIntoView({block:'start'});return}
   if('pick' in d){const fromAgency=btn.closest('#sysagency');select(chosen[+d.pick]);if(fromAgency)top()}
   if('step' in d)jump(+d.step);
   if('jump' in d){jump(+d.jump);top()}
   if('model' in d)chooseModel(+d.model);
   if('field' in d){layer=d.field;draw()}
   if('reload' in d)reload(true);
   if('refine' in d){setPlay(false);improve(selection,dt,source,true)}
   if('unpin' in d){pin=null;pointSignal?.abort();draw()}
   if('centre' in d&&pin){reset(pin,145,-1);top()}
   if('city' in d){
    const row=sets[source]?.cities?.[+d.city];
    if(row){if('when' in d)jump(+d.when);inspect(row[0],row);top()}
   }
   if('advisory' in d)window.Device?.advisory?.(d.advisory);
  }
  root.addEventListener('click',click);
  reload();
  return {exitFull,refresh:()=>reload(true),pause:()=>setPlay(false),setZone:v=>{if(tz!==v){tz=v;draw()}},
   wake:()=>{if(Date.now()-stamp>=30*60000)reload(true)},
   close:()=>{setPlay(false);exitFull();closed=true;token?.abort();pointSignal?.abort();root.removeEventListener('click',click);root.innerHTML=''}};
 }
 return {open,compare,effects,paired};
})();
