'use strict';
// Does not read any 2025–26 outcomes, casebooks or post-event tracks.
const path = require('path'), fs=require('fs'), assert = require('assert').strict;
const app = '../app/assets/';
const O=require(app+'outlook.js'), M=require(app+'summer.js');
const sites=require(app+'sites.json'), climate=require(app+'climate.json'),skill=require(app+'skill.json');
const model=require(app+'forest.json'), archive=require('./archive27.json'), data=require('./fields.json');
const rows=[];
for (const [target,d] of Object.entries(data)) {
  if (target<'2021-01') continue;
  const t=O.index(target), issue=O.index(d.issue);
  assert.equal(issue,t-1);
  const a=d.NMMEprate[1], b=d.NMMEprate[0];
  const fields={target:t,issue,coast:d.CFSv2prate[1].box.coast,arabian:a.box.arabian,plains:b.box.punjab};
  const F=Object.fromEntries(['nao','ao','nino','dmi'].map(k=>[k,climate.indices[k].slice(0,issue)]));
  const cfg={model,sites,indices:F,weights:skill.weights,basin:()=>({sea:d.sea,areas:[a.box.arabian,a.box.bay]}),
    external:(month,site)=>month===t?a.local[site]:null,guidance:()=>fields};
  const f=O.features(F,issue,1,1);
  assert(f.ready);
  for (const p of sites) {
    let next;
    if (target<'2025-01') {
      // 2.7's historical forest is not in the APK. Use archived forecasts, never the 2024 forest on these years.
      const prev=archive.find(r=>r.site===p.site && r.target===target);assert(prev);
      const prob=prev.prob.map(v=>v/O.sum(prev.prob));
      const base=O.predict(p,f,'p',null);
      next=M.apply({...base,enabled:true,prob,value:prev.mm},t,fields);
    } else {
      assert.equal(model.year,2024);
      next=M.predict(p,f,skill.gates,cfg);
    }
    const z=next.comparison; assert(z&&Number.isFinite(next.value));
    assert(Math.abs(O.sum(next.prob)-1)<1e-10);
    rows.push({target,site:p.site,issue:d.issue,prob27:z.prob27,mm27:z.mm27,prob28:next.prob,mm28:next.value,
      norm:next.norm,cuts:next.cuts,prior:next.prior,coast:z.coast,arabian:z.arabian,plains:z.plains,delta:z.delta,blocked:z.blocked});
  }
}
assert.equal(rows.length,432);
fs.writeFileSync(path.join(__dirname,'../results/predictions.json'),JSON.stringify(rows));
console.log('Predicted',rows.length,'point-months. Includes',rows.filter(r=>r.target>='2025-01').length,'newer point-months.');
