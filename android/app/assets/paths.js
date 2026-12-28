'use strict';
// Distances are km east/north on the same equidistant grid used by Scan.java.
// The ensemble samples kinematic uncertainty only. It is not fitted to outcomes.
const StormPaths = (()=>{
 const N=161, M=80, MIN=60000;
 const project=(lon,lat,p)=>[((lon-p.lon+540)%360-180)*111.195*Math.cos(p.lat*Math.PI/180),(lat-p.lat)*111.195];
 function unpack(frame){
  const data=atob(frame.data);
  if(data.length!==Math.ceil(N*N/2)) throw new Error('Incorrect grid');
  const w=new Uint8Array(N*N);
  for(let i=0;i<w.length;i++) w[i]=(data.charCodeAt(i>>1)>>(i%2?0:4))&15;
  return w;
 }
 function inside(rings,x,y){
  let status=false;
  for(const ring of rings){
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])status=!status;
   }
  }
  return status;
 }
 function targets(place,borders) {
  const pin={name:'My pin · 4 km',key:'pin',x:0,y:0,points:[]};
  for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++) if(x*x+y*y<=4)pin.points.push([x,y]);
  const all={pin};
  for(const key of ['city','cantt','district']){
   if(!borders?.[key]) continue;
   const rings=borders[key].map(r=>r.map(([u,v])=>project(u,v,place)));
   const pts=rings.flat(), ax=pts.map(p=>p[0]/2),ay=pts.map(p=>p[1]/2);
   const bounds=[Math.floor(Math.min(...ax)),Math.floor(Math.min(...ay)),Math.ceil(Math.max(...ax)),Math.ceil(Math.max(...ay))];
   if(bounds.some(x=>Math.abs(x)>M)) continue;
   const points=[];
   for(let x=bounds[0];x<=bounds[2];x++)for(let y=bounds[1];y<=bounds[3];y++)if(inside(rings,2*x,2*y))points.push([x,y]);
   if(!points.length) continue;
   const mean=i=>points.reduce((s,p)=>s+2*p[i],0)/points.length;
   all[key]={key,name:{city:'Lahore City',cantt:'Cantt',district:'District'}[key],x:mean(0),y:mean(1),points,rings};
  }
  return all;
 }
 const covered=(target,mask,level=1)=>target.points.some(([u,v])=>mask[(M-v)*N+M+u]>=level);
 // Rasterize offsets that produce an actual overlap between the irregular footprint and the target.
 function overlap(c,target){
  const W=N*2-1,off=N-1,d=new Uint8Array(W*W);
  const rows=[];
  for(const [x,y] of [...target.points].sort((a,b)=>a[1]-b[1]||a[0]-b[0])){
   const last=rows[rows.length-1];
   if(last&&last[1]===y&&last[2]===x-1)last[2]=x;
   else rows.push([x,y,x]);
  }
  for(let i=0;i<c.runs.length;i+=2){
   const id=c.runs[i],len=c.runs[i+1], col=id%N-M, row=M-Math.floor(id/N);
   for(const [x,y,right] of rows){
    const end=(y-row+off)*W+x-col+off+1;
    d.fill(1,end-len,end+right-x);
   }
  }
  return (dx,dy)=>{
   const x=off+Math.round(dx/2),y=off+Math.round(dy/2);
   return x>=0&&x<W&&y>=0&&y<W&&!!d[y*W+x];
  }
 }
 // Area-scale translation for a large precipitation shield. Correlate two independent
 // adjacent scan pairs over a 192 km square. Neither pair is allowed to span a gap.
 function fit(a,b,hours){
  const radius=Math.floor(120*hours/2), scores=new Map();
  let best=-1,ux=0,uy=0;
  const id=(x,y)=>y*64+x;
  function score(x,y){
   let n=0,s=0,t=0,ss=0,tt=0,st=0;
   const d=y*N+x;
   for(let row=32;row<=128;row+=2) for(let col=32;col<=128;col+=2){
    const k=row*N+col, p=a[k],q=b[k+d];
    n++;s+=p;t+=q;ss+=p*p;tt+=q*q;st+=p*q;
   }
   const v=(ss-s*s/n)*(tt-t*t/n);
   return v>1000?(st-s*t/n)/Math.sqrt(v):-1;
  }
  for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
   if(x*x+y*y>radius*radius)continue;
   const v=score(x,y);
   scores.set(id(x,y),v);if(v>best){best=v;ux=x;uy=y;}
  }
  if(best<.60||Math.hypot(ux,uy)>radius-1)return null;
  for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++)
   if((x-ux)**2+(y-uy)**2>=25&&scores.get(id(x,y))>best-.025)return null;
  const refine=(x,y)=>{
   const l=scores.get(id(ux-x,uy-y)),r=scores.get(id(ux+x,uy+y));
   if(l==null||r==null||2*best-l-r<.0001)return 0;
   return .5*(r-l)/(2*best-l-r);
  };
  return [(ux+refine(1,0))*2/hours,-(uy+refine(0,1))*2/hours];
 }
 function field(frames){
  if(frames.length<3)return null;
  const [a,b,c]=frames.slice(-3),h=(c.at-b.at)/3600000;
  if(h<.15||h>.26||Math.abs(b.at-a.at-(c.at-b.at))>9000)return null;
  const u=fit(a.mask,b.mask,h),v=fit(b.mask,c.mask,h);
  if(!u||!v)return null;
  const vx=(u[0]+v[0])/2,vy=(u[1]+v[1])/2,s=Math.hypot(vx,vy),error=Math.hypot(u[0]-v[0],u[1]-v[1]);
  if(error>Math.max(15,s*.8)||s>120||s<8||u[0]*v[0]+u[1]*v[1]<.6*Math.hypot(...u)*Math.hypot(...v))return null;
  const runs=[];
  let near=Infinity,x=0,y=0;
  for(let j=0;j<N*N;){
   if(!c.mask[j]){j++;continue;}
   const k=j;
   do{
    const dx=2*(j%N-M),dy=2*(M-Math.floor(j/N)),km=Math.hypot(dx,dy);
    if(km<near){x=dx;y=dy;near=km;}
    ++j;
   }while(j%N&&c.mask[j]);
   runs.push(k,j-k);
  }
  // Compare signal in a travelling window rather than at a fixed station.
  const sums=[a,b,c].map((f,i)=>{
   let total=0;
   const dx=Math.round((2-i)*h*vx/2),dy=Math.round((2-i)*h*vy/2);
   for(let y=-42;y<=42;y++)for(let x=-42;x<=42;x++)total+=f.mask[(M+y+dy)*N+M+x-dx];
   return total;
  });
  const [p,q,r]=sums;
  const trend=r>1.35*p&&r>q&&q>p?'Strengthening':r<.4*p&&r<q&&q<p?'Fading':r<.70*p&&r<q&&q<p?'Weakening':r>1.3*p||r<.77*p?'Variable':'Steady';
  const heading=['N','NE','E','SE','S','SW','W','NW'][Math.round(Math.atan2(vx,vy)*4/Math.PI+8)%8];
  return {field:true,at:c.at,state:'Regional flow',x,y,km:Math.round(near),floor:1,vx,vy,error,speed:Math.round(s),heading,trend,runs,path:[],confidence:'Experimental'};
 }
 function estimate(c,target,now){
  if(!c||!c.speed||!c.runs?.length||!Number.isFinite(c.vx)||!Number.isFinite(c.vy)||!Number.isFinite(c.error)||c.trend==='Fading'||(!c.field&&c.path?.length<3))return null;
  const age=(now-c.at)/MIN;
  if(age>48||age< -1) return null;
  const touches=overlap(c,target), arrivals=[];
  // A regional field can contain several independent features. A side pass is
  // evaluated by the actual translated footprint entering and leaving a buffer.
  const nearTarget={points:[]};
  if(c.field)for(let y=-18;y<=18;y++)for(let x=-18;x<=18;x++)if(x*x+y*y<=18*18)nearTarget.points.push([Math.round(target.x/2)+x,Math.round(target.y/2)+y]);
  const near=c.field?overlap(c,nearTarget):null;
  const speed=Math.hypot(c.vx,c.vy), theta=Math.atan2(c.vy,c.vx);
  const fluct=Math.min(.51,.10+c.error/(speed*2.2)+Math.max(0,age)/460+(c.trend==='Weakening'?.07:0));
  const weight=[1,2,4,6,8,6,4,2,1];
  let hit=0,bypass=0,total=0;
  for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
   const w=weight[a+4]*weight[b+4];total+=w;
   const angle=theta+a*.53*fluct,v=Math.min(125,speed*Math.max(.32,1+b*.44*fluct));
   const dx=v*Math.cos(angle),dy=v*Math.sin(angle);
   let entered=false,nearby=false,departed=false;
   for(let t=0;t<=120;t++){
    const h=(t+Math.max(0,age))/60;
    if(near){
     if(near(dx*h,dy*h))nearby=true;else if(nearby&&t>=5)departed=true;
    }
    if(touches(dx*h,dy*h)){
     hit+=w;arrivals.push([t,w]);entered=true;break;
    }
   }
   // Only count a side pass with closest approach inside the window.
   if(!entered){
    const x=c.x-target.x,y=c.y-target.y,h=-(x*dx+y*dy)/(v*v),when=h*60-age;
    if(c.field){if(departed)bypass+=w;}else if(when>=0&&when<=120&&Math.hypot(x+h*dx,y+h*dy)<=50)bypass+=w;
   }
  }
  arrivals.sort((a,b)=>a[0]-b[0]);
  function quantile(q){
   let sum=0;
   for(const [eta,w] of arrivals)if((sum+=w)>=q*hit)return eta;
  }
  let eta=null;
  if(hit>=.25*total){
   const lo=quantile(.15),hi=quantile(.85);
   if(hi-lo<=70 && (c.trend!=='Weakening'||hi<=60))eta=[Math.max(0,lo-5),Math.min(120,hi+5),quantile(.5)];
  }
  return {hit:hit/total,bypass:bypass/total,other:(total-hit-bypass)/total,eta,age,now};
 }
 return {field,unpack,project,targets,estimate,overlap,covered,N,M,MIN};
})();
if(typeof module!=='undefined') module.exports=StormPaths;
