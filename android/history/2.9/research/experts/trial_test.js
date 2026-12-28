'use strict';
// Cross-check the browser calculator against the independently implemented offline fit.
const t=require('./trial'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const meta=JSON.parse(fs.readFileSync(process.argv[2]));
const rows=require('../../results/experts/Issued.json');
const a=require('../../results/predictions.json'),b=require('../../results/2.9/Forecasts.json');
const fc=require('./forecast.json');
let n=0,m=0,max=0;
for(const [key,r] of Object.entries(fc).slice(-8)){
 const ym=key.slice(0,4)+'0'+(+key.slice(-1)-1),grids=[];
 for(const model of Object.keys(r)){
  if(model==='NMME')continue;
  const name=model+'.prate.'+ym+'.ENSMEAN.anom.nc';
  const p=path.join(process.argv[model==='CFSv2'?3:4],name),f=fs.readFileSync(p);
  const buf=f.buffer.slice(f.byteOffset,f.byteOffset+f.length);
  const g=t.parse(buf,name,ym,meta);
  for(const part of ['point','area'])for(const k in g[part]){
   assert(Math.abs(g[part][k]-r[model][part][k])<1e-9);
  }
  assert.throws(()=>t.parse(buf.slice(0,buf.byteLength-1),name,ym,meta));
  assert.throws(()=>t.parse(buf,name,'202005',meta));
  grids.push(g);m++;
 }
 const header='issued_pkt,target,site,low,high,main_below,main_near,main_above,main_mm,trial_below,trial_near,trial_above,trial_mm,v29_below,v29_near,v29_above,v29_mm,era5_mm';
 const lines=[header];
 a.forEach((v,i)=>{if(v.target===key)lines.push([v.issue+'-19',v.target,v.site,...v.cuts,...v.prob27,v.mm27,...v.prob28,v.mm28,...b[i].prob29,b[i].mm29,''].join(','))});
 const csv=lines.join('\n'),prior=t.batch(csv,ym,meta);
 if(key==='2025-06')fs.writeFileSync(path.join(path.dirname(process.argv[2]),'pair.csv'),csv);
 assert.throws(()=>t.batch(csv+'12',ym,meta));
 assert.throws(()=>t.batch(lines.slice(0,18).join('\n'),ym,meta));
 assert.throws(()=>t.batch([...lines.slice(0,18),lines[1]].join('\n'),ym,meta));
 assert.throws(()=>t.predict(grids.slice(0,2),meta,+key.slice(-1),prior));
 assert.throws(()=>t.predict([...grids,grids[0]],meta,+key.slice(-1),prior));
 for(const z of t.predict(grids,meta,+key.slice(-1),prior)){
  const q=rows.find(v=>v.target===key&&v.site===z.site);
  for(const k of ['raw','prob']){
   assert.equal(t.top(q[k]),t.top(z[k]));
   max=Math.max(max,...q[k].map((v,i)=>Math.abs(v-z[k][i])));
  }
  assert(Math.abs(z.mm-q.mm)<1e-7);n++;
 }
}
assert(n===144&&max<1e-10);
console.log('PASS '+m+' individual model files / 8 issues / 144 matching raw and paired forecasts. Maximum probability error '+max);
console.log('PASS wrong dates, malformed grids, too few groups, duplicate files, verified rows and missing or duplicate sites rejected.');
