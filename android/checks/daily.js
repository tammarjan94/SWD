'use strict';
// Behavioural regression against supplied baseline, using synthetic weather packets (not an accuracy study).
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
function build(dir) {
  const c=vm.createContext({console,URLSearchParams,Date,Intl});
  vm.runInContext(['engine.js','weather.js'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n')+
      '\nglobalThis.process56=(raw,when)=>{const prepared=Weather.prep(raw,Weather.home,when);return {plan:Weather.requests(Weather.home,when),forecast:liveClassic(prepared.packet)}}',c);
  return c.process56;
}
const left=build(process.argv[2]),right=build(path.resolve(__dirname,'../app/assets'));
const when=Date.UTC(2026,6,12,4,10),hour=36e5;
const time=Array.from({length:25},(_,i)=>new Date(when-600000+i*hour).toISOString().slice(0,16));
const array=f=>time.map((_,i)=>f(i));
const fields=['gfs_seamless','ecmwf_ifs','icon_global'];
const kinds=new Set();
for(let id=0;id<96;id++){
  const w=id%8,wet=[0,.08,.4,2,6,12,21,0][w],j=1+(id*7%21);
  const rain=(scale,lag)=>array(i=>i>=j+lag&&i<j+lag+1+(id%5)?wet*scale:0);
  const zone=(p,l)=>({hourly:{time,...Object.fromEntries(fields.map((k,i)=>['precipitation_'+k,rain(p*(i===0?1:i===1?.7:1.25),l+i%2)]))}});
  const h={time,precipitation:rain(1,0)};
  const conditions={cloud_cover:68,cloud_cover_low:40,cloud_cover_mid:35,cloud_cover_high:70,total_column_integrated_water_vapour:38+w*4,
      cape:id%2?1100:38,convective_inhibition:40,relative_humidity_850hPa:78,relative_humidity_700hPa:71,relative_humidity_925hPa:73,
      wind_direction_850hPa:200,wind_direction_700hPa:300,wind_gusts_10m:w===7?90:32,geopotential_height_500hPa:w===6?5700:5880,
      wind_speed_250hPa:105,wind_direction_250hPa:280,wind_speed_500hPa:54,wind_direction_500hPa:250,temperature_500hPa:w===6?-15:-3,
      temperature_850hPa:24,temperature_2m:32,dew_point_2m:27,pressure_msl:999,weather_code:wet>6?95:3};
  for(const [k,v] of Object.entries(conditions))h[k]=array(()=>v);
  const raw={url:{hourly:h},near:Array.from({length:9},(_,i)=>zone(i===3?1.9:1,i%3-1)),
      ens:{hourly:{time,...Object.fromEntries(Array.from({length:30},(_,i)=>['precipitation_member'+(i+1),rain(i%3,i%3-1)]))}}};
  for(const [idx,k] of ['newer','older','earlier'].entries()){
    raw[k]=zone(1+idx/2,idx);raw[k+'At']=Math.floor(when/(12*hour))*12*hour-idx*12*hour;
  }
  if(id%5===0)delete raw.ens;
  if(id%7===0)delete raw.near;
  if(id%11===0)delete raw.newer;
  const a=left(structuredClone(raw),when),b=right(structuredClone(raw),when);
  assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(b.forecast.q.scene56.blocks.length,8);
  kinds.add(b.forecast.q.scene56.kind);
}
assert(kinds.size>=3);
console.log('PASS 96 synthetic TJ Rain 5.6 packets against supplied baseline, 768 three-hour windows, '+kinds.size+' output types. Zero differences.');
