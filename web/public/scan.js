'use strict';
// Port of Scan.java. Decode the real images on the device, never fill a missing time slot.
const WebScan=(()=>{
 const {N,east,north,dir,MIN,frame,evaluate}=WebMotion;
 const recent=(now,t,age)=>t>0&&now>=t-MIN&&now-t<=age*MIN;
 const fix=x=>x.toFixed(6);
 const cache=new Map();
 function latest(xml,id){
  const i=xml.indexOf('<Name>'+id+'</Name>');if(i<0)return 0;
  const r=xml.slice(i,xml.indexOf('</Layer>',i)).match(/<Dimension[^>]*name="time"[^>]*default="([^"]+)"/);
  return r?Date.parse(r[1])||0:0;
 }
 async function pixels(route,query,expected,size,signal){
  const {blob,warning}=await Weather.net(route,query,signal,'image');
  const warn=warning.match(/time=([0-9:.TZ-]+)/);
  if(expected&&warn&&Math.abs(Date.parse(warn[1])-expected)>30000)throw Error('Wrong scan time');
  const im=await createImageBitmap(blob);
  try{
   if(im.width!==size||im.height!==size)throw Error('Wrong image dimensions');
   const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
   const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
   return g.getImageData(0,0,size,size).data;
  }finally{im.close()}
 }
 async function eum(lat,lon,id,t,signal){
  const dy=N*2/222.39,dx=dy/Math.cos(lat*Math.PI/180),bbox=[lon-dx,lat-dy,lon+dx,lat+dy].map(fix).join(',');
  const raw=await pixels('eu',{service:'WMS',version:'1.1.1',request:'GetMap',layers:id,styles:'',srs:'EPSG:4326',bbox,width:N,height:N,format:'image/png',transparent:'true',time:new Date(t).toISOString().replace('.000Z','Z')},t,N,signal);
  const g=new Uint8Array(N*N),flash=id.endsWith('li_afa');
  for(let i=0;i<g.length;i++)g[i]=raw[4*i+3]<90?0:flash?1:1+Math.floor((510-raw[4*i]-raw[4*i+1])/70);
  return frame(t,g);
 }
 async function radar(lat,lon,item,signal){
  const path=item.path,z=Math.abs(lat)>54?5:6;
  if(!/^\/v2\/radar\/[a-zA-Z0-9_-]{1,64}$/.test(path))throw Error('Invalid radar path');
  const raw=await pixels('tile',{path,z,lat:fix(lat),lon:fix(lon)},0,256,signal);
  const g=new Uint8Array(N*N),scale=256*(1<<z)/(2*Math.PI),origin=lat*Math.PI/180;
  const merc=t=>Math.log(Math.tan(Math.PI/4+t/2)),cy=merc(origin);
  for(let i=0;i<g.length;i++){
   const x=Math.floor(128+scale*east(i)/(6371*Math.cos(origin))),y=Math.floor(128-scale*(merc(origin+north(i)/6371)-cy));
   if(x<0||x>=256||y<0||y>=256)continue;
   const alpha=raw[(x+256*y)*4+3];
   if(alpha>=145)g[i]=alpha<200?1:alpha<240?2:3;
  }
  return frame(item.time*1000,g);
 }
 async function cached(k,fn){
  if(cache.has(k))return cache.get(k);
  const f=await fn();cache.set(k,f);if(cache.size>36)cache.delete(cache.keys().next().value);return f;
 }
 async function report(lat,lon,signal){
  const now=Date.now(),useLi=Math.abs(lat)<70&&Math.abs(lon)<70;
  const layer=Math.abs(lat)>59||lon>=97||lon< -37?null:lon>=25?'msg_iodc:h63':'msg_fes:h60b';
  const index=(useLi||layer)?await Weather.net('eu',{service:'WMS',request:'GetCapabilities',version:'1.3.0'},signal,'xml').catch(()=>''):'';
  const newest=layer?latest(index,layer):0,lastFlash=latest(index,'mtg_fd:li_afa');
  const rain=recent(now,newest,60),light={covered:useLi,edge:Math.abs(lat)>60||Math.abs(lon)>60,frames:0};
  const prefix=fix(lat)+','+fix(lon)+'/',li=[],jobs=[],masks=Array(8).fill(null);
  if(useLi&&recent(now,lastFlash,30))for(let i=0;i<3;i++)li.push(eum(lat,lon,'mtg_fd:li_afa',lastFlash-5*i*MIN,signal).catch(()=>null));
  if(rain)for(let i=0;i<8;i++){
   const t=newest-i*15*MIN;jobs.push(cached(prefix+layer+t,()=>eum(lat,lon,layer,t,signal)).catch(()=>null));
  }
  else if(Math.abs(lat)<72){
   const resp=await Weather.net('radar',{},signal).catch(()=>null),past=resp?.radar?.past||[];
   if(recent(now,past.at(-1)?.time*1000,32))for(const item of past.slice(-8).reverse())jobs.push(cached(prefix+item.path,()=>radar(lat,lon,item,signal)).catch(()=>null));
  }
  (await Promise.all(jobs)).forEach((x,i)=>{masks[7-i]=x});
  let near=Infinity;
  for(const f of await Promise.all(li)){
   if(!f||!recent(now,f.time,35))continue;
   if(!light.frames++)light.at=f.time;
   for(let j=0;j<f.weight.length;j++)if(f.weight[j]){
    const x=east(j),y=north(j),km=Math.hypot(x,y);
    if(km<=145&&km<near){near=km;Object.assign(light,{km:Math.round(km),x,y,detected:f.time,side:dir(x,y)})}
   }
  }
  if(signal.aborted)throw Error('Cancelled');
  return {...evaluate(masks,Date.now()),step:rain?15:10,slots:8,lat,lon,checked:Date.now(),light,
    provider:rain?(layer.endsWith('h63')?'H SAF H63':'H SAF H60B'):jobs.length?'RainViewer radar':'No recent feed'};
 }
 return {report};
})();
