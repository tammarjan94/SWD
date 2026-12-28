'use strict';
// Forecast generation never reads a target label, evaluation table, satellite file or weather observation for the test period.
const f=require('./fit'),O=require('../app/assets/outlook'), T=require('../app/assets/terciles');
const fs=require('node:fs'), path=require('node:path'),assert=require('node:assert/strict');
const points=require('../app/assets/sites.json'), previous=require('../results/predictions.json');
const put=(file,obj)=>fs.writeFileSync(path.join(__dirname,'..',file),JSON.stringify(obj));
const fitted={},rows=[];
for(let through=2020;through<=2024;through++)fitted[through]=f.fit(through,24);
put('app/assets/calibration.json',fitted[2024]);
put('results/2.9/Folds.json',fitted);
for(const r of previous){
 const {site:id,issue,target,prob27}=r;
 const t=O.index(target),y=+target.slice(0,4);
 assert.equal(O.index(issue),t-1);
 const model=fitted[Math.min(y-1,2024)];
 const site=points.find(p=>p.site===id), base=f.climatology(site,t);
 assert.deepEqual(r.cuts,base.cuts);assert.deepEqual(r.prior,base.prior);
 const g=f.grid(t,id);
 const v=T.run({...base,enabled:true,prob:prob27},g,model,id,t);
 assert(v);assert(Math.abs(O.sum(v.prob)-1)<1e-9);
 rows.push({site:id,target,issue,through:model.through,prob29:v.prob,mm29:v.value,raw:v.raw,
   weights:v.weights,index:v.index,local:v.local,veto:v.veto,protect:v.protect,g});
}
assert.equal(rows.length,432);
put('results/2.9/Forecasts.json',rows);
console.log('PASS 432 forecasts including 144 from a common fit ending December 2024.');
