// R5.3. The issued model and its verification are separate. No observation is accepted here.
'use strict';
const Monsoon53=(()=>{
 const sum=a=>a.reduce((x,y)=>x+y,0),avg=a=>sum(a)/a.length;
 const bound=(x,m)=>Math.max(-m,Math.min(m,x));
 const norm=a=>a.map(x=>x/Math.max(1e-12,sum(a)));
 const category=(v,l,h)=>!Number.isFinite(v)?null:v<l-1e-7?0:v>h+1e-7?2:1;
 function guard(v,n,r){
  const l=r.lo[0],h=r.hi[0];
  return Math.max(0,v<l-1e-7?Math.min(l-.0001,n):v>h+1e-7?Math.max(h+.0001,n):Math.max(l,Math.min(h,n)));
 }
 function regress(f,z,monthly){
  if(!f)return monthly?[0,0,0,0]:[0];
  const a=monthly?z.X:[z.X[0].map((_,i)=>avg(z.X.map(row=>row[i])))];
  const t=a.map((row,j)=>row.map((x,i)=>bound((x-f.mu[j][i])/f.sd[j][i],3)));
  return t.map((row,j)=>{
   const features=monthly?row.concat(row.map((x,i)=>.75*(x-avg(t.map(h=>h[i]))))):row;
   const dot=c=>f.w[c][0]+sum(features.map((x,i)=>x*f.w[c][i+1]));
   return dot(0)+dot(z.idx+1)+(monthly?dot(4+j):0);
  });
 }
 function forecast(book,year,region,src='era',common=false){
  const f=book[year],z=f?.regions?.[region],ref=z?.sources?.[src];
  if(!ref)return null;
  const r=common?z.sources.era:ref;
  const shift=bound(regress(f.season,z,false)[0],.45)*Math.max(35,r.hi[0]-r.lo[0]);
  const full=guard(r.base,Math.max(0,r.base+shift),r);
  let total={Parent:r.base,Half:(r.base+full)/2,Full:full}[r.totalRule];
  if(common)total=guard(r.one,r.one+total-r.base,r);
  const d=regress(f.month,z,true),u=norm(r.timing);
  const tilted=norm(u.map((v,i)=>v*Math.exp(bound(d[i]-avg(d),.8))));
  const shares={Timing:u,PeakMix:norm(r.peak),Half:u.map((v,i)=>(v+tilted[i])/2),Full:tilted}[r.monthRule];
  const values=[total,...shares.map(x=>x*total)];
  if(!values.every(v=>Number.isFinite(v)&&v>=0))throw Error('Invalid issue');
  return {values,lo:ref.lo,hi:ref.hi,phase:z.phase,rule:r.totalRule,timing:r.monthRule};
 }
 return {forecast,category};
})();
if(typeof module!=='undefined')module.exports=Monsoon53;
