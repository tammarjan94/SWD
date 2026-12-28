'use strict';
// Historical design exploration. Block the fits by year. Do not load recent outcomes.
const f=require('./fit'), t=require('../app/assets/terciles'), O=require('../app/assets/outlook');
const fs=require('node:fs'), path=require('node:path');
const rows=f.sample(2021,2024);
const params={}; for(let y=2021;y<=2024;y++)params[y]=f.fit(y-1,24);
for(const r of rows){
 const v=f.mixture(r.prob,r.prior,r.g,r.norm,{...params[r.year],blend:1});
 r.e=v.raw.map((p,k)=>p===0?0:Math.log(p/r.prior[k]));
 r.z=t.signals(r.g,r.norm);
}
const cap=x=>Math.max(-.65,Math.min(.65,x)),result=[];
function option(stage,basis,guard,gain,cal,cutoff=''){
 const selected=stage==='regional' && basis==='plains' && guard==='local';
 const cases=rows.map(r=>{
  const {z,e,prob,year,y}=r,{c,s,p,d,local,basin}=z;
  const index={mean:basin,plains:(c+s+2*p)/4,local:(c+s+p+local)/4,dual:(c+s+2*p+local)/5}[basis];
  const from=O.vote(prob);
  const agree=Math.min(c,s,p)>0||Math.max(c,s,p)<0;
  const divided=!agree && (Math.sign(p)!==Math.sign(basin)||Math.sign(local)!==Math.sign(basin));
  let dry=cal*e[0]-gain*index,near=cal*e[1],wet=cal*e[2]+gain*index;
  if(stage==='weight'){
    const w=guard==='off'?1:guard==='soft'?(divided?.4:1):(divided?0:1);
    dry=cal*e[0]-gain*index*w; near+=gain*(divided?.15:0); wet=cal*e[2]+gain*index*w;
  }else{
    const veto=divided && Math.sign(p)!==Math.sign(basin);
    if(veto || (guard==='mixed' && divided)){dry=0;wet=0;near=0}
    const gap=prob[1]-Math.max(prob[0],prob[2]);
    const lock=stage==='margin' ? gap>=cutoff && (guard==='margin' || guard==='dry'&&index<0 ||
       guard==='wet'&&index>0 || guard==='weak'&&Math.abs(local)<.5) :
       {local:local*index<=0,province:d*index<=0,either:local*index<=0||d*index<=0,
        broad:local*index<=0&&d*index<=0,sea:Math.abs(c+s)<1,persistence:Math.abs(p)<.75,protect:true}[guard];
    if(guard!=='base' && from===1 && (!agree || Math.abs(index)<.45 || lock))near=Math.max(near,dry,wet);
  }
  const z0=prob.map((v,i)=>v*Math.exp(cap([dry,near,wet][i])));
  const q=z0.map(v=>v/O.sum(z0)),pred=O.vote(q);
  if(selected){
   const live=t.estimate(prob,r.prior,r.g,r.norm,params[year]);
   if(q.some((v,k)=>Math.abs(live.prob[k]-v)>1e-12))throw Error('Mismatch');
  }
  return {y,year,pred,from,hit:y===pred,br:O.brier(q,y),opp:Math.abs(pred-y)===2};
 });
 const n=f=>cases.filter(f).length;
 result.push({stage,basis,guard,gain,cal,cutoff,selected,hits:n(r=>r.hit),below:n(r=>r.hit&&r.y===0),
    near:n(r=>r.hit&&r.y===1),above:n(r=>r.hit&&r.y===2),opposite:n(r=>r.opp),
    brier:+O.avg(cases.map(r=>r.br)).toFixed(7),lost:n(r=>!r.hit&&r.y===r.from),
    ...Object.fromEntries([2021,2022,2023,2024].map(y=>['y'+y,n(r=>r.hit&&r.year===y)]))});
}
for(const basis of ['mean','plains','local','dual'])for(const guard of ['off','soft','keep'])
 for(const gain of [.4,.6,.8])for(const cal of [.15,.35])option('weight',basis,guard,gain,cal);
for(const basis of ['mean','plains','dual'])for(const guard of ['base','near','protect','mixed'])
 for(const gain of [.6,.8])for(const cal of [.15,.35])option('veto',basis,guard,gain,cal);
for(const basis of ['plains','mean'])for(const guard of ['margin','dry','wet','weak'])
 for(const gain of [.6,.8])for(const cutoff of [.025,.05,.1])option('margin',basis,guard,gain,.35,cutoff);
for(const basis of ['plains','mean'])for(const guard of ['local','province','either','broad','sea','persistence'])
 option('regional',basis,guard,.8,.35);
fs.writeFileSync(path.join(__dirname,'../results/2.9/Selection.csv'),
 [Object.keys(result[0]),...result.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n');
console.log(result.length,'development configurations',result.find(r=>r.selected));
