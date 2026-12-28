'use strict';
const Satellite=(()=>{
 const W=Weather,I=Art.icon,minute=60000,wi=720,rads=Math.PI/180;
 let ht=656;
 const products={
  india:['eu','msg_iodc:ir108',15,'Meteosat IR 10.8'],
  europe:['eu','msg_fes:ir108',15,'Meteosat IR 10.8'],
  east:['gibs','GOES-East_ABI_Band13_Clean_Infrared',10,'GOES East IR'],
  west:['gibs','GOES-West_ABI_Band13_Clean_Infrared',10,'GOES West IR'],
  pacific:['gibs','Himawari_AHI_Band13_Clean_Infrared',10,'Himawari IR'],
  world:['eu','mumi:worldcloudmap_ir108',180,'Global IR composite'],
  h63:['eu','msg_iodc:h63',15,'H SAF H63'],
  h60:['eu','msg_fes:h60b',15,'H SAF H60B'],
  imerg:['gibs','IMERG_Precipitation_Rate_30min',30,'NASA IMERG'],
  flashes:['eu','mtg_fd:li_afa',5,'MTG flash area']
 };
 function region(lat,lon){
  let polar=Math.abs(lat)>70;
  let cloud=polar?'world':lon>=25&&lon<100?'india':lon>=-39&&lon<25?'europe':(lon>=100||lon< -177)?'pacific':lon< -106?'west':'east';
  const rain=Math.abs(lat)>59?'imerg':lon>=25&&lon<97?'h63':lon>=-37&&lon<25?'h60':'imerg';
  const bolt=Math.abs(lon)<70&&Math.abs(lat)<70;
  return {cloud,rain,bolt,edge:Math.abs(lon)>60||Math.abs(lat)>60};
 }
 let earth,cap={};
 async function geography(){
  if(earth)return earth;
  earth=await (await fetch('earth.json')).json();return earth;
 }
 function latest(xml,id){
  const i=xml.indexOf('<Name>'+id+'</Name>');
  if(i<0)return NaN;
  const t=xml.slice(i,xml.indexOf('</Layer>',i)).match(/<Dimension\b[^>]*name="time"[^>]*\bdefault="([^"]+)"/i);
  return t?Date.parse(t[1]):NaN;
 }
 async function getIndex(route,signal,force){
  if(!force&&cap[route]&&Date.now()-cap[route].at<4*minute)return cap[route].times;
  const xml=await W.net(route,{service:'WMS',request:'GetCapabilities',version:'1.3.0'},signal,'xml');
  const times={};
  for(const [key,[r,id]] of Object.entries(products))if(r===route)times[key]=latest(xml,id);
  if(Object.values(times).some(ok))cap[route]={at:Date.now(),times};
  return times;
 }
 function projection(center,widthKm){
  const scale=widthKm/111.195,dy=scale*ht/wi,dx=Math.min(170,scale/Math.max(.075,Math.cos(center.lat*rads)));
  const bot=Math.max(-90,Math.min(90-dy,center.lat-dy/2)),top=bot+dy;
  const west=center.lon-dx/2,east=west+dx;
  const x=a=>wi*(.5+W.wrap(a-center.lon)/dx),y=b=>ht*(top-b)/dy;
  const seg=[];
  for(const shift of [-360,0,360]){
   const a=Math.max(west,-180+shift),b=Math.min(east,180+shift);
   if(a>=b)continue;
   const left=Math.round((a-west)/dx*wi),n=Math.round((b-west)/dx*wi)-left;
   if(n>0)seg.push({left,n,bbox:[a-shift,bot,b-shift,top].map(v=>v.toFixed(6)).join(',')});
  }
  return {x,y,dx,dy,seg,west,east,top,bot,center,widthKm};
 }
 function canvas(scale=1){
  const c=document.createElement('canvas');c.width=wi*scale;c.height=ht*scale;return c;
 }
 function base(ctx,proj,outlines=false){
  const {west,east,top,bot,dy,dx}=proj;
  if(!outlines){ctx.fillStyle='#0b263d';ctx.fillRect(0,0,wi,ht)}
  if(!earth)return;
  ctx.lineWidth=outlines?1.8:1;
  ctx.strokeStyle=outlines?'#8bd3ed9e':'#347484';
  ctx.fillStyle='#1a4450';
  for(const [x0,y0,x1,y1,pts] of earth[0]){
   if(y0/100>top||y1/100<bot)continue;
   for(const s of [-360,0,360]){
    if(x1/100+s<west||x0/100+s>east)continue;
    ctx.beginPath();
    for(let j=0;j<pts.length;j+=2){
     const x=(pts[j]/100+s-west)/dx*wi,y=(top-pts[j+1]/100)/dy*ht;
     if(j)ctx.lineTo(x,y);else ctx.moveTo(x,y);
    }
    ctx.closePath();
    if(!outlines)ctx.fill();
    else ctx.stroke();
   }
  }
 }
 function labels(ctx,pr,place,cities=true){
  const {x,y,widthKm,bot,top}=pr,px=x(place.lon),py=y(place.lat),km=wi/widthKm;
  ctx.save();ctx.lineWidth=1;ctx.strokeStyle='#b0e3ff18';
  for(let j=1;j<6;j++){ctx.beginPath();ctx.moveTo(j*wi/6,0);ctx.lineTo(j*wi/6,ht);ctx.stroke();ctx.beginPath();ctx.moveTo(0,j*ht/6);ctx.lineTo(wi,j*ht/6);ctx.stroke()}
  ctx.setLineDash([7,8]);ctx.strokeStyle='#c1eaff77';ctx.lineWidth=1.6;
  for(const d of [10,20,50,100]){
   const radius=d*km;
   if(radius<3||radius>ht*.65)continue;
   ctx.beginPath();ctx.arc(px,py,radius,0,2*Math.PI);ctx.stroke();
  }
  ctx.setLineDash([]);
  const label=(text,u,v,col,size,bold=false)=>{
   ctx.font=(bold?'bold ':'500 ')+size+'px sans-serif';ctx.textAlign='center';ctx.lineJoin='round';
   ctx.strokeStyle='#071c2dec';ctx.lineWidth=6;ctx.strokeText(text,u,v);ctx.fillStyle=col;ctx.fillText(text,u,v);
  };
  const name=place.name.length>19?place.name.slice(0,18)+'…':place.name;
  const occupied=[[px,py+11,name.length*7+26,45],[wi-52,85,65,100],[wi-56,ht-132,65,160],[126,ht-33,125,36],[120,38,125,42]];
  if(earth&&cities){
   for(const [n,lat,lon] of earth[1]){
    if(occupied.length>16)break;
    if(lat<bot||lat>top||n.toLowerCase()===place.name.toLowerCase())continue;
    const u=x(lon),v=y(lat),w=6.5*n.length+4;
    if(u<w||u>wi-w||v<13||v>ht-31||occupied.some(([a,b,c,d])=>Math.abs(u-a)<c+w+8&&Math.abs(v-b)<d+23))continue;
    occupied.push([u,v,w,26]);
    ctx.fillStyle='#cfdfed';ctx.beginPath();ctx.arc(u,v,3.4,0,2*Math.PI);ctx.fill();label(n,u,v+25,'#d3e4ef',21);
   }
  }
  ctx.fillStyle='#0c2232a8';ctx.fillRect(15,ht-59,192,46);
  let distance=widthKm>=1200?200:widthKm>=480?100:widthKm>=200?50:20;
  ctx.strokeStyle='#defbff';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(28,ht-33);ctx.lineTo(28,ht-23);ctx.lineTo(28+distance*km,ht-23);ctx.lineTo(28+distance*km,ht-33);ctx.stroke();
  label(distance+' km',105,ht-35,'#effbff',19);
  if(px>0&&px<wi&&py>0&&py<ht){
   ctx.beginPath();ctx.arc(px,py,21,0,2*Math.PI);ctx.fillStyle='#16eacb36';ctx.fill();
   ctx.beginPath();ctx.arc(px,py,9,0,2*Math.PI);ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.fillStyle='#08ac99';ctx.fill();ctx.stroke();
   label(name,px,py+43,'#f5ffff',24,true);
  }
  ctx.restore();
 }
 async function frame(key,at,pr,signal,scale,cache){
  if(signal.aborted)throw Error('Stopped');
  const [route,id]=products[key],out=canvas(scale),ctx=out.getContext('2d',{willReadFrequently:true});
  const requested=new Date(at).toISOString().replace('.000Z','Z');
  let actual;
  await Promise.all(pr.seg.map(async s=>{
   const idKey=key+'|'+at+'|'+s.bbox+'|'+scale;
   let entry=cache.get(idKey);
   if(!entry){
    entry=await W.net(route,{service:'WMS',version:'1.1.1',request:'GetMap',layers:id,styles:'',srs:'EPSG:4326',bbox:s.bbox,width:s.n*scale,height:ht*scale,format:'image/png',transparent:'true',time:requested},signal,'image');
    if(signal.aborted)throw Error('Stopped');
    cache.set(idKey,entry);
    let bytes=0;for(const v of cache.values())bytes+=v.blob.size;
    while(bytes>20*1024*1024||cache.size>210){const k=cache.keys().next().value;bytes-=cache.get(k).blob.size;cache.delete(k)}
   }
   const {blob,warning}=entry;
   const nearest=warning.match(/time=(\d{4}-\d\d-\d\dT[0-9:.]+Z)/i);
   const t=nearest?Date.parse(nearest[1]):at;
   if(!ok(t)||Math.abs(t-at)>minute||actual&&actual!==t)throw Error('Missing scan');
   actual=t;
   const img=await createImageBitmap(blob);
   try{
    if(img.width!==s.n*scale||img.height!==ht*scale)throw Error('Wrong image size');
    ctx.drawImage(img,s.left*scale,0);
   }finally{img.close()}
  }));
  const image=ctx.getImageData(0,0,out.width,out.height),a=image.data;
  const cloud=!['h60','h63','imerg','flashes'].includes(key),lightning=key==='flashes';
  let count=0;
  for(let i=0;i<a.length;i+=4){
   if(a[i+3]===0)continue;
   count++;
   if(cloud){
    // Preserve the order of the source brightness scale. IR includes surface signal.
    const z=a[i]/255;
    a[i]=64+191*z;a[i+1]=119+136*z;a[i+2]=155+100*z;a[i+3]=a[i+3]*(.08+.91*z);
   }else if(lightning){
    a[i]=255;a[i+1]=170;a[i+2]=15;a[i+3]=255;
   }
  }
  if(cloud&&!count)throw Error('No pixels');
  ctx.putImageData(image,0,0);
  return {out,actual,count,key};
 }
 function open(root,place,tz,esc,fmtTime,scan,fromStorm=false){
  let scale=1,mode='sat',last=24,grid=null,imageRequest;
  const cache=new Map(),tabs={sat:['Satellite'],...Fields.defs};
  let resizeTimer;
  const fit=()=>{
   const big=document.documentElement.classList.contains('full');
   const desired=big&&window.innerHeight>window.innerWidth
    ?Math.max(656,Math.min(1024,Math.round((window.innerHeight-266)*wi/Math.min(808,window.innerWidth))))
    :656;
   if(ht!==desired){ht=desired;reload()}
  };
  const resize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(fit,180)};
  window.addEventListener('resize',resize);
  const full=on=>{
   document.documentElement.classList.toggle('full',on);
   el('expand').textContent=on?'Exit':'Full screen';
   el('expand').setAttribute('aria-pressed',String(on));
   root.scrollTop=0;fit();
  };
  function exitFull(){if(!document.documentElement.classList.contains('full'))return false;full(false);return true}
  let center={...place},z=2,pr,regionInfo,version=0,control,playing=false,timer=0,busy=false,position=last;
  let enabled=[true,fromStorm&&region(place.lat,place.lon).rain!=='imerg',false],manual=false,loaded=0,stack=[],end=0,step=15,stamps={},failure='',loading=false;
  const zoom=[2000,980,480,240,120],keys=['cloud','rain','bolt'],names=['Clouds','Rain','Lightning'];
  const layerKeys=()=>[regionInfo.cloud,manual?'imerg':regionInfo.rain,'flashes'];
  const active=i=>enabled[i]&&(i!==2||regionInfo.bolt);
  const items=()=>layerKeys().filter((k,i)=>active(i));
  const time=ms=>fmtTime(ms,tz,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const el=q=>root.querySelector('#'+q);
  root.innerHTML=`<div class="maphead"><div><h2>Weather map</h2><small id="mapzone"></small></div><button id="quality" title="High resolution imagery">HD</button><button id="expand">Full screen</button></div>
  <div id="fieldtabs">${Object.keys(tabs).map(k=>`<button data-mode="${k}">${tabs[k][0]}</button>`).join('')}</div>
  <div class="switches" id="sw">${keys.map((k,i)=>`<button id="lay${i}">${I(k,18)}${names[i]}</button>`).join('')}</div>
  <div class="viewer"><canvas id="atlas" width="720" height="656" aria-label="Satellite images with geographic labels"></canvas>
  <div id="imgstatus" role="status">Finding latest scan…</div>
  <div class="mapbuttons"><button id="home" aria-label="Recenter">${I('gps')}</button>
  <button id="plus" aria-label="Zoom in">${I('plus')}</button><button id="minus" aria-label="Zoom out">${I('minus')}</button></div>
  </div>
  <div class="movie" id="movie"><button class="round" id="play" aria-label="Play scans">${I('play',19)}</button>
  <div><div class="row"><b id="timecode">Loading imagery…</b><small id="framecount"></small></div>
  <input type="range" min="0" max="24" step="1" value="24" id="slider" aria-label="Image time"><div class="row axis"><small>−6 hours</small><small>Latest</small></div></div></div>
  <div id="fieldinfo" hidden></div>
  <div id="mapkey"></div>
  <div id="alerts"></div>
  <button id="strikes" class="maplink">${I('bolt',24)}<div><b>Live lightning network</b><small>Blitzortung.org · Opens a separate map</small></div>${I('external',18)}</button>
  <button id="other" class="source"></button>
  <p class="disclaimer">Drag the map to explore. Rings mark 10, 20, 50 and 100 km when in view. HD loads larger images at the same sensor resolution. The forecast stays at the selected location.</p>
  <p class="disclaimer">Bright infrared areas can be cold clouds without rain. Rain is a satellite estimate. Flash areas show optical detections. Empty pixels can mean no signal or missing coverage.</p>
  <div class="foot">GFS via Open-Meteo · © EUMETSAT · H SAF · NASA GIBS / EOSDIS<br>Natural Earth · GeoNames</div>`;
  const atlas=el('atlas'),ctx=atlas.getContext('2d');
  function render(){
   if(!pr||control?.signal.aborted)return;
   el('mapzone').textContent=tz.replace(/_/g,' ');
   const sat=mode==='sat';
   for(const btn of root.querySelectorAll('[data-mode]'))btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
   el('plus').disabled=z===zoom.length-1;el('minus').disabled=z===0;
   el('movie').hidden=el('sw').hidden=el('quality').hidden=el('strikes').hidden=!sat;
   el('other').hidden=!sat||regionInfo.rain==='imerg';
   el('fieldinfo').hidden=sat;
   el('quality').setAttribute('aria-pressed',String(scale===2));
   if(!sat){
    base(ctx,pr);
    const has=grid&&Fields.paint(ctx,grid,mode,wi,ht);
    base(ctx,pr,true);labels(ctx,pr,place,false);
    if(has)Fields.numbers(ctx,grid,mode,wi,ht);
    el('imgstatus').textContent=loading?'Loading grid…':has?time(grid.at):'Grid unavailable';
    el('imgstatus').className=loading?'wait':'';
    el('fieldinfo').innerHTML=has?Fields.legend(mode):'';
    el('mapkey').innerHTML='<small>GFS · Interpolated model grid · Open-Meteo</small>';
    el('alerts').textContent=loading?'':!has?'No recent model data. Refresh or change layer.':grid.data.some(x=>!ok(x?.[Fields.defs[mode][1]]))?'Some grid points are unavailable.':'';
    return;
   }
   const layers=layerKeys();
   keys.forEach((k,i)=>{
    const btn=el('lay'+i);
    btn.setAttribute('aria-pressed',active(i)?'true':'false');
    btn.title=i===2&&!regionInfo.bolt?'Open the network map':names[i];
    btn.innerHTML=I(k,17)+names[i]+(i===2&&!regionInfo.bolt?I('external',13):'');
   });
   const current=stack[position]||{},tick=end-positionOffset(),valid=items().filter(k=>current[k]?.out);
   const empty=items().filter(k=>current[k]?.count===0);
   const miss=items().filter(k=>current[k]===null);
   base(ctx,pr);
   for(const k of valid){
    ctx.save();
    if(k==='flashes'){ctx.globalAlpha=valid.length>1?.79:1;ctx.shadowColor='#5f2601';ctx.shadowBlur=4}
    ctx.drawImage(current[k].out,0,0,wi,ht);ctx.restore();
   }
   base(ctx,pr,true);
   const arrows=valid.some(k=>['h63','h60'].includes(k)&&products[k][3]===scan?.provider)?Fields.arrows(ctx,pr,place,scan,tick,ht):0;
   labels(ctx,pr,place);
   const msg=loading?'Finding scans…':busy?(playing?'Loading next scan…':'Loading image…'):valid.length?(empty.length===valid.length?'No marks in view':miss.length?'Partial image':position===last?(Date.now()-tick>90*minute?'Delayed scan':'Latest available'):'Earlier scan'):'Image unavailable';
   el('imgstatus').textContent=msg;
   el('imgstatus').className=busy||loading?'wait':'';
   el('timecode').textContent=ok(end)&&end>0?time(tick):'No scan time';
   el('framecount').textContent=end?(position+1)+' / '+(last+1):'';el('slider').max=last;
   el('slider').value=position;
   el('slider').disabled=loading||!end;el('play').disabled=loading||!end||busy&&!playing;
   el('play').innerHTML=I(playing?'pause':'play',18,playing?'none':'currentColor');
   el('play').setAttribute('aria-label',playing?'Pause scans':'Play scans');
   el('plus').disabled=z===zoom.length-1;
   el('minus').disabled=z===0;
   el('other').hidden=regionInfo.rain==='imerg';
   el('other').textContent=manual?'Use regional satellite rain':'View NASA IMERG rain instead';
   el('mapkey').innerHTML=layers.map((k,i)=>{
    if(!active(i))return '';
    const a=current[k];
    const colour=k==='imerg'?'imerg':keys[i];
    const scale=i===0?'Darker to brighter':i===1?'Lighter to stronger':'Flash areas';
    return `<div class="legend"><div><span class="sample ${colour}"></span>${scale}</div><small>${products[k][3]} · ${a?.out?(a.count?time(a.actual):'No marks · '+fmtTime(a.actual,tz)):a===null?'Unavailable':'Pending'}</small></div>`;
   }).join('');
   if(active(1)&&layers[1]==='imerg')el('mapkey').insertAdjacentHTML('beforeend','<div class="legend"><div><span class="sample snow"></span>Snow rate</div><small>NASA IMERG · Water equivalent</small></div>');
   let notes=[];
   if(arrows)notes.push('Arrows show tracked rain motion. The forward segment estimates 30 minutes.');
   if(failure)notes.push(failure);
   if(end&&position===last&&Date.now()-tick>90*minute)notes.push('Delayed image · '+Math.floor((Date.now()-tick)/minute)+' min old.');
   if(miss.length)notes.push('Scan unavailable for '+miss.map(k=>products[k][3]).join(', ')+'.');
   if(empty.length)notes.push('No marks in view for '+empty.map(k=>products[k][3]).join(', ')+'. Coverage may be incomplete.');
   if(active(1)&&layers[1]==='imerg')notes.push('IMERG can lag several hours. Combined layers use the same earlier scan time.');
   if(!regionInfo.bolt)notes.push('Outside the MTG lightning area. Use the network map for strike reports.');
   else if(active(2)&&regionInfo.edge)notes.push('Near the edge of MTG lightning coverage. Detections may be limited.');
   if(Math.abs(center.lat)>65)notes.push('High latitudes can have gaps and map distortion.');
   el('alerts').innerHTML=notes.map(t=>'<p>'+esc(t)+'</p>').join('');
  }
  function positionOffset(){return (last-position)*step*minute}
  function pause(){
   clearTimeout(timer);
   if(playing){
    playing=false;
    if(busy){imageRequest?.abort();version++;busy=false}
    render();
   }
  }
  // Fetch one frame ahead during playback. Keep the visible frame and its correct timestamp
  // until its successor is ready. Pause stops that request as well as the animation timer.
  function schedule(){
   if(!playing)return;
   clearTimeout(timer);
   const n=(position+1)%(last+1),started=performance.now();
   timer=setTimeout(()=>{if(playing)show(n,started)},80);
  }
  async function show(n,started=null){
   imageRequest?.abort();imageRequest=new AbortController();
   const signal=imageRequest.signal;
   const token=++version,at=end-(last-n)*step*minute;
   const target=stack[n]||{};
   const display=()=>{if(position!==n)delete stack[position];position=n;stack[n]=target};
   if(!playing)display();
   busy=true;
   if(started===null)render();
   else timer=setTimeout(()=>{if(version===token&&busy)render()},1150);
   const list=items().filter(k=>!target[k]);
   await Promise.all(list.map(async k=>{
    let a=null;
    if(ok(stamps[k])&&stamps[k]>=at){
     try{a=await frame(k,at,pr,signal,scale,cache)}catch(e){}
    }
    target[k]=a;
    if(version===token&&!playing)render();
   }));
   if(version!==token)return;
   clearTimeout(timer);
   const commit=()=>{if(version===token){display();busy=false;render();schedule()}};
   const delay=started===null?0:Math.max(0,1000-(performance.now()-started));
   if(delay)timer=setTimeout(commit,delay);else commit();
  }
  async function reload(force=false){
   pause();control?.abort();imageRequest?.abort();const token=++version;
   if(force)cache.clear();
   grid=null;
   const factor=mode==='sat'?scale:1;
   atlas.width=wi*factor;atlas.height=ht*factor;ctx.setTransform(factor,0,0,factor,0,0);
   control=new AbortController();
   const signal=control.signal;
   loaded=Date.now();busy=false;loading=true;position=last;end=0;stack=[];failure='';
   pr=projection(center,zoom[z]);regionInfo=region(center.lat,center.lon);
   if(!items().length)enabled[0]=true;
   render();
   geography().then(()=>{if(!signal.aborted)render()}).catch(()=>{if(!signal.aborted){failure='Base labels unavailable.';render()}});
   if(mode!=='sat'){
    try{const d=await Fields.load(pr,signal,force);if(!signal.aborted)grid=d}catch(e){}
    if(!signal.aborted){loading=false;render()}
    return;
   }
   const list=items(),routes=[...new Set(list.map(k=>products[k][0]))];
   const tables=await Promise.all(routes.map(route=>getIndex(route,signal,force).catch(()=>({}))));
   if(token!==version)return;
   stamps=Object.assign({},...tables);
   const usable=list.filter(k=>{
    const age=Date.now()-stamps[k],lag=k==='imerg'?18*60:k==='world'?360:180;
    if(!ok(age)||age< -10*minute||age>lag*minute)delete stamps[k];
    return ok(stamps[k]);
   });
   loading=false;
   if(!usable.length){failure='No recent scan time available. Refresh or choose another layer.';render();return}
   const gcd=(a,b)=>b?gcd(b,a%b):a;
   step=usable.reduce((s,k)=>s*products[k][2]/gcd(s,products[k][2]),1);
   last=Math.floor(360/step);position=last;
   end=Math.min(...usable.map(k=>stamps[k]));
   end=Math.floor(end/(step*minute))*step*minute;
   await show(last);
  }
  function strikes(){
   if(window.Device){pause();window.Device.lightning(center.lat,center.lon)}
   else {failure='The network map opens in the Android app.';render()}
  }
  keys.forEach((k,i)=>el('lay'+i).onclick=()=>{
   if(i===2&&!regionInfo.bolt)return strikes();
   enabled[i]=!enabled[i];
   if(!items().length){enabled[i]=true;return}
   reload()
  });
  for(const btn of root.querySelectorAll('[data-mode]'))btn.onclick=()=>{if(mode!==btn.dataset.mode){mode=btn.dataset.mode;reload()}};
  el('expand').onclick=()=>{if(!exitFull())full(true)};
  el('quality').onclick=()=>{scale=scale===2?1:2;reload()};
  el('play').onclick=()=>{if(playing)return pause();if(busy)return;playing=true;show((position+1)%(last+1))};
  el('slider').oninput=()=>{pause();show(+el('slider').value)};
  el('other').onclick=()=>{manual=!manual;enabled[1]=true;reload()};
  el('plus').onclick=()=>{if(z<zoom.length-1){z++;reload()}};
  el('minus').onclick=()=>{if(z>0){z--;reload()}};
  el('home').onclick=()=>{center={...place};z=2;reload()};
  el('strikes').onclick=strikes;
  let drag;
  atlas.onpointerdown=e=>{if(!e.isPrimary)return;pause();atlas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY}};
  atlas.onpointermove=e=>{if(drag&&e.isPrimary)atlas.style.transform=`translate(${e.clientX-drag.x}px,${e.clientY-drag.y}px)`};
  atlas.onpointercancel=()=>{drag=null;atlas.style.transform=''};
  atlas.onpointerup=e=>{
   if(!drag||!e.isPrimary)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;atlas.onpointercancel();
   if(Math.hypot(dx,dy)<12)return;
   center={lat:Math.max(-89.8,Math.min(89.8,center.lat+dy/atlas.clientHeight*pr.dy)),lon:W.wrap(center.lon-dx/atlas.clientWidth*pr.dx)};
   reload();
  };
  reload();
  return {pause,exitFull,setScan:s=>{scan=s;render()},setZone:t=>{tz=t;render()},close:()=>{pause();version++;window.removeEventListener('resize',resize);clearTimeout(resizeTimer);document.documentElement.classList.remove('full');ht=656;imageRequest?.abort();control.abort();cache.clear();root.innerHTML=''},refresh:()=>reload(true),wake:()=>{if(!playing&&!busy&&Date.now()-loaded>6*minute)reload(true)}};
 }
 return {open,region,projection,latest};
})();
