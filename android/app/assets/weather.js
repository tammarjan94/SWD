'use strict';
const Weather=(()=>{
 const home={name:'Shadi Palli',area:'Sindh, Pakistan',lat:25.5210332,lon:69.2308432,tz:'Asia/Karachi'};
 const prof='precipitation,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,total_column_integrated_water_vapour,cape,convective_inhibition,relative_humidity_850hPa,relative_humidity_700hPa,wind_direction_850hPa,wind_direction_700hPa,wind_gusts_10m,geopotential_height_500hPa,wind_speed_250hPa,wind_direction_250hPa,wind_speed_500hPa,wind_direction_500hPa,temperature_500hPa,temperature_850hPa,temperature_2m,dew_point_2m,relative_humidity_925hPa,pressure_msl';
 const models='gfs_seamless,ecmwf_ifs,icon_global';
 const coords=p=>({latitude:p.lat,longitude:p.lon});
 const valid=p=>p&&ok(p.lat)&&ok(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180&&typeof p.name==='string';
 const key=p=>p.lat.toFixed(5)+','+p.lon.toFixed(5);
 const wrap=x=>((x+540)%360)-180;
 function ring(p){
  // Keep the exact 5.6 neighbourhood at the original centre. Elsewhere use a 20 km great-circle radius.
  if(p.lat===home.lat&&p.lon===home.lon)return {latitude:p.lat+',25.701,25.648,25.521,25.394,25.341,25.394,25.521,25.648',longitude:p.lon+',69.231,69.372,69.430,69.372,69.231,69.090,69.032,69.090'};
  const r=Math.PI/180,phi=p.lat*r,d=20/6371,lat=[p.lat],lon=[p.lon];
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   const y=Math.asin(Math.max(-1,Math.min(1,Math.sin(phi)*Math.cos(d)+Math.cos(phi)*Math.sin(d)*Math.cos(a))));
   const dl=Math.atan2(Math.sin(a)*Math.sin(d)*Math.cos(phi),Math.cos(d)-Math.sin(phi)*Math.sin(y));
   lat.push((y/r).toFixed(5));lon.push(wrap(p.lon+dl/r).toFixed(5));
  }
  return {latitude:lat.join(','),longitude:lon.join(',')};
 }
 async function net(route,query,signal,mode='json'){
  const u='/net/'+route+'?'+new URLSearchParams(query);
  const cancel=new AbortController(),stop=()=>cancel.abort();
  if(signal?.aborted)stop();
  signal?.addEventListener('abort',stop);
  const id=setTimeout(stop,mode==='json'?22000:30000);
  try{
   const r=await fetch(u,{signal:cancel.signal,cache:'no-store'});
   if(!r.ok)throw Error('Source unavailable');
   if(mode==='image')return {blob:await r.blob(),warning:r.headers.get('X-Image-Warning')||''};
   if(mode==='xml')return await r.text();
   const o=await r.json();if(!o||o.error)throw Error('Invalid response');return o;
  }finally{clearTimeout(id);signal?.removeEventListener('abort',stop)}
 }
 function zone(...names){
  for(const timeZone of names)if(timeZone)try{new Intl.DateTimeFormat('en',{timeZone});return timeZone}catch(e){}
  return 'UTC';
 }
 function isoIn(ms,tz){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',hour12:false}).formatToParts(new Date(ms));
  const d={};for(const p of parts)d[p.type]=p.value;
  return d.year+'-'+d.month+'-'+d.day+'T'+(d.hour==='24'?'00':d.hour)+':'+d.minute;
 }
 function requests(p,ms){
  const where=coords(p),utc={...where,timezone:'GMT'},base={...utc,forecast_hours:25},cycle=Math.floor((ms-6*HO)/(12*HO))*12*HO;
  const r={
   wx:['wx',{...where,timezone:'auto',timeformat:'unixtime',current:'temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,apparent_temperature,relative_humidity_2m,pressure_msl,weather_code,is_day,cloud_cover,precipitation',hourly:'temperature_2m,wind_speed_10m,wind_direction_10m,visibility,uv_index,weather_code,is_day,dew_point_2m,cloud_cover',forecast_days:3,daily:'sunrise,sunset,temperature_2m_max,temperature_2m_min'}],
   url:['wx',{...base,models:'gfs_seamless',hourly:prof,wind_speed_unit:'kmh'}],
   near:['wx',{...ring(p),timezone:'GMT',forecast_hours:25,hourly:'precipitation',models}],
   ens:['members',{...base,hourly:'precipitation',models:'gfs025'}]
  };
  ['newer','older','earlier'].forEach((k,i)=>{
   const at=cycle-i*12*HO;
   r[k]=['runs',{...utc,hourly:'precipitation',models,run:ISO16(at)},at];
  });
  return r;
 }
 function prep(raw,p,ms){
  const tz=zone(p.tz,raw.wx?.timezone),times=raw.url?.hourly?.time;
  let start=Date.parse((times?.[0]||'')+'Z');
  if(!ok(start)||start>ms+60000||ms-start>=HO+60000)start=Math.floor(ms/HO)*HO;
  const utc=seq(25).map(i=>ISO16(start+i*HO));
  // The reference parser needs 25 consecutive whole-hour labels. Preserve the 25 absolute
  // instants through DST / half-hour zones. Use actual UTC instants for all displayed times.
  const first=Date.parse(isoIn(start,tz).slice(0,13)+':00Z');
  const labels=seq(25).map(i=>ISO16(first+i*HO));
  function align(z){
   const h=z?.hourly,i=h?.time?.indexOf(utc[0]);if(!(i>=0)||!utc.every((v,j)=>h.time[i+j]===v))return null;
   const a={time:labels};
   for(const k of Object.keys(h))if(k!=='time'&&Array.isArray(h[k]))a[k]=h[k].slice(i,i+25);
   return {hourly:a,hourly_units:z.hourly_units};
  }
  const packet={url:align(raw.url),near:Array.isArray(raw.near)&&raw.near.length===9?raw.near.map(align):null,ens:align(raw.ens)};
  for(const k of ['newer','older','earlier']){packet[k]=align(raw[k]);packet[k+'At']=raw[k+'At']}
  const currentTime=raw.wx?.current?.time*1000;
  const wx=ok(currentTime)&&currentTime>=ms-90*60000&&currentTime<=ms+15*60000?raw.wx:null;
  return {p,tz,stamp:ms,start,packet,wx};
 }
 async function load(p,signal,partial){
  const req=requests(p,Date.now()),raw={};
  await Promise.all(Object.entries(req).map(async([k,[route,q,at]])=>{
   raw[k]=await net(route,q,signal).catch(()=>null);
   if(at)raw[k+'At']=at;
   if(k==='wx'&&raw.wx?.current && !signal.aborted)partial(prep({wx:raw.wx},p,Date.now()));
  }));
  if(signal.aborted)throw Error('Cancelled');
  return prep(raw,p,Date.now());
 }
 const local=s=>{
  const m=s.match(/^\s*([+-]?\d+(?:\.\d+)?)\s*[, ]\s*([+-]?\d+(?:\.\d+)?)\s*$/);
  if(!m)return null;let r={lat:+m[1],lon:+m[2],name:'Pinned location',area:'Coordinates'};return valid(r)?r:null;
 };
 async function search(s,signal){
  let reply=await net('search',{name:s,count:16,language:'en',format:'json'},signal);
  return (reply.results||[]).map(r=>({name:r.name,area:[r.admin1,r.country].filter((v,i,a)=>v&&a.indexOf(v)===i).join(', '),lat:r.latitude,lon:r.longitude,tz:r.timezone})).filter(valid);
 }
 return {home,valid,ring,key,load,prep,net,requests,zone,isoIn,local,search,wrap};
})();
