// Adapted 2.9.1 predictor. The local quantity is now integrated over the district union.
// Related models are averaged inside a family first. A family gets one vote.
function groupEvidence(D,E,issue,m,i,year){
 const ref=E.ref('GPCC',i,[m]),r=D.regions[i],{mean,sum,dot,top,check}=E;
 const median=a=>{const b=a.slice().sort((x,y)=>x-y),n=b.length;return (b[n>>1]+b[(n-1)>>1])/2};
 const stdev=a=>Math.sqrt(mean(a.map(x=>(x-mean(a))**2)));
 const clip=x=>Math.max(-2,Math.min(2,x)),grids=Object.values(issue.models);
 const grp=[...new Set(grids.map(g=>g.group))].sort();
 check(grp.length>=4,'The monthly comparison requires four model families.');
 const by=grp.map(group=>grids.filter(x=>x.group===group));
 const keys=[r.province==='KPK'?'KP':r.province,'south','north','sea','bay','gujarat','rajasthan'];
 const [point,prov,sou,nor,sea,bay,guj,raj]=[12+.22*ref.n,18,16,16,20,30,24,22].map((scale,k)=>by.map(g=>clip(mean(g.map(row=>k?row.area[keys[k-1]]:row.point[i]))/scale)));
 const lat=sum(r.weights.map(([n,w])=>(90-Math.floor(n/360))*w)),z=Math.min(1,Math.max(0,(34-lat)/8)),a=point.map((v,i)=>(v+prov[i])/2),
 zone=sou.map((v,i)=>z*v+(1-z)*nor[i]),route=sea.map((v,i)=>(1-z)*(.5*nor[i]+.5*raj[i])+z*(v+guj[i]+raj[i])/3),
 c=median(sou.map((v,i)=>(v-nor[i])*(z-.5))),mag=median(a),q=median(zone),rr=median(route),b=median(bay);
 const share=fn=>a.filter(fn).length/a.length,w=share(v=>v>0),d=share(v=>v<0);
 const x=[
  [1,-mag,-q,-rr,-c,d-w,share((v,i)=>v<0&&zone[i]<0),Math.max(0,-q)*Math.max(0,-mag),-median(sea)],
  [1,Math.abs(mag),Math.abs(q),Math.abs(rr),stdev(a),stdev(route),Math.abs(w-d),Math.abs(q-mag),Math.abs(median(sou)-median(nor)),Math.max(0,-mag*q)],
  [1,mag,q,rr,c,w-d,share((v,i)=>v>0&&route[i]>0),Math.max(0,rr)*Math.max(0,b),b,median(sea)]
 ];
 const names=[['Baseline','Local + broad area','North / south','Corridor','Contrast','Direction','Joint signal','Joint signal','Arabian rain'],
 ['Baseline','Local + broad area','North / south','Corridor','Local spread','Route spread','Direction','Contrast','Contrast','Joint signal'],
 ['Baseline','Local + broad area','North / south','Corridor','Contrast','Direction','Joint signal','Joint signal','Bay rain','Arabian rain']];
 const model=D.groupfit.fits[Math.min(year-1,2024)];
 const parts=x.map((v,j)=>{const u={};v.forEach((n,h)=>{let k=names[j][h];u[k]=(u[k]||0)+n*model.coef[j][h]});u.Baseline+=Math.log(ref.p[j]/(1-ref.p[j]));return u});
 const logits=parts.map(u=>sum(Object.values(u))),v=logits.map(E.logistic),prob=v.map(q=>q/sum(v));
 const k=top(prob),second=top(prob.map((v,j)=>j===k?-1:v));
 const factors=[...new Set(names.flat())].map((name,j)=>({name,j,val:(parts[k][name]||0)-(parts[second][name]||0)})).sort((a,b)=>b.val-a.val);
 const area=j=>median(by.map(g=>mean(g.map(z=>z.point[j]))));
 const rp=E.routes[i].split(' '),map={West:'Balochistan',Arabian:'sea',Gujarat:'gujarat',Rajasthan:'rajasthan',Plains:'Punjab'};
 const boxes=Object.fromEntries(rp.map(k=>[k,median(by.map(g=>mean(g.map(z=>z.area[map[k]]))))]));
 return {k,prob,second,factors,mm:dot(prob,ref.amount),gap:prob[k]-prob[second],logits,groups:grp.length,mag,rr,q,w,cm:ref,ms:[m],r:area(i),parent:area(r.parent??i),route:rp,b:boxes,trend:[area(i)]};
}
if(typeof module!=='undefined')module.exports=groupEvidence;
