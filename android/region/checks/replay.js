'use strict';
const assert=require('assert'),path=require('path'),fs=require('fs');
const A=path.resolve(process.argv[2]||path.join(__dirname,'../../app/assets'));
const {forecast,category}=require(A+'/frozen.js'),book=require(A+'/frozen.json'),observed=require(A+'/verification.json');
const tests=require('./expect.json'),cats=['Below','Near','Above'],groups={};
let diff=0,protectedCount=0;
for(const row of tests){
 const [year,reg,src]=row.key.split('/'),truth=observed[row.key],ref=src.startsWith('climat')?'climat':src;
 const p=forecast(book,year,reg,src),s=forecast(book,year,reg,src,true);
 for(const v of [p,s])assert(Math.abs(v.values.slice(1).reduce((a,b)=>a+b)-v.values[0])<1e-7);
 const g=groups[ref]??=[0,0,0,0];
 for(let i=0;i<5;i++){
  const delta=Math.max(Math.abs(row.expected[i]-p.values[i]),Math.abs(row.common[i]-s.values[i]));
  assert(delta<1e-6,row.key+' '+i+' '+delta);diff=Math.max(diff,delta);
  const tag=v=>cats[category(v,p.lo[i],p.hi[i])]??null;
  assert.strictEqual(tag(p.values[i]),row.labels[i],row.key);
  if(truth[i]==null)continue;
  assert.strictEqual(tag(truth[i]),row.actual[i]);const hit=row.labels[i]===row.actual[i];
  if(!i&&row.prior){assert(hit);protectedCount++}
  g[i?3:1]++;if(hit)g[i?2:0]++;
 }
}
assert(!forecast(book,2027,1));assert(!forecast(book,2026,0));
assert.strictEqual(tests.length,435);assert.strictEqual(protectedCount,84);
assert.deepStrictEqual(groups,{era:[87,90,174,360],chirp:[78,90,151,360],chirps:[82,90,184,360],climat:[62,74,158,299],gpcc:[83,90,188,360]});
console.log('PASS • 435 seasonal and 1,740 monthly forecasts in each of two modes. Maximum deviation (mm)',diff);
console.log('PASS • All 84 previously correct R4 ERA5 seasonal classifications preserved. No unissued year.');
console.log('Reference, seasonal hits, available, monthly hits, available');for(const k in groups)console.log(k,...groups[k]);
