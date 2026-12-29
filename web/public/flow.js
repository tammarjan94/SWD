'use strict';
// The in-app web renderer uses the same 720 x 361 field, time and camera as Wind 1.3.
// A small Open-Meteo sample is a display-only fallback. It never enters the diagnostics.
const WindFlow=(()=>{
 const W=720,N=W*361,H=3600000,R=Math.PI/180;
 const layers={
  wind:['wind',0,26,'m/s'],temp:['temp',-15,40,'°C'],relative_humidity:['rh',0,100,'%'],
  mean_sea_level_pressure:['pressure',982,1032,'hPa'],cape:['cape',0,3500,'J/kg'],
  total_precipitable_water:['water',0,70,'mm'],precip_3hr:['rain',0,25,'mm'],none:['none',0,1,'']
 };
 const colors=[[17,42,94],[33,85,160],[10,147,164],[12,168,96],[185,169,52],[226,101,39],[179,48,110],[120,69,159]];
 function fieldKey(kind,level){
  const prefix={wind:'w',temp:'t',rh:'h'}[kind];
  return prefix?prefix+level:kind;
 }
 function decode(grid,c,key){
  if(grid.stamp!==c.stamp||grid.key!==key||grid.schema!==1)throw Error('Unexpected wind time or product');
  const wind=key[0]==='w'&&key!=='water',length=wind?N*2:N;
  if(typeof grid.data!=='string'||grid.data.length!==Math.ceil(length*2/3)*4)throw Error('Wind grid size');
  const bytes=Uint8Array.from(atob(grid.data),v=>v.charCodeAt(0));
  if(bytes.length!==length*2)throw Error('Incomplete wind grid');
  const view=new DataView(bytes.buffer),out=new Float32Array(length);
  const scale=key==='cape'?1:10;
  for(let i=0;i<length;i++){
   const x=view.getInt16(2*i,true);
   out[i]=x===-32768?NaN:x/scale;
   if(wind&&!(Math.abs(out[i])<=230))throw Error('Wind out of range');
  }
  return wind?{u:out.subarray(0,N),v:out.subarray(N),level:c.level,t:grid.stamp}:out;
 }
 function sample(grid,lon,lat){
  const gx=(lon+720)%360*2,gy=Globe.clamp(180-2*lat,0,359.999999);
  const a=Math.floor(gx),b=Math.floor(gy),i=b*W+a,j=a===W-1?i-W+1:i+1;
  return bilinear(grid,i,j,i+W,j+W,gx-a,gy-b);
 }
 function bilinear(g,i,j,k,l,x,y){
  return (1-y)*((1-x)*g[i]+x*g[j])+y*((1-x)*g[k]+x*g[l]);
 }
 async function getJSON(url,signal){
  const r=await fetch(url,{signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)throw Error('Wind data unavailable');
  return r.json();
 }
 // Cache only completed grids. Aborting a view must never cancel a Smart request.
 function source(){
  const completed=new Map();
  let index=null;
  async function refresh(signal){
   try{
    const data=await getJSON('data/wind.json',signal);
    if(!signal.aborted&&data.schema===1&&data.frames)index=data.frames;
   }catch{}
  }
  async function field(c,kind,signal,remote){
   const key=fieldKey(kind,c.level),tag=c.stamp+'-'+key;
   if(signal.aborted)throw Error('Cancelled');
   if(completed.has(tag))return completed.get(tag);
   let data;
   if(index?.[c.stamp]?.includes(key)){
    try{data=decode(await getJSON('data/wind-'+tag+'.json',signal),c,key);}catch{}
   }
   // Native WindActivity can access Earth directly. The original 3.0.0 WebView
   // permits only the packaged providers plus same-origin data snapshots.
   if(!data&&!signal.aborted&&!window.SWDPhone)data=await remote(c,kind,signal);
   if(!data||signal.aborted)throw Error('Missing wind grid');
   completed.set(tag,data);
   if(completed.size>14)completed.delete(completed.keys().next().value);
   return data;
  }
  return {field,refresh,clear(){completed.clear();}};
 }
 function globalMap(raw,scalar,kind){
  return {read(lon,lat){
   const u=sample(raw.u,lon,lat),v=sample(raw.v,lon,lat);
   return [u,v,scalar?sample(scalar,lon,lat)-(kind==='temp'?273.15:0):Math.hypot(u,v)];
  }};
 }
 async function regional(c,cam,width,height,kind,signal){
  const iso=new Date(c.stamp).toISOString(),day=iso.slice(0,10),suffix=c.level?c.level+'hPa':'10m';
  const speed='wind_speed_'+suffix,direction='wind_direction_'+suffix;
  const extra={rh:'relative_humidity_'+(c.level?suffix:'2m'),temp:'temperature_'+(c.level?suffix:'2m'),
   cape:'cape',pressure:'pressure_msl',water:'total_column_integrated_water_vapour',rain:'precipitation'}[kind];
  const points=[],lens=Globe.lens(cam,width,height);
  for(let y=0;y<=4;y++)for(let x=0;x<=4;x++){
   let dx=(x-2)*width/4,dy=(y-2)*height/4;
   const factor=Math.max(1,Math.hypot(dx,dy)/(.995*cam.s));
   points.push(lens.invert(width/2+dx/factor,height/2+dy/factor));
  }
  const q=new URLSearchParams({latitude:points.map(p=>p.lat.toFixed(3)).join(','),longitude:points.map(p=>p.lon.toFixed(3)).join(','),
   hourly:[speed,direction,extra].filter(Boolean).join(','),models:'gfs_seamless',wind_speed_unit:'ms',timeformat:'unixtime',
   start_date:kind==='rain'?new Date(c.stamp-2*H).toISOString().slice(0,10):day,end_date:day});
  const api=Date.now()-c.stamp>90*24*H?'historical-forecast-api':'api';
  const rows=await getJSON('https://'+api+'.open-meteo.com/v1/forecast?'+q,signal);
  if(!Array.isArray(rows)||rows.length!==25)throw Error('Wind sample incomplete');
  const us=[],vs=[],values=[];
  for(const row of rows){
   const h=row.hourly,i=h.time.indexOf(c.stamp/1000);
   const s=h[speed][i],deg=h[direction][i];
   if(i<0||!Number.isFinite(s)||!Number.isFinite(deg)||s<0||s>230)throw Error('No matching wind');
   us.push(-s*Math.sin(deg*R));vs.push(-s*Math.cos(deg*R));
   let value=extra?h[extra]?.[i]:s;
   if(kind==='rain'){
    const part=h[extra]?.slice(i-2,i+1);
    value=part?.length===3&&part.every(Number.isFinite)?part[0]+part[1]+part[2]:NaN;
   }
   if(!Number.isFinite(value))throw Error('No matching layer');
   values.push(value);
  }
  return {regional:true,read(lon,lat){
   const p=lens.point(lon,lat);if(!p)return null;
   const x=Globe.clamp(4*p[0]/width,0,3.99999),y=Globe.clamp(4*p[1]/height,0,3.99999);
   const i=Math.floor(y)*5+Math.floor(x);
   const at=g=>bilinear(g,i,i+1,i+5,i+6,x%1,y%1);
   return [at(us),at(vs),at(values)];
  }};
 }
 // Project an east/north vector into the tangent plane of the orthographic globe.
 function project(cam,lon,lat,u,v){
  const a=cam.lat*R,b=lat*R,d=(lon-cam.lon)*R;
  const dx=u*Math.cos(d)-v*Math.sin(b)*Math.sin(d);
  const dy=-u*Math.sin(a)*Math.sin(d)-v*(Math.cos(a)*Math.cos(b)+Math.sin(a)*Math.sin(b)*Math.cos(d));
  return [dx,dy];
 }
 function render(surface,color){
  let frame=0,last=0,points=[],vx,vy,nx,ny,w,h,step,enabled=false;
  const ctx=surface.getContext('2d'),g=color.getContext('2d');
  function stop(){cancelAnimationFrame(frame);frame=0;}
  function run(){
   if(!frame&&enabled&&points.length&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function spawn(p){
   p.x=Math.random()*w;p.y=Math.random()*h;p.age=24+Math.floor(Math.random()*76);
   return p;
  }
  function tick(now){
   frame=0;
   if(!enabled||document.hidden)return;
   run();if(now-last<32)return;
   const dt=Math.min(2,(now-last)/34);last=now;
   ctx.globalCompositeOperation='destination-out';ctx.fillStyle='rgba(0,0,0,.075)';ctx.fillRect(0,0,w,h);
   ctx.globalCompositeOperation='source-over';ctx.beginPath();
   for(const p of points){
    const x=p.x/step,y=p.y/step,i=Math.floor(x)+nx*Math.floor(y);
    if(--p.age<=0||p.x<0||p.x>=w||p.y<0||p.y>=h){spawn(p);continue}
    const dx=bilinear(vx,i,i+1,i+nx,i+nx+1,x%1,y%1);
    const dy=bilinear(vy,i,i+1,i+nx,i+nx+1,x%1,y%1);
    if(!Number.isFinite(dx+dy)){spawn(p);continue}
    const k=.34*dt/(1+Math.hypot(dx,dy)/17);
    ctx.moveTo(p.x,p.y);p.x+=dx*k;p.y+=dy*k;ctx.lineTo(p.x,p.y);
   }
   ctx.strokeStyle='rgba(240,255,252,.72)';ctx.lineWidth=1.05;ctx.stroke();
  }
  function clear(){
   stop();points=[];ctx.clearRect(0,0,surface.width,surface.height);g.clearRect(0,0,color.width,color.height);
  }
  function draw(cam,map,layer,hd){
   clear();w=surface.clientWidth;h=surface.clientHeight;
   if(!map||!w||!h)return;
   const lens=Globe.lens(cam,w,h),ratio=Math.min(hd?2:1.4,window.devicePixelRatio||1);
   surface.width=Math.round(w*ratio);surface.height=Math.round(h*ratio);
   ctx.setTransform(ratio,0,0,ratio,0,0);
   step=Math.max(hd?3:5,Math.ceil(Math.sqrt(w*h/110000)));
   nx=Math.ceil(w/step)+1;ny=Math.ceil(h/step)+1;
   color.width=nx;color.height=ny;
   const im=g.createImageData(nx,ny),[,low,high]=layers[layer];
   vx=new Float32Array(nx*ny).fill(NaN);vy=new Float32Array(nx*ny).fill(NaN);
   for(let y=0,i=0;y<ny;y++)for(let x=0;x<nx;x++,i++){
    const p=lens.invert(x*step,y*step);if(!p)continue;
    const row=map.read(p.lon,p.lat);if(!row)continue;
    const [u,v,value]=row,[dx,dy]=project(cam,p.lon,p.lat,u,v);
    vx[i]=dx;vy[i]=dy;
    if(layer==='none'||!Number.isFinite(value))continue;
    const j=Globe.clamp((value-low)/(high-low)*(colors.length-1),0,colors.length-1.00001);
    const a=colors[Math.floor(j)],b=colors[Math.floor(j)+1];
    for(let k=0;k<3;k++)im.data[i*4+k]=a[k]+(b[k]-a[k])*(j%1);
    im.data[i*4+3]=186;
   }
   g.putImageData(im,0,0);
   points=Array.from({length:Math.min(5600,Math.round(w*h/(hd?110:180)))},()=>spawn({}));
   run();
  }
  return {draw,clear,stop,play(value){enabled=value;if(value)run();else stop();}};
 }
 return {source,decode,render,globalMap,regional,layers,project,sample};
})();
