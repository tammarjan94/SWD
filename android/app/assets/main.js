'use strict';
(()=>{
 const W=Weather,{icon:I,condition,glyph,logo,sky}=Art;
 const escape=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 const placeText=t=>escape(t).replace(/The village/g,'This location').replace(/the village/g,'this location').replace(/village dry/g,'locally dry');
 const get=k=>{try{return JSON.parse(localStorage.getItem('tmd.'+k))}catch(e){return null}};
 const save=(k,v)=>{try{localStorage.setItem('tmd.'+k,JSON.stringify(v))}catch(e){}};
 const number=(v,unit='',d=0)=>ok(v)?(d?+v.toFixed(d):Math.round(v))+unit:'—';
 const temp=v=>number(v,'°'),speed=v=>number(v,' km/h'),mm=v=>ok(v)?(v>0&&v<.1?'&lt;0.1':+v.toFixed(1))+' mm':'—';
 const bearing=d=>ok(d)?['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(d/22.5)%16]:'';
 const fmtTime=(ms,tz,opts={hour:'numeric',minute:'2-digit'})=>ok(ms)?new Intl.DateTimeFormat('en-US',{...opts,timeZone:tz}).format(ms).replace(/\u202f/g,' '):'—';
 const smallTime=(ms,tz)=>fmtTime(ms,tz).replace(':00 ',' ');
 const calendar=(ms,tz)=>fmtTime(ms,tz,{weekday:'short',month:'short',day:'numeric'});
 const coordinates=p=>Math.abs(p.lat).toFixed(4)+'° '+(p.lat<0?'S':'N')+' · '+Math.abs(p.lon).toFixed(4)+'° '+(p.lon<0?'W':'E');
 const cached=get('place');
 let place=W.valid(cached)?cached:W.home;
 const saved=get('saved');let fav=Array.isArray(saved)?saved.filter(W.valid).slice(0,20):[];
 let tab='now',data=null,f=null,busy=false,problem='',loading=null,attempt=0,popup='',origin=null,openSearch=null,ticket=0;
 let satellite=null;
 const zone=()=>data?.tz||W.zone(place.tz);
 const id=(q)=>document.getElementById(q);
 const by=(q,fn)=>id(q).onclick=fn;
 const ui=Panels({esc:escape,time:fmtTime,stamp:calendar,number,mm,speed,temp,bearing,line,location:()=>place,tz:zone});
 let theme=get('theme')||'dark',motion=get('motion')!==false,period=1;
 const prefers=matchMedia('(prefers-color-scheme: light)');
 let reports={},secondary,trackSignal,scanAt=0,activeTrack=false;
 function style(){
  const light=theme==='light'||theme==='auto'&&(window.Device?.systemLight?.()??prefers.matches);
  document.documentElement.classList.toggle('light',light);
  document.documentElement.classList.toggle('still',!motion);
  window.Device?.theme?.(light);
 }
 prefers.addListener(style);
 function snapshot(){
  const block=f?.q?.scene56?.blocks?.find(b=>Date.now()>=data.start+b.i*HO&&Date.now()<data.start+(b.i+3)*HO),x=reports.scan;
  const rain=!!f?.q?.wet&&!!block&&['rain','thunder','lightStorm','heavyStorm'].includes(block.kind);
  const message={lat:place.lat,lon:place.lon,zone:zone(),headline:f?'5.6 · '+head56(f.q.scene56.kind).replace(/village dry/g,'locally dry'):'',forecastAt:f?data.stamp:0,wx:data?.wx?.current,air:reports.air?.current,scan:x?{...x,history:undefined,tracks:x.tracks.slice(0,2).map(t=>({...t,runs:undefined}))}:x,dust:!!block?.dust,wind:ok(block?.gust)&&block.gust>=60,rain};
  window.Device?.snapshot?.(JSON.stringify(message));
 }
 function repaint(section){
  if(tab==='map'){satellite?.setScan?.(reports.scan);return}
  if(tab==='now'&&id(section)){id(section).innerHTML=section==='brief'?ui.brief(reports.scan):ui.air(reports.air);return}
  if(tab==='storm'&&section==='brief'||tab==='hours'&&period!==1&&section==='long')draw();
 }
 async function track(force=false){
  if(activeTrack&&!force)return;
  if(!force&&Date.now()>=scanAt&&Date.now()-scanAt<300000)return;
  trackSignal?.abort();const token=trackSignal=new AbortController();
  scanAt=Date.now();activeTrack=true;
  if(tab==='storm')satellite?.setScan?.(reports.scan,true);
  renderHeader();
  // The tracker has its own timeout and its own endpoint. It never touches the forecast loader.
  const timeout=setTimeout(()=>token.abort(),52000);
  const query=new URLSearchParams({latitude:place.lat,longitude:place.lon});
  let r=null;
  try{
   const response=await fetch('/net/track?'+query,{signal:token.signal,cache:'no-store'});
   if(response.ok)r=await response.json();
  }catch(e){}finally{clearTimeout(timeout)}
  if(token!==trackSignal)return;
  activeTrack=false;
  const fresh=r&&Array.isArray(r.tracks)&&Math.abs(r.lat-place.lat)<.00001&&Math.abs(r.lon-place.lon)<.00001?r:null;
  const prev=reports.scan;
  if(prev?.history?.length&&(!fresh?.at||fresh.at<prev.at)&&Date.now()-prev.at<3*3600000){
   reports.scan={...prev,retained:true,light:fresh?.light||null};
  }else reports.scan=fresh;
  snapshot();renderHeader();repaint('brief');
 }
 function extra(){
  secondary?.abort();const tok=secondary=new AbortController();
  const point={latitude:place.lat,longitude:place.lon,timeformat:'unixtime'};
  W.net('air',{...point,current:'us_aqi,pm2_5,pm10,dust'},tok.signal).catch(()=>null).then(r=>{
    if(secondary===tok){reports.air=r;snapshot();repaint('air')}
  });
  W.net('wx',{...point,forecast_days:14,timezone:'auto',daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset,uv_index_max'},tok.signal).catch(()=>null).then(r=>{
   if(secondary===tok){reports.long=r;repaint('long')}
  });
  track();
 }
 function choosePeriod(){
  return ui.nav('period',[[1,'24 hours'],[7,'7 days'],[14,'14 days']],period)+(period===1?forecastPage():ui.extended(reports.long,period));
 }
 function renderHeader(){
  const regional=tab==='seasons',label=regional?(satellite?.regionName?.()||'Overall Sindh'):place.name;
  document.documentElement.classList.toggle('areaView',regional);
  id('choose').innerHTML=I('pin',17)+'<span>'+escape(label)+'</span>'+I('down',15);
  id('choose').setAttribute('aria-label',label+(regional?'. Change region':'. Change location'));
  id('refresh').setAttribute('aria-label',regional?'Forecast updates':'Refresh');
  const waiting=tab==='storm'?activeTrack:tab==='seasons'||tab==='earth'||tab==='map'||tab==='systems'||tab==='more'?false:busy;
  id('refresh').classList.toggle('spin',waiting);id('refresh').disabled=waiting;id('refresh').style.visibility=tab==='more'?'hidden':'visible';
  for(const v of document.querySelectorAll('[data-tab]'))v.setAttribute('aria-current',(tab===v.dataset.tab||tab==='systems'&&v.dataset.tab==='map')?'page':'false');
  id('info').innerHTML=tab==='seasons'||tab==='earth'||tab==='map'||tab==='systems'||tab==='more'||tab==='storm'||tab==='hours'&&period!==1?'':problem?`<div class="warning">${escape(problem)} <button id="retry">Retry</button></div>`:'';
  if(id('retry'))by('retry',refresh);
 }
 function cachedFor(p){
  const x=get('last');
  if(x&&W.valid(x.p)&&W.key(x.p)===W.key(p)&&Date.now()-x.stamp>=0&&Date.now()-x.stamp<6*HO&&x.packet?.url)return x;
  return null;
 }
 function activate(p){
  trackSignal?.abort();secondary?.abort();reports={};scanAt=0;activeTrack=false;
  place=p;save('place',p);window.Device?.select?.(JSON.stringify(p));
  if(satellite){satellite.close();satellite=null}
  data=cachedFor(p);f=null;
  if(data){try{f=liveClassic(data.packet)}catch(e){data=null}}
  problem=data?'Showing saved data while updating.':'';
  loading?.abort();busy=false;
  go(['earth','seasons','storm'].includes(tab)?tab:'now');refresh();
 }
 async function refresh(){
  if(busy)return;
  const c=loading=new AbortController();
  busy=true;attempt=Date.now();
  if(!data)problem='';
  draw();
  try{
   const pendingLoad=W.load(place,c.signal,part=>{
    if(c===loading&&!f&&part.wx){data=part;draw()}
   });
   extra();const result=await pendingLoad;
   if(c!==loading)return;
   const forecast=liveClassic(result.packet);
   if(forecast){
    f=forecast;data=result;
    problem=data.wx?.current?'':'Current conditions unavailable. Showing the forecast.';
    save('last',result);
   }else if(result.wx?.current){
    data=result;f=null;problem='Rain forecast unavailable. Current conditions only.';
   }else throw Error('No data');
  }catch(e){
   if(c!==loading)return;
   if(data&&(Date.now()-data.stamp>=6*HO||Date.now()<data.stamp)){data=null;f=null}
   problem=data?'Update failed. Showing saved data from '+calendar(data.stamp,zone())+' at '+fmtTime(data.stamp,zone())+'.':'Weather unavailable. Check your connection.';
  }finally{
   if(c===loading){busy=false;snapshot();draw()}
  }
 }
 function go(next){
  const fromStorm=tab==='storm';
  if((next!==tab||!['earth','map','systems','seasons','storm'].includes(next))&&satellite){satellite.close();satellite=null}
  if(next==='hours'&&tab!=='hours')period=1;
  tab=next;
  if(tab==='storm')track();
  id('mapswitch').hidden=!['map','systems'].includes(tab);
  for(const btn of id('mapswitch').children)btn.setAttribute('aria-pressed',String(btn.hasAttribute('data-map')?tab==='map':tab==='systems'));
  for(const k of ['now','hours','storm','map','systems','earth','more','seasons'])id(k).hidden=k!==tab;
  draw();
  if(tab==='storm'&&!satellite)satellite=StormView.open(id('storm'),place,{escape,activate,zone,fmtTime,ui,motion},reports.scan,activeTrack);
  if(tab==='seasons'&&!satellite)satellite=Seasons.open(id('seasons'),place,{escape,get,save,go,sheet,dismiss,renderHeader});
  if(tab==='earth'&&!satellite)satellite=Earth.open(id('earth'),place,{sheet,dismiss,escape,coordinates,get,save});
  if(tab==='systems'&&!satellite)satellite=Systems.open(id('systems'),place,zone(),escape,fmtTime);
  if(tab==='map'&&!satellite)satellite=Satellite.open(id('map'),place,zone(),escape,fmtTime,reports.scan,fromStorm);
  window.scrollTo(0,0);
 }
 function empty(label){
  return busy?`<div class="loading"><div class="orb">${I('cloud',38)}</div><strong>${label}</strong><small>${escape(place.name)} · Temperature, wind &amp; rain</small></div>`:
  `<article class="card empty">${I('cloud',36)}<h2>${label}</h2><p>Try again when the weather feeds are available. You can also choose another place.</p><button class="action" data-search>${I('search')} Find a place</button></article>`;
 }
 function detail(k,label,value,sub=''){return `<div class="metric"><div>${I(k,16)}${label}</div><b>${value}</b>${sub?'<small>'+sub+'</small>':''}</div>`}
 function line(a,b){return `<div class="pair"><span>${a}</span><strong>${b}</strong></div>`}
 function hourRows(){
  const wx=data?.wx,h=wx?.hourly;
  const tz=zone(),start=data?.start;
  if(!h?.time?.length)return [];
  return h.time.map((s,i)=>{
   const ms=s*1000,offset=Math.floor((ms-start)/HO);
   if(ms<start||offset>=24)return null;
   const block=f?.q.scene56.blocks[Math.floor(offset/3)],day=h.is_day?.[i]!==0;
   // Hourly temperature, cloud cover and wind are context. All future rain signals come from 5.6.
   const cover=h.cloud_cover?.[i];
   const hint=ok(cover)?cover<=15?'clear':cover<=78?'part':'cloud':'none';
   return {ms,label:smallTime(ms,tz),day,block,cover,t:h.temperature_2m?.[i],wind:h.wind_speed_10m?.[i],dir:h.wind_direction_10m?.[i],uv:h.uv_index?.[i],dew:h.dew_point_2m?.[i],vis:h.visibility?.[i],type:hint};
  }).filter(Boolean);
 }
 function hourly(rows){
  if(!rows.length)return '';
  return `<div class="title"><h2>Hourly</h2><button data-next>Next 24 hours ${I('arrow',16)}</button></div>
  <div class="scroller">${rows.map((r,i)=>`<button data-hour="${i}" class="hour ${!i?'active':''}"><small>${r.label}</small>${glyph(r.type,r.day,33)}<b>${temp(r.t)}</b><span>${I('wind',13)}${number(r.wind)}</span></button>`).join('')}</div>
  <div class="under">Cloud cover · Temperature °C · Wind km/h</div>`;
 }
 function hourSheet(index){
  const r=hourRows()[index];if(!r)return;
  const b=r.block,title=calendar(r.ms,zone())+' · '+r.label;
  sheet(title,`<div class="about">
   <div class="tag">${escape(place.name)} · HOURLY</div>
   <div class="outhead">${glyph(r.type,r.day,50)}<h2>${temp(r.t)}C</h2></div>
   ${line('Wind',speed(r.wind)+' '+bearing(r.dir))}
   ${line('Cloud cover',number(r.cover,'%'))}
   ${line('Dew point',temp(r.dew))}
   ${line('Visibility',number(ok(r.vis)?r.vis/1000:null,' km',1))}
   ${line('UV index',number(r.uv,'',1))}
   ${b?`<article class="card window"><div class="tag">SWD · ${timing()(b.i)}</div><div class="outhead">${glyph(b.kind,r.day,34)}<h2>${placeText(head56(b.kind))}</h2></div><p>${placeText(guide56[b.kind][1])}</p><small>Rain guidance covers the full three-hour window.</small></article>`:''}
  </div>`);
 }
 function timing(){
  const tz=zone(),at=i=>data.start+i*HO,clk=i=>smallTime(at(i),tz);
  return (i,n=3)=>clk(i)+' – '+clk(i+n);
 }
 function outlook(){
  if(!f)return `<article class="card"><div class="tag">SWD · 24-HOUR OUTLOOK</div><p>${busy?'Comparing local and nearby forecasts…':'Rain guidance is unavailable for this refresh.'}</p></article>`;
  const q=f.q,x=q.scene56,k=x.kind,main=x.hazard?.i??x.turn?.i??(ok(q.peak)?q.peak:q.near54?.i);
  const span=timing(),primary=ok(main)?`<div class="focus">${I('time',16)} ${fmtTime(data.start+main*HO,zone(),{weekday:'short'})} · ${span(main)}</div>`:'';
  return `<button class="card outlook" data-next>
  <div class="row"><div class="tag"><i></i> SWD · NEXT 24 HOURS</div><span class="more">Details ${I('right',15)}</span></div>
  <div class="outhead">${glyph(k,true,45)}<div><h2>${placeText(head56(k))}</h2>${primary}</div></div>
  ${k==='dust'?'<p class="callout">Based on dry air and gusts. Airborne dust is unconfirmed.</p>':''}
  <div class="trio"><div>Local rain<b>${escape(f.summary[0][1])}</b></div><div>Thunder<b>${escape(x.thunder)}</b></div><div>Peak gust<b>${speed(x.peakWind)}</b></div></div></button>`;
 }
 function nowPage(){
  if(!data)return empty(busy?'Getting your weather':'No current data')+'<div id="brief">'+ui.brief(reports.scan)+'</div>'+'<div id="air">'+ui.air(reports.air)+'</div>';
  const c=data.wx?.current,h=data.wx?.hourly,d=data.wx?.daily,tz=zone();
  let i=h?.time?.findIndex(s=>s*1000>data.stamp)??-1;i=i>0?i-1:0;
  let j=d?.time?.findIndex(s=>s*1000>data.stamp)??-1;j=j>0?j-1:0;
  const day=c?.is_day!==0,[name,kind]=condition(c?.weather_code,day),dt=ok(c?.time)?c.time*1000:data.stamp;
  const hero=c?`<div class="hero">${sky(kind,day)}<div class="herotext">
  <div class="when">${calendar(dt,tz)} &nbsp;·&nbsp; ${fmtTime(dt,tz)}</div>
  <div class="degree">${temp(c.temperature_2m)}<sup>C</sup></div>
  <h1>${escape(name)}</h1>
  <div class="feels">Feels like ${temp(c.apparent_temperature)} &nbsp; · &nbsp; ↑ ${temp(d?.temperature_2m_max?.[j])} &nbsp; ↓ ${temp(d?.temperature_2m_min?.[j])}</div></div></div>
  <div class="quick">${detail('wind','Wind',speed(c.wind_speed_10m),bearing(c.wind_direction_10m)+' '+number(c.wind_direction_10m,'°'))}${detail('drop','Humidity',number(c.relative_humidity_2m,'%'),'Dew '+temp(h?.dew_point_2m?.[i]))}${detail('cloud','Clouds',number(c.cloud_cover,'%'),'Cover')}</div>`:'';
  const more=c?`<div class="title"><h2>Conditions</h2><span>Local time</span></div><article class="card grid">
  ${detail('wind','Gusts',speed(c.wind_gusts_10m))}
  ${detail('eye','Visibility',number(ok(h?.visibility?.[i])?h.visibility[i]/1000:null,' km',1))}
  ${detail('gauge','Sea level pressure',number(c.pressure_msl,' hPa'))}
  ${detail('sun','UV index',number(h?.uv_index?.[i],'',1))}
  ${detail('temp','Dew point',temp(h?.dew_point_2m?.[i]))}
  ${detail('compass','Wind from',bearing(c.wind_direction_10m)+' '+number(c.wind_direction_10m,'°'))}
  </article>`:'';
  return hero+outlook()+'<div id="brief">'+ui.brief(reports.scan)+'</div>'+hourly(hourRows())+`<button data-map class="maplink">${I('layers',26)}<div><b>Satellite map</b><small>Clouds, rain &amp; lightning</small></div>${I('right',18)}</button>
  <button data-systems class="maplink systemlink">${I('systems',26)}<div><b>Weather systems</b><small>WD, lows &amp; cyclones · 72 hours</small></div>${I('right',18)}</button>`+more+'<div id="air">'+ui.air(reports.air)+'</div>'+ui.skycard(data.wx)+footer();
 }
 function footer(){
  return `<div class="foot">${escape(place.name)} · ${escape(zone().replace(/_/g,' '))}<br>${coordinates(place)}<br>${busy?'Updating…':'Updated '+fmtTime(data.stamp,zone())} · <button data-about>Data sources &amp; privacy</button></div>`;
 }
 function forecastPage(){
  if(!f)return empty(busy?'Checking rain signals':'Forecast unavailable')+(data?hourly(hourRows()):'');
  const q=f.q,x=q.scene56,tz=zone(),span=timing(),count=f.totals.filter(ok).length,rows=hourRows();
  const summary=summary56(q,{span});
  const text=placeText(guide56[x.kind][1]);
  const blocks=x.blocks.map((b,index)=>{
   const at=data.start+b.i*HO,day=rows.find(r=>r.ms>=at)?.day??true;
   const list=rows.filter(r=>r.ms>=at&&r.ms<at+3*HO);
   const peak=ok(q.peak)&&q.peak===b.i;
   const side=ok(b.dir)&&dirs[b.dir]?dirs[b.dir]:null;
   return `<details class="block ${peak?'peak':''}" ${index===0?'open':''}>
   <summary>${glyph(b.kind,day,37)}<div><small>${fmtTime(at,tz,{weekday:'short'})} · ${span(b.i)} ${peak?'<em>Peak</em>':''}</small><b>${placeText(head56(b.kind))}</b></div>${I('down',17)}</summary>
   <div class="blockbody"><p>${placeText(guide56[b.kind][1])}</p>
   ${line('Local model maximum',mm(b.local))}
   ${line('Nearby maximum'+(side?' · '+side:''),mm(b.near))}
   ${line('Cloud cover',number(b.cloud,'%'))}
   ${line('Peak gust',speed(b.gust))}
   ${list.length?`<div class="timeline">${list.map(r=>`<div><small>${r.label}</small><b>${temp(r.t)}</b><span>${speed(r.wind)} ${bearing(r.dir)}</span></div>`).join('')}</div>`:''}
   </div></details>`
  }).join('');
  const support=`<article class="card support"><div class="row"><h2>Forecast inputs</h2>${I('layers',19)}</div>
  <p>24-hour precipitation totals at this location. Each value is a model estimate.</p>
  ${f.names.map((m,i)=>line(m,ok(f.totals[i])?mm(f.totals[i]):'Unavailable')).join('')}
  ${line('GEFS members',f.ens[0].n||'Unavailable')}
  ${line('Rain models',count+' of 3')}
  ${line('Nearby points',f.ring.filter(z=>z.values.some(ok)).length+' of 8')}
  ${line('Earlier cycles',f.runs.filter(z=>z.values.some(ok)).length+' of 3')}
  <p>Nearby points are about 20 km from the centre. A strong signal there can miss your location. Missing data can reduce confidence.</p></article>`;
  return `<article class="card intro">
  <div class="tag">SWD · NEXT 24 HOURS</div><div class="outhead">${glyph(x.kind,true,48)}<h2>${placeText(head56(x.kind))}</h2></div>
  <p>${text}</p>${summary.map(([k,v])=>line(k==='Village rain'?'Local rain':placeText(k),placeText(v))).join('')}
  <details class="why"><summary>How to read this forecast ${I('down',16)}</summary>
  ${x.notes.map(v=>'<p>'+placeText(v)+'</p>').join('')}
  <p>Forecasts describe possible weather, including uncertain storm tracks. Check your local weather service for warnings.</p></details>
  </article>
  <div class="title"><h2>Three-hour forecast</h2><span>Local time</span></div>
  <div class="blocklist">${blocks}</div>
  <p class="disclaimer">Rain amounts show the highest available model estimate in each window. They are not measured totals.</p>
  ${ui.model(f)}${support}${footer()}`;
 }
 function draw(){
  renderHeader();
  if(tab==='earth'||tab==='seasons')return;
  if(tab==='storm'){satellite?.setScan(reports.scan,activeTrack);return}
  if(tab==='map'||tab==='systems'){satellite?.setZone(zone());return}
  const pane=id(tab);
  const scroll=pane.querySelector('.scroller')?.scrollLeft??0;
  const open=tab==='hours'&&pane.dataset.period===String(period)?Array.from(pane.querySelectorAll('details')).map(d=>d.open):null;
  if(tab==='hours')pane.dataset.period=String(period);
  pane.innerHTML=tab==='now'?nowPage():tab==='hours'?choosePeriod():ui.more(theme,motion);
  if(open)pane.querySelectorAll('details').forEach((d,i)=>{d.open=!!open[i]});
  if(scroll&&pane.querySelector('.scroller'))pane.querySelector('.scroller').scrollLeft=scroll;
 }
 function sheet(title,html){
  origin=document.activeElement;popup=title;id('sheettitle').textContent=title;id('sheetbody').innerHTML=html;
  id('overlay').hidden=false;document.body.classList.add('noscroll');id('sheet').scrollTop=0;id('close').focus();
 }
 function dismiss(){
  if(!popup)return;
  if(openSearch){openSearch();openSearch=null}
  popup='';id('overlay').hidden=true;document.body.classList.remove('noscroll');id('sheetbody').innerHTML='';origin?.focus?.({preventScroll:true});
 }
 function about(){
  sheet('SWD 2.9.7',`<div class="about"><div class="tag">LIVE WEATHER · ENGINE 5.6</div>
  <p>The 24-hour rain forecast uses TJ Rain 5.6 at every location. The independent storm tracker compares up to eight recent precipitation images. Forecast paths describe movement of satellite or radar signals. The local map uses Natural Earth, GeoNames and © OpenStreetMap contributors (ODbL). The extended outlook is a separate daily model. The original forecast methods were developed for Shadi Palli. Skill in other regions has not been established. Snow and mixed precipitation can be reported as rain by the engine.</p>
  <h3>Forecasts</h3><p>Open-Meteo (open-meteo.com, CC BY 4.0) supplies current model estimates, temperatures and wind. SWD processes GFS, ECMWF IFS, ICON, GEFS and earlier model cycles. The selected place determines the local time. A location with no time zone uses UTC.</p>
  <h3>Satellite &amp; lightning</h3><p>© EUMETSAT, H SAF, NASA GIBS / EOSDIS and RainViewer (rainviewer.com). Air estimates use Copernicus CAMS via Open-Meteo. The moon phase uses SunCalc. Images are aligned to a map and tinted for readability. Satellite precipitation is an estimate. Flash areas are not precise strike points. Blitzortung.org provides a separate network map. Natural Earth supplies map outlines and cities. Place names also come from GeoNames via Open-Meteo.</p>
  <h3>Weather systems</h3><p>Regional model tracks are experimental. SWD samples winds, pressure, geopotential height and precipitation from GFS or ECMWF IFS via Open-Meteo. When you open Weather systems, coordinates for the displayed grid, selected systems and sampled cities are sent to Open-Meteo. IMD and JTWC provide separate tropical bulletins where available. The PMD, IMD and JTWC source buttons open your browser. Weather systems never feed the 5.6 forecast or the local echo tracker.</p>
  <h3>Earth</h3><p>Opening Earth loads earth.nullschool.net in a separate viewer. The site can read the map centre in its link, rounded to 0.01°. SWD draws your pin, towns and Natural Earth boundaries on the device. Lines are approximate and disputed areas may vary by source. The site has no direct access to SWD’s location controls. Its weather layers are independent of the 5.6 forecast.</p>
  <h3>Seasonal outlook</h3><p>The regional calendar uses NOAA NMME, GPCC rainfall and past Pacific conditions. Sindh monsoon replays use the fixed R5.3 method, with reference-specific amounts and a shared option. The two issues have different lead times. Maps use grouped districts from WFP Pakistan via HDX (CC BY 3.0 IGO). The optional local tools use historical ERA5 grids via Open-Meteo, NOAA climate indices, Australian Bureau of Meteorology RMM, GPCP and ERA5-derived system tracks by K. Hunt. The outlook stores issued estimates and verification locally. It requests forecasts and reference data for the displayed coordinates. NOAA and BoM index requests contain no GPS data. Seasonal can cache a NOAA rainfall grid for the current issue (about 3 MB). Reports are saved only when you export them.</p>
  <h3>Location &amp; privacy</h3><p>Location permission is optional. SWD reads it once when requested. The selected location, saved places and latest forecast stay on this device. To load data, SWD sends coordinates to weather services, search words to Open-Meteo, and map bounds to the imagery provider. Opening the strike map loads Blitzortung.org at the selected area. Storm checks may send your map centre to RainViewer. Alerts and widgets store a copy of the selected coordinates on your phone and enable periodic weather requests without background GPS.</p>
  <details class="why"><summary>SunCalc licence</summary><p>Copyright (c) 2014, Vladimir Agafonkin
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are
permitted provided that the following conditions are met:

   1. Redistributions of source code must retain the above copyright notice, this list of
      conditions and the following disclaimer.

   2. Redistributions in binary form must reproduce the above copyright notice, this list
      of conditions and the following disclaimer in the documentation and/or other materials
      provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY
EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE
COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR
TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
</p></details>
  <button class="action" id="forget">Clear saved places &amp; weather</button><small id="cleared"></small></div>`);
  by('forget',()=>{SeasonData.clear();for(const k of ['last','place','saved'])localStorage.removeItem('tmd.'+k);fav=[];window.Device?.alerts?.(0);dismiss();activate(W.home)});
 }
 function locations(){
  sheet('Locations',`<label class="search">${I('search',20)}<input enterkeyhint="search" autocomplete="off" autocapitalize="words" type="search" id="query" placeholder="City, village or latitude, longitude" aria-label="Search by name or coordinates"></label>
  <button class="gps" id="gps">${I('gps')}Use my location</button>
  <div id="msg" role="status"></div><div id="results"></div>
  <p class="disclaimer">Search worldwide or enter coordinates like 25.5210, 69.2308. Tap a star to save a place.</p>`);
  const q=id('query'),msg=id('msg'),results=id('results');
  let timer,ctl,serial=0,waiting=false,shown=[];
  function status(s){msg.textContent=s}
  function present(list){
   const set=new Set();shown=list.filter(p=>{if(!W.valid(p)||set.has(W.key(p)))return false;set.add(W.key(p));return true});
   results.innerHTML=shown.map((p,i)=>{
    const chosen=W.key(p)===W.key(place),star=fav.some(r=>W.key(r)===W.key(p));
    return `<div class="result"><button data-index="${i}">${I(chosen?'tick':'pin',18)}<div><b>${escape(p.name)}</b>
    <small>${escape(p.area||'')}${p.area?' · ':''}${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}</small></div></button>
    <button data-star="${i}" aria-label="${star?'Unsave':'Save'} ${escape(p.name)}" aria-pressed="${star}">${I('star',20,star?'currentColor':'none')}</button></div>`
   }).join('');
  }
  function pick(p){dismiss();activate(p)}
  results.onclick=e=>{
   const el=e.target.closest('button');if(!el)return;
   if(el.dataset.index!=null)return pick(shown[+el.dataset.index]);
   const p=shown[+el.dataset.star];if(!p)return;
   const k=W.key(p);
   if(fav.some(r=>W.key(r)===k))fav=fav.filter(v=>W.key(v)!==k);
   else if(fav.length<20)fav.unshift(p);
   else return status('20 places saved. Remove one to add another.');
   save('saved',fav);if(q.value.trim())present(shown);else listHome();
  };
  function listHome(){status('Selected & saved');present([place,...fav,W.home])}
  function cancelGps(){if(waiting){window.Device?.cancel();ticket++;waiting=false;id('gps').disabled=false}}
  function query(){
   const s=q.value.trim();ctl?.abort();const num=++serial;clearTimeout(timer);cancelGps();
   if(!s)return listHome();
   const direct=W.local(s);
   if(direct){status('Coordinates');present([direct]);return}
   if(/^[+-]?\d[\d., +\-]+$/.test(s)&&s.includes(',')){status('Check latitude (±90) and longitude (±180).');present([]);return}
   const matches=[W.home,...fav,place].filter(v=>v.name.toLowerCase().replace(/\s/g,'').includes(s.toLowerCase().replace(/\s/g,'')));
   present(matches);
   if(s.length<2){status('Enter at least two letters.');return}
   status('Searching…');
   timer=setTimeout(async()=>{
    ctl=new AbortController();
    try{
     const remote=await W.search(s,ctl.signal);
     if(num===serial){present([...matches,...remote]);status(shown.length?'Search results':'No results. Try a nearby town or coordinates.')}
    }catch(e){if(num===serial)status('Online search unavailable. Use saved places or coordinates.')}
   },400);
  }
  q.oninput=query;
  q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(W.local(q.value))pick(W.local(q.value));else q.blur()}};
  by('gps',()=>{
   if(!window.Device)return status('Use device location in the Android app.');
   ++serial;ctl?.abort();clearTimeout(timer);
   waiting=true;id('gps').disabled=true;status('Getting a location fix…');window.Device.locate(++ticket)
  });
  window.gpsReply=(n,coords,error)=>{
   if(!waiting||n!==ticket)return;waiting=false;id('gps').disabled=false;
   if(!coords)return status(error||'Location unavailable.');
   const [lat,lon,a]=coords;
   const p={name:'My location',lat,lon,area:ok(a)?'Accuracy ±'+Math.round(a)+' m':'Device location'};
   if(W.valid(p))pick(p);else status('Invalid location. Search instead.');
  };
  openSearch=()=>{serial++;clearTimeout(timer);cancelGps();ctl?.abort();window.gpsReply=()=>{}};
  listHome();q.focus();
 }
 id('brand').innerHTML=logo+'SWD';
 id('close').innerHTML=I('close');id('refresh').innerHTML=I('refresh',21);
 by('brand',about);by('choose',()=>tab==='seasons'?satellite?.choose?.():locations());by('refresh',()=>['earth','map','systems','seasons'].includes(tab)?satellite?.refresh():tab==='storm'?track(true):refresh());by('close',dismiss);
 id('overlay').onclick=e=>{if(e.target===id('overlay'))dismiss()};
 document.querySelectorAll('[data-tab]').forEach(el=>{el.innerHTML=I(el.dataset.tab,22)+el.textContent;el.onclick=()=>{
    go(el.dataset.tab)
  }});
 id('content').addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b?.hasAttribute('data-period')){period=+b.dataset.period;draw();window.scrollTo(0,0);return}
  if(b?.hasAttribute('data-storm'))return go('storm');
  if(b?.hasAttribute('data-network'))return window.Device?.lightning?.(place.lat,place.lon);
  if(b?.hasAttribute('data-theme')){theme=b.dataset.theme;save('theme',theme);style();draw();return}
  if(b?.hasAttribute('data-pin')){
   const pin=window.Device?.pin?.(b.dataset.pin==='storm');
   id('pinmsg').textContent=pin?'Confirm on your home screen.':'Long-press the home screen and find SWD in Widgets.';return;
  }
  if(b?.hasAttribute('data-settings'))return window.Device?.settings?.();
  const hit=e.target.closest('[data-hour]');
  if(hit)hourSheet(+hit.dataset.hour);
  else if(e.target.closest('[data-next]'))go('hours');
  else if(e.target.closest('[data-about]'))about();
  else if(e.target.closest('[data-search]'))locations();
  else if(e.target.closest('[data-systems]'))go('systems');
  else if(e.target.closest('[data-map]'))go('map');
 });
 id('content').addEventListener('change',e=>{
  if(e.target.id==='animate'){motion=e.target.checked;save('motion',motion);style()}
  if(e.target.hasAttribute('data-bit')){
    const flags=Array.from(document.querySelectorAll('[data-bit]:checked')).reduce((n,v)=>n|(1<<Number(v.dataset.bit)),0);
    window.Device?.alerts?.(flags);
  }
 });
 window.tmdAlerts=()=>{if(theme==='auto')style();if(tab==='more')draw();snapshot()};
 window.tmdOpen=()=>{const target=window.Device?.page?.();if(target==='points'){dismiss();go('seasons')}else if(target==='storm'||target==='now'){dismiss();go(target)}};
 id('more').addEventListener('click',e=>{if(e.target.closest?.('[data-archive]'))window.Device?.regional?.()});
 id('more').addEventListener('click',e=>{
  if(e.target.closest('[data-whatsapp]'))window.Device?.shareLink?.();
  if(e.target.closest('[data-tmd-qr]'))sheet('Share SWD Weather','<div class="tmd-qr-sheet"><p>Scan to open the weather website.</p><img src="qr.png" alt="Weather website QR code" width="270" height="270"><p class="tmd-qr-url">https://tmd-rain-pk.workspace-296761.chatgpt.site</p></div>');
 });
 window.tmdPointTools=()=>go("seasons");
 window.goBack=()=>{if(!popup&&['earth','map','systems','seasons'].includes(tab)&&satellite?.exitFull?.())return true;if(popup){dismiss();return true}if(tab!=='now'){go('now');return true}return false};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')window.goBack()});
 function wake(){
  if(!document.hidden&&tab==='storm'){
   satellite?.wake();
   if(Date.now()-scanAt>=300000||Date.now()<scanAt)track();
  }
  if(!document.hidden&&!busy&&!popup){
   if(['earth','map','systems','seasons'].includes(tab))satellite?.wake();
   if(Date.now()-scanAt>=600000)track();
   const age=Date.now()-attempt;
   if(age<0||age>1800000||age>120000&&(!data||!f||Math.floor(data.start/HO)!==Math.floor(Date.now()/HO)))refresh();
  }
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)satellite?.pause();else wake()});
 style();setInterval(wake,60000);activate(place);window.tmdOpen();
})();
