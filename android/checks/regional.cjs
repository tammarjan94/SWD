'use strict';
// Offline regression inputs only. Run from source. None of the fixtures or reference points ship in the APK.
const fs=require('fs'),zlib=require('zlib'),path=require('path'),assert=require('assert/strict'),vm=require('vm');
const load=file=>vm.runInNewContext(fs.readFileSync(file,'utf8')+'\n;Synoptic');
const S=load(path.join(__dirname,'../app/assets/synoptic.js')),previous=process.argv[2]?load(process.argv[2]):null;
const home=[25.5210332,69.2308432];
const replays=[
 ['gfs_seamless',...home,340,'WD'],
 ['ecmwf_ifs025',...home,340,'WD'],
 ['neargfs_seamless',34,66,145,'WD'],
 ['winter',32,66,340,'WD'],
 ['tropgfs_seamless',-15.3,-148.9,145,'low',-15.3,-148.9],
 ['remal',19,88,145,'low',19.8,89.3],
 ['dana',19,88,145,'low',19.8,87.5],
 ['bipar',21,65,145,'low',22,66.7]
];
function decode({keys,units,times,index,data}){
 return data.map(([latitude,longitude,values])=>{
  const hourly={time:times};
  keys.forEach((key,col)=>{
   const a=Array(times.length).fill(null);
   index.forEach((slot,row)=>a[slot]=values[row][col]);hourly[key]=a;
  });
  return {latitude,longitude,hourly_units:units,hourly};
 });
}
for(const [id,lat,lon,step,expected,x,y] of replays){
 const sample=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'data',id+'.json.gz'))));
 const time=sample.utc*1000,raw=decode(sample.fields),g=S.grid({lat,lon},step),fix=x==null?null:{lat:x,lon:y};
 const choose=report=>{
  const list=report.tracks.filter(t=>t.points[0]&&(!fix||t.type==='low'));
  return list.sort((a,b)=>fix?S.km(a.points[0],fix)-S.km(b.points[0],fix):b.rank-a.rank)[0];
 };
 const report=S.build(raw,g,time),t=choose(report);
 assert.equal(report.count,221);
 assert(t&&t.points[0],id);
 assert.equal(t.wd?'WD':t.type,expected,id);
 const p=t.points[0],m=S.mesh(p,g);
 const pos=S.refine(p,m,decode(sample.patch));
 assert(pos,id);
 if(pos.diffuse){
  assert.equal(t.type,'low');
  assert(S.km(p.basin,pos)<.01);
 }else assert.equal(pos.fine,step===145?45:90);
 if(['remal','tropgfs_seamless'].includes(id))assert(pos.diffuse);
 if(id==='bipar')assert.equal(pos.fine,45);
 const fmt=(kind,q)=>kind+' '+q.lat.toFixed(2)+' / '+q.lon.toFixed(2)+(fix?' ('+Math.round(S.km(q,fix))+' km)':'');
 const prev=previous?choose(previous.build(raw,previous.grid({lat,lon},step),time)):null;
 if(!fix&&id!=='winter'){
  assert(pos.lat>=35&&pos.lat<=36.5&&pos.lon>63&&pos.lon<65);
  assert(!report.tracks.some(a=>a.type==='uac'&&a.points[0]&&Math.abs(a.points[0].lat-31)<2&&Math.abs(a.points[0].lon-68)<2));
 }
 console.log('PASS',id,new Date(time).toISOString(),prev?fmt(prev.wd?'WD':prev.type,prev.points[0])+' ->':'',fmt(expected,p),'->',fmt(pos.diffuse?'broad low':'local grid',pos));
}
console.log(replays.length,'model replays passed. Distances, where shown, are model offsets from dated agency positions.');
