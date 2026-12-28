// TMD 2.9.2. Regional successor to the three one-vs-rest designs in research/experts/model.py.
const Engine=(D)=>{
'use strict';
const {regions:R,observed:O,guidance:G}=D;
const check=(v,m)=>{if(!v)throw new Error(m)};
const sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>sum(a)/a.length,clip=(v,s=2)=>Math.max(-s,Math.min(v,s)),
  top=a=>a.indexOf(Math.max(...a)),logistic=x=>1/(1+Math.exp(-x)),dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
const classes=['Below normal','Near normal','Above normal'],refNames=['GPCC','CHIRPS','GPCP'];
const options={multi:[6,7,8,9],roll:[6,7,8,9],may:[0],dec:[0],early:[6,7,8]};
const months=(mode,m)=>m?[m]:mode==='may'?[6,7,8,9]:[6,7,8];
const issueKey=(mode,y,m)=>['dec','early'].includes(mode)?(y-1)+'12':String(y)+'0'+(mode==='may'?5:m-1);
const cut=(v,l,h)=>v<l?0:v>h?2:1;
const total=(k,id,ms,y)=>sum(ms.map(m=>O[k][(y-1981)*4+m-6][id]));
const cache=new Map();
function ref(k,i,ms){
 const key=k+'-'+i+'-'+ms.join('');
 if(!cache.has(key)){
  const a=Array.from({length:30},(_,j)=>total(k,i,ms,j+1981)).sort((a,b)=>a-b);
  const l=(a[9]+2*a[10])/3,h=(2*a[19]+a[20])/3;
  const bins=classes.map((_,j)=>a.filter(x=>cut(x,l,h)===j)),p=bins.map(z=>z.length/30);
  cache.set(key,{l,h,n:mean(a),p,amount:bins.map(z=>z.length?mean(z):0)});
 }
 return cache.get(key);
}
function truth(k,i,ms,y){
 if(y<1981||y>2026)return null;
 const c=ref(k,i,ms),mm=total(k,i,ms,y);return {mm,k:cut(mm,c.l,c.h),...c};
}
// Each named pair is a proxy for the adjacent rainfall pattern. No track is inferred.
const routes=['Gujarat Rajasthan','Gujarat Rajasthan','Rajasthan Gujarat','Arabian Gujarat','Rajasthan Plains','West Gujarat',
 'Plains Rajasthan','Plains Rajasthan','Plains Rajasthan','Plains Rajasthan','Rajasthan Gujarat','Plains Rajasthan',
 'Plains Rajasthan','Plains Rajasthan','Plains Rajasthan','Plains Rajasthan','Plains West','Rajasthan Plains',
 'West Arabian','Plains West','Rajasthan West','West Gujarat','West Arabian','Arabian West'];
const terms=['Baseline','Local rain','Province','Corridor','Contrast','2 m air','Arabian surface','Bay surface','Pacific','Indian gradient','Joint signal'];
function features(issue,mode,m,i){
 const ms=months(mode,m),F=ms.map(v=>issue.fc[v]),u=ms.length;
 check(F.every(Boolean),'This issue lacks a required target month.');
 const region=R[i],pid=region.parent??i,cm=ref('GPCC',i,ms);
 const r=j=>sum(F.map(f=>f.r[j])),t=mean(F.map(f=>f.t[i]));
 const b=Object.fromEntries(Object.keys(F[0].b).map(k=>[k,sum(F.map(f=>f.b[k]))]));
 const s=Object.fromEntries(Object.keys(F[0].s).map(k=>[k,mean(F.map(f=>f.s[k]))]));
 const z=F.every(f=>f.z)?[0,1].map(j=>mean(F.map(f=>f.z[j]))):null;
 const route=routes[i].split(' '),den={Gujarat:24,Arabian:20,Rajasthan:22,Plains:18,West:16};
 const q=mean(route.map(k=>clip(b[k]/(den[k]*u))));
 const norm=j=>clip(r(j)/(12*u+.22*ref('GPCC',j,ms).n));
 const x=norm(i),p=norm(pid),heat=clip(t)*.4,sea=clip(s.Arabian)*.4,bay=clip(s.Bay)*.4;
 const pac=clip(s.Nino)*.3,iod=clip(s.WIO-s.EIO)*.4,sub=R[pid].children.map(norm);
 const c=clip(Math.sqrt(mean(sub.map(v=>(v-p)**2))));
 // Separate deficits and surplus interactions. The middle design uses magnitudes and opposing signs.
 const below=[1,-x,-p,-q,-c,-heat,-sea,-bay,pac,-iod,Math.max(0,-x)*Math.max(0,-q)];
 const near=[1,Math.abs(x),Math.abs(p),Math.abs(q),c,Math.abs(heat),Math.abs(sea),Math.abs(bay),Math.abs(pac),Math.abs(iod),Math.max(0,-x*q)];
 const above=[1,x,p,q,c,heat,sea,bay,-pac,iod,Math.max(0,x)*Math.max(0,q)];
 return {x:[below,near,above],cm,ms,r:r(i),parent:r(pid),route,b,s,t,z,c,spring:issue.spring?.[i],trend:F.map(f=>f.r[i])};
}
function evaluate(a,model){
 const p=a.cm.p,raw=a.x.map((v,j)=>v.map((q,k)=>q*model.coef[j][k]));
 const logits=raw.map((v,j)=>Math.log(p[j]/(1-p[j]))+sum(v)),v=logits.map(logistic),prob=v.map(q=>q/sum(v));
 const k=top(prob),second=top(prob.map((v,j)=>j===k?-1:v));
 const factors=terms.map((name,j)=>({name,j,val:raw[k][j]-raw[second][j]+(j?0:Math.log(p[k]/(1-p[k]))-Math.log(p[second]/(1-p[second])))}));
 factors.sort((a,b)=>b.val-a.val);
 check(Number.isFinite(prob[k])&&Math.abs(sum(prob)-1)<1e-9,'Invalid class score');
 return {k,prob,second,factors,mm:dot(prob,a.cm.amount),gap:prob[k]-prob[second],logits};
}
function predict(mode,y,m,i,custom=null){
 check(options[mode].includes(m)&&y>=2021,'Invalid window');
 const key=issueKey(mode,y,m),issue=custom||G[key];
 check(issue&&issue.date.slice(0,7).replace('-','')===key,'Incorrect issue');
 if(mode==='multi'){
  const models=custom?.models||D.members[y+'-0'+m],extended={...issue,models,date:Object.values(models).map(v=>v.date).sort().at(-1)};
  const g=typeof groupEvidence==='function'?groupEvidence:require('./groups.js');
  const extra=custom?{}:features(issue,mode,m,i);
  return {mode,y,m,i,key,issue:extended,through:Math.min(2024,y-1),...extra,...g(D,{ref,mean,sum,dot,top,check,logistic,routes},extended,m,i,y)};
 }
 const model=D.fits[mode][Math.min(2024,y-1)],a=features(issue,mode,m,i);
 check(model.through<y&&model.through<=2024,'Training overlap');
 return {mode,y,m,i,key,issue,through:model.through,...a,...evaluate(a,model)};
}
return {features,predict,truth,ref,classes,terms,routes,options,months,issueKey,refNames,cut,top,check,logistic,dot,sum,mean};
};
if(typeof module!=='undefined')module.exports=Engine;
