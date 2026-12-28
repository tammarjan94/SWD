'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=path.resolve(__dirname,'../app/assets');
const O=require(app+'/outlook'),R=require(app+'/rainfall'),M=require(app+'/summer');
const sites=require(app+'/sites.json'),skill=require(app+'/skill.json'),model=require(app+'/forest.json'),F=require(app+'/climate.json').indices;
const raw=process.argv[2]&&path.resolve(process.argv[2]),old=process.argv[3]&&path.resolve(process.argv[3]);
const fields=require('../research/fields.json'),expected=require('../results/predictions.json');
const read=(file,dir=app)=>fs.readFileSync(path.join(dir,file),'utf8');
const browser=vm.createContext({console,TextDecoder,Date,Outlook:O,Rainfall:R,Monsoon28:M});
vm.runInContext(read('seasondata.js')+'\n'+read('lab.js')+'\nglobalThis.L=Lab; globalThis.D=SeasonData',browser);
const L=browser.L,D=browser.D;
function same(a,b){assert(Math.abs(a-b)<1.e-8,JSON.stringify([a,b]))}
function field(model,initial,vintage) {
  const filename=model+'.prate.'+initial+'.ENSMEAN.anom.nc';
  const buf=fs.readFileSync(path.join(raw,filename)),data=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength);
  assert.throws(()=>D.readCpc(data.slice(0,-1),model,'prate',vintage,sites));
  assert.throws(()=>D.readCpc(data,model,'prate',vintage-1,sites));
  return D.readCpc(data,model,'prate',vintage,sites);
}
let pass=0,compared=0;
for (const [date,data] of Object.entries(fields)) {
  if (date<'2021-01')continue;
  const target=O.index(date),issue=target-1,initial=O.key(issue).replace('-','');
  const a=data.NMMEprate[1],b=data.CFSv2prate[1];
  let sea=data.sea;
  let values={issue,target,coast:b.box.coast,arabian:a.box.arabian,plains:data.NMMEprate[0].box.punjab};
  if (raw) {
    const nm=field('NMME',initial,issue),cf=field('CFSv2',initial,issue);
    values=L.fields({NMMEprate:nm,CFSv2prate:cf},issue,target);
    assert(values);same(values.coast,b.box.coast);same(values.arabian,a.box.arabian);same(values.plains,data.NMMEprate[0].box.punjab);
    same(nm[date][21],a.box.bay);
    for (const s of sites) {
      same(nm[date][s.site],a.local[s.site]);same(cf[date][s.site],b.local[s.site]);
    }
    assert.equal(L.fields({NMMEprate:nm},issue,target),null);
    const text=read(date.slice(0,4)+'.asc',raw);
    sea=D.readSea(text,(issue-1)%12);
    sea.forEach((x,i)=>same(x,data.sea[i]));
    assert.throws(()=>D.readSea(text.slice(0,234),0));
    cf[date][23]--; assert.equal(L.fields({NMMEprate:nm,CFSv2prate:cf},issue,target),null);
    cf[date][23]++;cf[date][22]=null;assert.equal(L.fields({NMMEprate:nm,CFSv2prate:cf},issue,target),null);
    pass++;
  }
  if (date<'2025-01')continue;
  const cfg={model,sites,weights:skill.weights,indices:F,external:(t,id)=>t===target?a.local[id]:null,
      basin:()=>({areas:[a.box.arabian,a.box.bay],sea}),guidance:()=>values};
  const batch=L.generate(sites,issue,{runtime:cfg,gates:skill.gates},O.key(issue)+'-16');
  assert(batch && batch.rows.length===18);
  assert.equal(L.generate(sites,issue,{runtime:{...cfg,guidance:()=>null}},O.key(issue)+'-16'),null);
  assert.equal(L.generate(sites,issue,{runtime:cfg},date+'-01'),null);
  assert.equal(L.generate(sites,issue,{runtime:{...cfg,basin:()=>({areas:[3,4],sea:null})}},O.key(issue)+'-16'),null);
  for (const row of batch.rows) {
    const ref=expected.find(r=>r.target===date&&r.site===row.site);assert(ref);
    for (const k of ['27','28']) {
      same(row['mm'+k],ref['mm'+k]);
      row['prob'+k].forEach((x,i)=>same(x,ref['prob'+k][i]));
      same(O.sum(row['prob'+k]),1);
      assert(row['prob'+k].every(x=>x>=0&&x<=1));
    }
    const site=sites.find(s=>s.site===row.site),f=O.features(F,issue,1);
    const main=R.predict(site,f,skill.gates,cfg),trial=M.predict(site,f,skill.gates,cfg);
    same(main.value,row.mm27);
    assert.deepEqual(main.prob,row.prob27);
    assert.equal(O.vote(trial.prob),O.vote(row.prob28));
    const copy=v=>Object.fromEntries(Object.entries(v).map(([k,a])=>[k,a.map((x,i)=>i>=issue?99:x)]));
    const shift=copy(F);
    const modified=M.predict(site,O.features(shift,issue,1),skill.gates,{...cfg,indices:shift});
    assert.deepEqual(modified.prob,trial.prob);
    for(const k of ['coast','plains','arabian'])for(const v of [null,NaN,Infinity,-9999]){
      assert.equal(M.apply(main,target,{...values,[k]:v}),main);
    }
    compared++;
  }
}
assert.equal(compared,144);
if(raw)console.log('PASS',pass*2,'CPC rainfall grids and',pass,'lagged ERSST months vs independent extraction. Missing, stale and malformed grid tests.');
console.log('PASS',compared,'pairs vs frozen forecasts. Post-issue index mutations, missing fields, incomplete and late runs.');
let sameCount=0;
const cfg={model,sites,weights:skill.weights,indices:F,external:()=>3,basin:()=>({areas:[1,3],sea:[29,30,28,.1]}),
  guidance:target=>({target,issue:target-1,coast:9,arabian:9,plains:9})};
for(let issue=529;issue<552;issue++)for(const len of [1,3])for(let lead=0;lead<=12-len;lead++){
 const f=O.features(F,issue,lead,len);
 if(lead===1&&len===1&&[5,6,7,8].includes(f.m))continue;
 for(const site of sites){
  assert.deepEqual(M.predict(site,f,skill.gates,cfg),R.predict(site,f,skill.gates,cfg));sameCount++;
 }
}
console.log('PASS',sameCount,'unchanged results outside eligible forecasts.');
const times=Array.from({length:30},(_,j)=>'2026-06-'+String(j+1).padStart(2,'0'));
const test=(time,p)=>L.complete({time,precipitation_sum:p},'2026-06');
const p=times.map(()=>.1);same(test(times,p),3);assert.equal(test(times.slice(1),p),null);
assert.equal(test([...times.slice(1),times[0]],p),null);p[8]=null;assert.equal(test(times,p),null);
console.log('PASS missing, unordered and complete verification dates.');
for (const file of ['engine.js','weather.js','rainfall.js','outlook.js','weekly.json']) {
 if(old)assert.equal(read(file),read(file,old));
}
if (old)console.log('PASS byte identical engine, loader, operational seasonal rain, outlook and weekly data.');
