'use strict';
// Rebuild class-specific calibrations. Use only the previous completed summers, never beyond 2024.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A='../app/assets/', O=require(A+'outlook'), T=require(A+'terciles'), points=require(A+'sites.json');
const fields=require('./fields.json'),archive=require('./archive27.json');
const out=path.join(__dirname,'../results/2.9');
function grid(target,id){
 const f=fields[O.key(target)], n=f.NMMEprate[1], c=f.CFSv2prate[1], key=T.regions[Math.floor(id/5)];
 assert.equal(O.index(f.issue),target-1);
 return {issue:target-1,target,id,local:n.local[id],alt:c.local[id],province:n.box[key],
    altProvince:c.box[key],coast:c.box.coast,sea:n.box.arabian,plains:f.NMMEprate[0].box.punjab,bay:n.box.bay};
}
function climatology(site,target){
 const base=Array.from({length:30},(_,j)=>site.history.p[j*12+target%12]);
 const cuts=[O.quant(base,1/3),O.quant(base,2/3)];
 const prior=[0,1,2].map(k=>base.filter(v=>O.category(v,cuts)===k).length/30);
 return {base,prior,cuts,norm:O.avg(base)};
}
function sample(start,end) {
 assert(start>=2018 && end<=2024 && start<=end);
 const rows=[];
 for(let year=start;year<=end;year++)for(let m=5;m<=8;m++)for(const s of points) {
   const target=12*(year-1981)+m,id=s.site,g=grid(target,id),r=climatology(s,target);
   const y=O.category(s.history.p[target],r.cuts);
   const prev=archive.find(o=>o.site===id&&o.target===O.key(target));
   const prob=prev?.prob.map(v=>v/O.sum(prev.prob));
   const design=T.designs(g,r.norm);
   assert(Object.values(design).every(a=>a.every(Number.isFinite)));
   rows.push({year,id,target,g,design,y,prob,...r});
 }
 return rows;
}
function solve(a,b){
 const n=b.length, c=a.map((r,j)=>[...r,b[j]]);
 for(let i=0;i<n;i++){
   const piv=c[i][i]; assert(piv>1e-10);
   for(let j=i;j<=n;j++) c[i][j]/=piv;
   for(let k=0;k<n;k++)if(k!==i){
     const f=c[k][i];
     for(let j=i;j<=n;j++) c[k][j]-=f*c[i][j];
   }
 }
 return c.map(r=>r[n]);
}
// Penalized Bernoulli likelihood with a fixed climatological log-odds offset.
function fitClass(rows,k,lambda){
 const name=T.names[k],n=rows[0].design[name].length;
 let w=Array(n).fill(0);
 for(let t=0;t<30;t++){
   const grad=w.map(v=>-lambda*v);
   const h=w.map((v,i)=>w.map((v,j)=>i===j?lambda:0));
   for(const r of rows){
     const x=r.design[name], p=T.binary(x,w,r.prior[k]);
     if(r.prior[k]===0 || r.prior[k]===1) continue;
     for(let i=0;i<n;i++){
       grad[i]+=x[i]*(Number(r.y===k)-p);
       for(let j=0;j<n;j++) h[i][j]+=p*(1-p)*x[i]*x[j];
     }
   }
   const step=solve(h,grad);
   w=w.map((v,i)=>v+step[i]);
   if(Math.max(...step.map(Math.abs))<1e-11)return w;
 }
 throw Error('Fit failed to converge');
}
function fit(through,lambda){
 const rows=sample(2018,through);
 return {through,lambda,rows:rows.length,...Object.fromEntries(T.names.map((name,k)=>[name,fitClass(rows,k,lambda)]))};
}
function mixture(prob,prior,g,norm,model){
 const design=T.designs(g,norm);
 const raw=T.names.map((name,k)=>T.binary(design[name],model[name],prior[k]));
 const expert=raw.map(v=>v/O.sum(raw)),alpha=model.blend;
 const q=prob.map((p,k)=>p===0?0:(1-alpha)*p+alpha*expert[k]);
 const combined=q.map(v=>v/O.sum(q));
 const from=O.vote(prob), to=O.vote(combined);
 const guarded=model.guard && (Math.abs(from-to)===2 ||
   (from===1 && to!==1 && prob[1]-prob[to]>=.05));
 return {prob:guarded?prob.slice():combined,raw,guarded:!!guarded};
}
function compare(){
 const rows=sample(2021,2024);
 const table=[];
 for(const lambda of [6,24,96]){
   const fitByYear={};for(let y=2021;y<=2024;y++)fitByYear[y]=fit(y-1,lambda);
   for(const guard of [false,true])for(const blend of [0,.25,.5,.75,1]){
     if(!blend&&(guard||lambda!==6))continue;
     const v=rows.map(r=>{
       const z=mixture(r.prob,r.prior,r.g,r.norm,{...fitByYear[r.year],blend,guard});
       const pick=O.vote(z.prob);
       return {...r,good:pick===r.y,opp:Math.abs(r.y-pick)===2,brier:O.brier(z.prob,r.y),guarded:z.guarded};
     });
     const count=f=>v.filter(f).length;
     table.push({lambda,guard,blend,hits:count(r=>r.good),below:count(r=>r.good&&r.y===0),
       near:count(r=>r.good&&r.y===1),above:count(r=>r.good&&r.y===2),
       extremes:count(r=>r.opp),brier:+O.avg(v.map(r=>r.brier)).toFixed(6),protected:count(r=>r.guarded),
       ...Object.fromEntries([2021,2022,2023,2024].map(i=>['hits'+i,count(r=>r.year===i&&r.good)]))});
   }
 }
 return table;
}
if(require.main===module){
 const tab=compare(), text=[Object.keys(tab[0]),...tab.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n';
 console.log(text);
 fs.writeFileSync(path.join(out,'Calibration.csv'),text);
}
module.exports={fit,grid,climatology,sample,compare,mixture};
