'use strict';
// Thin implementation of the app's Device contract. No Android package or account is required.
(()=>{
 const read=k=>{try{return JSON.parse(localStorage.getItem('web.'+k))}catch{return null}};
 const write=(k,v)=>{try{localStorage.setItem('web.'+k,JSON.stringify(v))}catch{}};
 const el=id=>document.getElementById(id);
 let timer;
 function toast(s){
  let a=el('webStatus');if(!a){a=document.createElement('div');a.id='webStatus';a.setAttribute('role','status');document.body.appendChild(a)}
  a.hidden=false;a.textContent=s;clearTimeout(timer);timer=setTimeout(()=>a.hidden=true,3800);
 }
 function download(blob,name){
  const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),9e4)
 }
 const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 // A single full-resolution image page with a correctly sized PDF cross-reference table.
 function pdf(img){
  const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
  const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0);
  const jpeg=decode(c.toDataURL('image/jpeg',.965).split(',')[1]);
  const pageW=540,pageH=Math.round(c.height*pageW/c.width),blocks=[],offsets=[0];
  let len=0;
  function push(q){const b=typeof q==='string'?new TextEncoder().encode(q):q;blocks.push(b);len+=b.length}
  function obj(n,s){offsets[n]=len;push(n+' 0 obj\n'+s+'\nendobj\n')}
  push('%PDF-1.4\n');
  obj(1,'<</Type/Catalog/Pages 2 0 R>>');obj(2,'<</Type/Pages/Kids[3 0 R]/Count 1>>');
  obj(3,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pageW} ${pageH}]/Resources<</XObject<</Image 4 0 R>>>>/Contents 5 0 R>>`);
  offsets[4]=len;push(`4 0 obj\n<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>\nstream\n`);
  push(jpeg);push('\nendstream\nendobj\n');
  const body=`q ${pageW} 0 0 ${pageH} 0 0 cm /Image Do Q\n`;
  obj(5,`<</Length ${body.length}>>\nstream\n${body}endstream`);
  const start=len;push('xref\n0 6\n0000000000 65535 f \n');
  offsets.slice(1).forEach(n=>push(String(n).padStart(10,'0')+' 00000 n \n'));
  push(`trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(blocks,{type:'application/pdf'});
 }
 function exportSeason(b64,print,key){
  const name='SWD-'+String(key).replace(/[^\d-]/g,'').slice(0,10);
  if(!print)return download(new Blob([decode(b64)],{type:'image/png'}),name+'.png');
  const img=new Image();
  img.onload=()=>{try{download(pdf(img),name+'.pdf')}catch{toast('Could not create the PDF. Try PNG instead.')}};
  img.onerror=()=>toast('The report could not be opened.');img.src='data:image/png;base64,'+b64;
 }
 async function copySeason(s){
  try{await navigator.clipboard.writeText(s);toast('Outlook copied.')}
  catch{
   const {sheet,escape}=window.webSheet;
   sheet('Copy outlook','<textarea readonly class="copyText">'+escape(s)+'</textarea>');document.querySelector('.copyText').select();
  }
 }
 let gps=0,selected=null,started=false,pop=false;
 const tabs=['now','hours','storm','map','systems','seasons','earth','more'];
 const readTab=()=>location.hash.replace(/^#/,'');
 function setTab(x,replace=false){try{history[replace?'replaceState':'pushState']({tab:x},'',x==='now'?'/':'/#'+x)}catch{}}
 const canNotify=()=>typeof Notification!=='undefined'&&Notification.permission==='granted';
 const openExternal=url=>window.open(url,'_blank','noopener,noreferrer');
 const advisory={pmd:'https://weather.gov.pk/',imd:'https://rsmcnewdelhi.imd.gov.in/',jtwc:'https://www.metoc.navy.mil/jtwc/jtwc.html'};
 async function alerts(n){
  if(n&&!canNotify()){
   try{if(typeof Notification!=='undefined'&&Notification.permission==='default')await Notification.requestPermission()}catch{}
   if(!canNotify()){n=0;toast('Browser notifications are unavailable or blocked.')}
  }
  write('alerts',n);window.tmdAlerts?.();
 }
 const recent=(t,m)=>t>0&&t<Date.now()+60000&&Date.now()-t<=m*60000;
 async function alert(kind,body){
  if(!canNotify()||!((read('alerts')||0)&(1<<kind)))return;
  const key='sent.'+kind+'-'+selected?.lat+','+selected?.lon;
  if(recent(read(key),90))return;write(key,Date.now());
  const title=`SWD · ${['Rain','Lightning','Wind','Dust'][kind]} · ${selected?.name||'Weather'}`;
  const options={body,tag:'tmd-'+kind,icon:'/favicon.svg',data:{tab:kind<2?'storm':'now'}};
  try{const reg=await navigator.serviceWorker?.getRegistration();if(reg?.active)await reg.showNotification(title,options);else new Notification(title,options)}catch{toast(title+' · '+body)}
 }
 function snapshot(json){
  if(!read('alerts')||!canNotify())return;
  const d=JSON.parse(json);
  if(d.lat!==selected?.lat||d.lon!==selected?.lon)return;
  const w=d.wx||{},s=d.scan||{},t=s.tracks?.[0],l=s.light;
  if(recent(d.forecastAt,60)){
   if(d.rain)alert(0,'TJ Rain 5.6 favours rain in this three-hour window. Timing can change.');
   if(d.wind)alert(2,'TJ Rain 5.6 signals gusts of 60 km/h or more.');
   if(d.dust)alert(3,'Dry gusty conditions are possible. Airborne dust is unconfirmed.');
  }
  if(recent(w.time*1000,100)){
   if(w.wind_speed_10m>=45||w.wind_gusts_10m>=60)alert(2,'Strong winds are forecast. Check local warnings.');
   if(recent(d.air?.time*1000,100)&&d.air?.dust>=100&&w.wind_gusts_10m>=45)alert(3,'Elevated dust and strong gusts. Blowing dust is possible.');
  }
  if(l?.km<=30&&recent(l.detected,25))alert(1,'Satellite flash area within '+l.km+' km. Exact strike point unknown.');
  if(t&&recent(s.at,60)&&(t.state==='Over the area'||t.start>=Date.now()&&t.start<=Date.now()+36e5))alert(0,'A rain signal is near or approaching your area.');
 }
 const direct={wx:'https://api.open-meteo.com/v1/forecast',archive:'https://archive-api.open-meteo.com/v1/archive',search:'https://geocoding-api.open-meteo.com/v1/search',air:'https://air-quality-api.open-meteo.com/v1/air-quality',season:'https://seasonal-api.open-meteo.com/v1/seasonal',members:'https://ensemble-api.open-meteo.com/v1/ensemble',runs:'https://single-runs-api.open-meteo.com/v1/forecast',eu:'https://view.eumetsat.int/geoserver/ows',gibs:'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi',radar:'https://api.rainviewer.com/public/weather-maps.json'};
 const nativeFetch=window.fetch.bind(window);
 // Prefer the visitor's direct Open-Meteo request. Use the same data provider via the SWD relay if cross-origin access is blocked.
 window.fetch=async(input,opts)=>{
  if(typeof input!=='string'||!input.startsWith('/net/'))return nativeFetch(input,opts);
  const u=new URL(input,location.href),name=u.pathname.slice(5),base=direct[name];
  const cors=async()=>nativeFetch(base+u.search,{...opts,credentials:'omit',referrerPolicy:'no-referrer',mode:'cors'});
  const local=()=>nativeFetch(input,opts);
  const viaClient=base?.includes('open-meteo.com');
  if(!base)return local();
  let response;
  try{response=await (viaClient?cors():local());if(response.ok)return response}catch(e){if(opts?.signal?.aborted)throw e}
  return viaClient?local():cors();
 };
 // Share only the public entry point, independent of the visitor's location and current view.
 const appUrl='https://tmd-rain-pk.workspace-296761.chatgpt.site';
 window.WebHost={download,toast,appUrl};
 el('more').addEventListener('click',event=>{
  if(!event.target.closest('[data-tmd-qr]'))return;
  window.webSheet.sheet('Share SWD Weather',`<div class="tmd-qr-sheet">
   <p>Scan the QR code to open SWD in your browser.</p>
   <img src="/TMD-QR.png" width="270" height="270" alt="QR code for SWD Weather">
   <a href="${appUrl}" class="tmd-qr-url">${appUrl}</a>
   <a href="/TMD-QR.png" download="TMD-QR.png" class="action">Save QR code</a>
  </div>`);
 });
 window.Device={
  page(){if(started)return '';const t=readTab()||read('initial');return t==='seasons'?'points':t==='storm'?'storm':'now'},
  visit(next,current){if(started&&next!==current&&!pop)setTab(next)},
  started(go,dismiss){
   const requested=readTab(),active=()=>document.querySelector('nav [aria-current="page"]')?.dataset.tab;
   if(tabs.includes(requested)&&active()!==requested)go(requested);
   started=true;setTab(requested==='systems'?'systems':active()||'now',true);
   addEventListener('popstate',()=>{pop=true;dismiss();const t=readTab();go(tabs.includes(t)?t:'now');pop=false});
   addEventListener('hashchange',()=>{const t=readTab();if(tabs.includes(t)&&active()!==t&&t!=='systems'){pop=true;dismiss();go(t);pop=false}});
  },
  pin(storm){write('initial',storm?'storm':'now');return true},
  systemLight(){return matchMedia('(prefers-color-scheme:light)').matches},
  theme(day){document.querySelector('meta[name=theme-color]').content=day?'#f4f8fb':'#0d2334'},
  select(json){selected=JSON.parse(json)},snapshot,alerts,
  status(){return canNotify()?16|(read('alerts')||0):0},
  settings(){window.webSheet.sheet('Notification settings','<p>Open the site controls beside the address bar and choose Notifications to change permission. SWD checks for alerts while this tab is active.</p><p>For scheduled background alerts and widgets, use the signed TMD Android release.</p><a class="getandroid" href="/TMD-2.9.6.apk" download>Download Android app</a>')},
  locate(ticket){
   const key=++gps;
   const reply=(a,e)=>{if(key===gps)window.gpsReply?.(ticket,a,e)};
   if(!navigator.geolocation)return reply(null,'Location services are unavailable.');
   navigator.geolocation.getCurrentPosition(p=>reply([p.coords.latitude,p.coords.longitude,p.coords.accuracy]),e=>reply(null,e.code===1?'Location permission is off. Search for a place or allow location in your browser.':'Location unavailable. Try a search instead.'),{timeout:14000,maximumAge:120000,enableHighAccuracy:true});
  },cancel(){gps++},
  copySeason,exportSeason,
  regional(){window.TMDArchive.open()},
  lightning(lat,lon){openExternal(`https://map.blitzortung.org/index.php?interactive=1&Cookies=0&FullScreenControl=0&InfoDiv=0&ScaleControl=1#6/${Number(lat).toFixed(3)}/${Number(lon).toFixed(3)}`)},
  earthBrowser(path){openExternal('https://earth.nullschool.net/#'+path)},
  advisory(k){if(Object.hasOwn(advisory,k))openExternal(advisory[k])}
 };
 if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/tmdsw.js').catch(()=>{}));
})();
