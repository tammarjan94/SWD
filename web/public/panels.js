'use strict';
function Panels({esc,time,stamp,number,mm,speed,temp,bearing,line,location,tz}){
 const I=Art.icon,minute=60000;
 const date=(at,options)=>time(at,tz(),options),short=ms=>date(ms,{hour:'numeric',minute:'2-digit'});
 const label=ms=>date(ms,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 const age=ms=>ok(ms)?Math.max(0,Math.round((Date.now()-ms)/minute))+' min ago':'Time unavailable';
 const nav=(name,vals,current)=>`<div class="seg">${vals.map(([k,v])=>`<button data-${name}="${k}" aria-pressed="${k===current}">${v}</button>`).join('')}</div>`;
 function air(x){
  const a=x?.current,at=a?.time*1000;
  if(!a||!ok(a.us_aqi)||!ok(at)||Date.now()-at>2*HO||at>Date.now()+minute)
   return `<article class="card"><div class="row"><h2>Air quality</h2>${I('wind')}</div><p>${x===undefined?'Reading air estimates…':'Recent air estimates unavailable.'}</p></article>`;
  const aq=Math.round(a.us_aqi),cat=[50,100,150,200,300,Infinity].findIndex(n=>aq<=n);
  const names=['Good','Moderate','Unhealthy for sensitive groups','Unhealthy','Very unhealthy','Hazardous'];
  const colors=['#39d69b','#f7cf56','#fb9a4b','#ff6763','#bb8ae9','#c55a8a'];
  return `<article class="card"><div class="row"><h2>Air quality</h2><small>${short(at)} · US AQI</small></div>
  <div class="aqvalue"><strong>${aq}</strong><b>${names[cat]}</b></div>
  <div class="aqbar">${colors.map((c,i)=>`<i style="background:${c}">${i===cat?'<u></u>':''}</i>`).join('')}</div>
  <div class="trio">${[['PM2.5',a.pm2_5],['PM10',a.pm10],['Dust',a.dust]].map(([k,v])=>`<div>${k}<b>${number(v,'',1)}</b></div>`).join('')}</div><small class="under">CAMS model · Particles in µg/m³</small></article>`;
 }
 function moon(ms){
  const m=SunCalc.getMoonIllumination(new Date(ms));
  const name=['New moon','Waxing crescent','First quarter','Waxing gibbous','Full moon','Waning gibbous','Last quarter','Waning crescent'][Math.round(m.phase*8)%8];
  const right=m.phase<.5,rx=Math.abs(1-2*m.fraction)*24;
  const path=`M30 6A24 24 0 0 ${+right} 30 54 A${rx} 24 0 0 ${+(right===(m.fraction>.5))} 30 6Z`;
  const svg=`<svg width="58" height="58" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="24" fill="#223e56" stroke="#648297"/><path d="${path}" fill="#fcebc3"/></svg>`;
  return {svg,name,lit:number(m.fraction*100,'%')};
 }
 function skycard(wx){
  const m=moon(Date.now()),d=wx?.daily;
  const j=d?.time?.findIndex(t=>t*1000>Date.now())??-1,i=j>0?j-1:0;
  const rise=d?.sunrise?.[i],set=d?.sunset?.[i],sun=ok(rise)&&ok(set)&&set>rise;
  const length=sun?Math.round((set-rise)/60):0;
  return `<article class="card skycard"><div class="row"><h2>Sun &amp; moon</h2><small>${date(Date.now(),{month:'short',day:'numeric'})}</small></div>
  <div class="sunline"><div>${I('now')}<small>Sunrise</small><strong>${ok(rise)?short(rise*1000):'—'}</strong></div><div><div class="dayspan"><i style="left:${sun?Math.max(0,Math.min(100,(Date.now()/1000-rise)/(set-rise)*100)):50}%"></i></div><small>${sun?Math.floor(length/60)+'h '+length%60+'m':'Daylight unknown'}</small></div><div>${I('sunset')}<small>Sunset</small><strong>${ok(set)?short(set*1000):'—'}</strong></div></div>
  <div class="moon">${m.svg}<div><b>${m.name}</b><small>${m.lit} illuminated · Approximate phase</small></div></div></article>`;
 }
 function model(f){
  const vals=f.totals.filter(ok),wet=vals.filter(n=>n>=1).length;
  const high=Math.max(...vals),low=Math.min(...vals),split=wet>0&&wet<vals.length;
  const times=f.current.filter(Array.isArray).map(row=>{const a=seq(8).map(i=>row.slice(i*3,i*3+3).reduce((p,q)=>p+q,0));return Math.max(...a)>=1?a.indexOf(Math.max(...a)):null}).filter(ok);
  const timing=times.length>1&&Math.max(...times)-Math.min(...times)>1;
  const msg=vals.length<2?'Limited coverage':split?'Models disagree on rain':timing?'Peak times differ':high-low>=10?'Amounts differ':'Similar rain signal';
  return `<article class="card compare"><div class="row"><span class="tag">MODEL COMPARISON</span><small>24 hours</small></div>
  <h2>${msg}</h2><p>${vals.length>1?wet+' of '+vals.length+' available models reach 1 mm. '+(timing?'The strongest windows are at least six hours apart.':''):'Only one local model is available.'}</p>
  ${f.names.map((x,i)=>`<div class="comparison"><b>${x}</b><span><i style="width:${ok(f.totals[i])?100*f.totals[i]/Math.max(high,1):0}%"></i></span><b>${mm(f.totals[i])}</b></div>`).join('')}
  <small>Amounts are model inputs. TJ Rain 5.6 weighs more than the daily totals.</small></article>`;
 }
 function extended(forecast,count){
  const x=forecast?.daily;
  if(!x?.time?.length)return `<article class="card empty">${I('hours',32)}<h2>${forecast===undefined?'Loading daily outlook…':'Daily outlook unavailable'}</h2><p>${forecast===undefined?'Checking the latest model run.':'Tap refresh to retry.'}</p></article>`;
  const min=x.temperature_2m_min||[],max=x.temperature_2m_max||[];
  const low=Math.min(...min.filter(ok)),span=Math.max(1,Math.max(...max.filter(ok))-low);
  const list=x.time.slice(0,count).map((v,i)=>{
   const ms=v*1000,info=Art.condition(x.weather_code?.[i],true),m=moon(ms+12*HO);
   const rise=x.sunrise?.[i],set=x.sunset?.[i];
   return `<details class="daily"><summary>
    <div class="dname"><b>${i===0?'Today':date(ms+12*HO,{weekday:'short'})}</b><small>${date(ms+12*HO,{month:'short',day:'numeric'})}</small></div>
    <div class="dsym">${Art.glyph(info[1],true,31)}<small>${number(x.precipitation_probability_max?.[i],'%')}</small></div>
    <div class="therm"><small>${temp(min[i])}</small><div>${ok(min[i])&&ok(max[i])?`<i style="left:${100*(min[i]-low)/span}%;width:${100*(max[i]-min[i])/span}%"></i>`:''}</div><b>${temp(max[i])}</b></div>${I('down',15)}</summary>
    <div class="dailybody"><h3>${info[0]}</h3>${line('Precipitation total',mm(x.precipitation_sum?.[i]))}${line('Peak wind',speed(x.wind_speed_10m_max?.[i]))}${line('Peak gust',speed(x.wind_gusts_10m_max?.[i]))}${line('Max UV',number(x.uv_index_max?.[i],'',1))}
    ${line('Sunrise / sunset',(ok(rise)?short(rise*1000):'—')+' / '+(ok(set)?short(set*1000):'—'))}${line('Moon at midday',m.name+' · '+m.lit)}</div></details>`;
  }).join('');
  return `<div class="title"><h2>${count}-day outlook</h2><span>Local days</span></div><p class="disclaimer">Open-Meteo daily model. Percentages show the highest hourly precipitation chance. Longer leads are less certain. See 24 hours for TJ Rain 5.6.</p><div class="blocklist">${list}</div><div class="foot">Daily model · ${esc(location().name)} · ${esc(tz())}</div>`;
 }
 function brief(s){
  if(s?.at&&Date.now()-s.at>60*minute)s=null;
  const first=s?.tracks?.[0];
  const text=s?.state||(s===undefined?'Checking recent scans…':'Tracker unavailable');
  return `<button class="tracklink card" data-storm><span class="signal">${I('storm',28)}</span><div><small>STORM TRACKER · 0–2 H</small><b>${esc(text)}</b>
  <small>${first?edge(first)+' · '+esc(first.trend):s?.at?age(s.at)+' · '+esc(s.provider):'Rain motion & lightning'}</small></div>${I('right',18)}</button>`;
 }
 function edge(c){return c.km<3?'Within 3 km':'~'+c.km+' km'}
 function storms(s){
  const l=s?.light;
  const flash=l?.covered?(ok(l.km)?edge(l)+(l.km>=3?' '+esc(l.side):''):l.frames?'No marks in view':'No recent scans'):'Outside MTG coverage';
  return `<button data-map class="maplink">${I('layers',24)}<div><b>Satellite map</b><small>Clouds, rain &amp; lightning</small></div>${I('right',18)}</button>
  <article class="card"><div class="row"><h2>Lightning distance</h2>${I('bolt',20)}</div>
   <div class="flash">${!l?(s===undefined?'Waiting for data':'No recent scans'):flash}</div>
   <p>${l?.detected?'Closest flash area at '+label(l.detected)+'. ':''}MTG detects light in clouds. The actual ground strike may be elsewhere. ${l?.edge&&l.covered?'Coverage is limited here.':''}</p>
   <small>${l?.at?'Latest scan '+label(l.at)+' · '+l.frames+' of 3 frames':'Network coverage varies.'}</small>
   <button class="action" data-network>Live lightning network ${I('external',17)}</button></article>
   <button data-systems class="maplink">${I('systems',26)}<div><b>Weather systems</b><small>Regional tracks · Next 72 hours</small></div>${I('right',18)}</button>
   <p class="disclaimer">The tracker estimates movement from recent rain patterns. Strength refers to changes in the echo footprint. A track can move, split or fade. Use official warnings for safety decisions.</p>
   <div class="foot">${esc(location().name)} · ${esc(tz())}<br>© EUMETSAT / H SAF · RainViewer · Blitzortung.org</div>`;
 }
 function more(theme,motion){
  const status=window.Device?.status?.()||0;
  let mask=status&15;
  const choices=[['rain','Rain','Approaching or local signals'],['bolt','Lightning','Flash areas within about 30 km'],['wind','Strong wind','Gusts from 60 km/h or wind from 45 km/h'],['dust','Dust storm risk','Dry gusts or high dust with strong wind']];
  return `<div class="title"><h2>More</h2><span>SWD 2.9.7</span></div>
   <a class="getandroid" href="/TMD-2.9.6.apk" download="TMD-2.9.6.apk"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg><span>Download Android app<small>Legacy TMD 2.9.6 · APK · 4.5 MB</small></span></a>
   <div class="tmd-share" role="group" aria-label="Share SWD Weather">
    <a href="https://wa.me/?text=${encodeURIComponent(window.WebHost.appUrl)}" target="_blank" rel="noopener noreferrer">
     <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M21.7 11.8a9.7 9.7 0 0 1-14.4 8.5l-5 1.4 1.35-4.95A9.7 9.7 0 1 1 21.7 11.8Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>
      <path fill="currentColor" d="M8.45 6.8c-.5 0-1.65 1.13-1.65 2.66 0 2.96 4.3 7.65 8.03 7.65 1.22 0 2.54-.91 2.54-2.38 0-.26-.07-.39-.39-.54l-2.15-1.04c-.3-.14-.48-.08-.66.17l-.9 1.05c-.14.16-.3.18-.55.07a8.08 8.08 0 0 1-3.18-2.84c-.15-.23-.14-.39.06-.6l.72-.9c.16-.23.18-.39.08-.65l-.92-2.22c-.17-.38-.4-.43-1.03-.43Z"/>
     </svg>Share on WhatsApp</a>
    <button type="button" data-tmd-qr aria-haspopup="dialog" aria-controls="sheet">
     <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 13v4h3v4m4-8v4m-1 4h2M13 21h1"/>
      <path stroke-width="2.5" d="M5.4 6.5h2.2m8.8 0h2.2m-13.2 11h2.2"/>
     </svg>QR code</button>
   </div>
   <article class="card pref"><h3>Appearance</h3>${nav('theme',[['auto','Device'],['dark','Dark'],['light','Light']],theme)}
   <label class="setting"><span>Animated skies</span><input type="checkbox" id="animate" ${motion?'checked':''}></label><small>Follows the device motion preference.</small></article>
   <article class="card pref"><div class="row"><h3>Weather alerts</h3>${I('bell')}</div>
   <p>For ${esc(location().name)}. Alerts follow your selected place, without background GPS.</p>
   ${choices.map(([k,name,desc],i)=>`<label class="setting">${I(k,19)}<span>${name}<small>${desc}</small></span><input type="checkbox" data-bit="${i}" ${mask&(1<<i)?'checked':''}></label>`).join('')}
   <div class="settingnote">${mask?'Alerts enabled for this browser session.':status&16?'Alerts are off.':'Enable an alert to request notification access.'}</div>
   <small>Web alerts work while SWD is open and active. The Android version also checks in the background. Data delays or coverage can cause missed notifications. These are not official warnings.</small>
   <button class="source" data-settings>Browser notification settings ${I('external',15)}</button></article>
   <article class="card pref"><h3>Home screen shortcuts</h3>
   <p>Choose a starting tab. Save SWD to your home screen from your browser. Android widgets are available in the APK.</p>
   <button class="widgetdemo" data-pin="weather">${I('now',24)}<span>Weather<small>Temperature, wind &amp; outlook</small></span>${I('plus')}</button>
   <button class="widgetdemo" data-pin="storm">${I('storm',24)}<span>Storm tracker<small>Rain echoes &amp; flash areas</small></span>${I('plus')}</button>
   <small id="pinmsg" role="status"></small></article>
   <button class="action" data-search>${I('star',17)} Manage locations</button>
   ${window.Device?.regional?'<button class="source" data-archive>Regional data archive &amp; backtests '+I('right',15)+'</button>':''}
   <button class="source" data-about>Privacy, sources &amp; credits ${I('right',15)}</button>`;
 }
 return {air,skycard,model,extended,brief,storms,more,nav};
}
