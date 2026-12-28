'use strict';
// Exercise class fits, time boundaries and all archived candidate calculations.
const assert=require('node:assert/strict');
const O=require('../app/assets/outlook'),T=require('../app/assets/terciles'),f=require('../research/fit');
const sites=require('../app/assets/sites.json'), fields=require('../research/fields.json');
const folds=require('../results/2.9/Folds.json'),model=require('../app/assets/calibration.json');
const earlier=require('../results/predictions.json'),candidate=require('../results/2.9/Forecasts.json');
assert.equal(earlier.length,432);assert.equal(candidate.length,432);
assert.deepEqual(folds[2024],model);
assert.deepEqual(sites.map(x=>x.site).sort((a,b)=>a-b),T.sites);
assert.throws(()=>f.fit(2025,24));
const close=(x,y)=>assert(Math.abs(x-y)<1e-10);
for(let y=2020;y<=2024;y++){
  const expected=folds[y];assert.equal(expected.rows,(y-2017)*72);
  assert.equal(expected.through,y);assert.deepEqual(f.fit(y,24),expected);
  // Remove every future rainfall label and forecast grid, then refit.
  const saved=sites.map(s=>s.history.p);
  sites.forEach(s=>s.history.p=s.history.p.slice(0,12*(y-1980)));
  const tail=Object.entries(fields).filter(([k])=>Number(k.slice(0,4))>y);
  for(const [k] of tail) delete fields[k];
  try {assert.deepEqual(f.fit(y,24),expected);}
  finally {sites.forEach((s,j)=>s.history.p=saved[j]);Object.assign(fields,Object.fromEntries(tail));}
}
console.log('PASS five fits unchanged when observations and forecast fields after each cutoff are removed.');
let veto=0,protect=0,zero=0;
const seen=new Set();
for(const [j,p] of earlier.entries()){
  const a=candidate[j],id=p.site,site=sites.find(s=>s.site===id), t=O.index(p.target),g=f.grid(t,id);
  assert.equal(a.site,id);assert.equal(a.target,p.target);assert.equal(O.index(a.issue),t-1);
  assert.equal(a.through,Math.min(+a.target.slice(0,4)-1,2024));
  seen.add(a.target+'/'+id);
  const m=folds[a.through],base={...f.climatology(site,t),enabled:true,prob:p.prob27};
  const nm=[],cf=[];nm[23]=cf[23]=t-1;nm[id]=g.local;cf[id]=g.alt;
  nm[24+Math.floor(id/5)]=g.province;cf[24+Math.floor(id/5)]=g.altProvince;
  nm[20]=g.sea;nm[21]=g.bay;nm[22]=g.plains;cf[22]=g.coast;
  const grids={NMMEprate:{[p.target]:nm},CFSv2prate:{[p.target]:cf}};
  assert.deepEqual(T.read(grids,t-1,t,id),g);
  cf[23]--;assert.equal(T.read(grids,t-1,t,id),null);cf[23]++;
  nm[24+Math.floor(id/5)]=null;assert.equal(T.read(grids,t-1,t,id),null);
  const test=(b=base,z=g,fit=m,i=id,month=t)=>T.run(b,z,fit,i,month);
  const r=test();assert(r);assert.deepEqual(r.g,a.g);
  for(const k of ['weights','raw','veto','protect','local','index'])assert.deepEqual(r[k],a[k]);
  assert.deepEqual(r.prob,a.prob29);assert.equal(r.value,a.mm29);
  close(O.sum(r.prob),1);close(O.sum(r.curve),1);
  assert(r.value>=Math.min(...base.base)-1e-9 && r.value<=Math.max(...base.base)+1e-9);
  r.prob.forEach((v,k)=>{assert(v>=0&&v<=1);if(base.prior[k]===0){zero++;assert.equal(v,0);}});
  if(r.veto){veto++;assert.deepEqual(r.prob,base.prob);}
  if(r.protect){protect++;assert.equal(O.vote(base.prob),1);assert.equal(O.vote(r.prob),1);}
  for(const name of ['local','alt','province','altProvince','coast','sea','plains','bay']){
    assert.equal(test(base,{...g,[name]:NaN}),null);
  }
  assert.equal(test({...base,enabled:false}),null);
  assert.equal(test({...base,prob:[.5,.5,.1]}),null);
  assert.equal(test(base,{...g,issue:t-2}),null);
  assert.equal(test(base,g,{...m,through:Number(a.target.slice(0,4))}),null);
  assert.equal(test(base,{...g,id:3},m,3),null);
  assert.equal(test(base,{...g,issue:t+4,target:t+5},m,id,t+5),null);
  for(const name of T.names)assert.equal(test(base,g,{...m,[name]:[]}),null);
}
assert.equal(seen.size,432);assert.equal(veto,198);assert.equal(protect,34);
assert.equal(T.binary([1],[6],0),0);assert.equal(T.binary([1],[-6],1),1);
console.log('PASS all 432 issue dates, three class fits, probabilities, amounts and normalized curves.');
console.log('PASS',veto,'unchanged under disagreement,',protect,'near calls protected,',zero,'zero priors retained.');
console.log('PASS invalid field, date, site, season, fit cutoff, model and probability input rejected.');
