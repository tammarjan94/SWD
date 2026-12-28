'use strict';
// Regional model diagnostics. Deliberately independent of the 5.6 packet and the echo tracker.
const Synoptic=(()=>{
 const H=3600000,R=Math.PI/180,K=111.195,N=17,M=13,T=13,F=Number.isFinite;
 const levels=[850,700,500,400,300],keys=['pressure_msl','surface_pressure','wind_speed_10m','precipitation',...levels.flatMap(p=>['wind_speed_'+p+'hPa','wind_direction_'+p+'hPa','geopotential_height_'+p+'hPa'])];
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=v=>((v+540)%360)-180;
 const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>a.length?sum(a)/a.length:null;
 const coord=(a,b)=>[wrap(b.lon-a.lon)*Math.cos((a.lat+b.lat)*.5*R)*K,(b.lat-a.lat)*K];
 const km=(a,b)=>Math.hypot(...coord(a,b));
 function movement(a,b){
  if(!a||!b||b.at<=a.at)return null;
  const [x,y]=coord(a,b),d=Math.hypot(x,y);
  return {d,speed:d*H/(b.at-a.at),dir:['N','NE','E','SE','S','SW','W','NW'][(Math.round(Math.atan2(x,y)/R/45)+8)%8]};
 }
 function grid(center,step=340){
  const dy=step/K,lat=clamp(center.lat,-87+6*dy,87-6*dy),dx=Math.min(8,dy/Math.cos(lat*R)),lon=wrap(center.lon);
  const point=(x,y)=>({lat:lat+(6-y)*dy,lon:wrap(lon+(x-8)*dx)});
  const xy=p=>[8+wrap(p.lon-lon)/dx,6+(lat-p.lat)/dy];
  const inside=(p,b=0)=>{const [x,y]=xy(p);return x>=b&&x<=16-b&&y>=b&&y<=12-b};
  const nodes=Array.from({length:N*M},(_,i)=>point(i%N,Math.floor(i/N)));
  return {nodes,xy,point,inside,lat,lon,step,dx,dy};
 }
 function query(nodes,model,city=false){
  return {latitude:nodes.map(x=>x.lat.toFixed(4)).join(','),longitude:nodes.map(x=>x.lon.toFixed(4)).join(','),
   hourly:city?'precipitation,wind_speed_10m,wind_gusts_10m':keys.join(','),wind_speed_unit:'kmh',timeformat:'unixtime',forecast_hours:79,past_hours:city?6:12,timezone:'GMT',cell_selection:'nearest',models:model};
 }
 function wind(speed,from){
  if(!F(speed)||!F(from)||speed<0||speed>600||from<0||from>360)return null;
  return [-Math.sin(from*R)*speed/3.6,-Math.cos(from*R)*speed/3.6];
 }
 function window6(values,i,fn){
  if(!Array.isArray(values)||i<5)return null;
  const a=values.slice(i-5,i+1);
  return a.length===6&&a.every(x=>F(x)&&x>=0)?fn(a):null;
 }
 function decode(item,p,start,city=false){
  const h=item?.hourly,t=h?.time;
  if(!Array.isArray(t)||!F(item.latitude)||!F(item.longitude)||Math.abs(item.latitude)>90||Math.abs(item.longitude)>180||km(p,{lat:item.latitude,lon:item.longitude})>75)return null;
  const i=t.indexOf(start/1000);
  if(i<5||t.length<=i+72||!t.slice(i-5,i+73).every((v,j)=>v===start/1000+(j-5)*3600))return null;
  const units=item.hourly_units;
  if(units?.precipitation!=='mm'||units.wind_speed_10m!=='km/h'||!city&&(units.pressure_msl!=='hPa'||units.surface_pressure!=='hPa'))return null;
  const sample=j=>{
   const u=i+6*j;
   const a={...p,at:start+6*j*H,rain:window6(h.precipitation,u,sum),wind:window6(h.wind_speed_10m,u,v=>Math.max(...v))};
   if(city){a.gust=window6(h.wind_gusts_10m,u,v=>Math.max(...v));return a}
   let pressure=h.pressure_msl?.[u],s=h.surface_pressure?.[u];
   a.p=F(pressure)&&pressure>800&&pressure<1100?pressure:null;
   a.sp=F(s)&&s>=200&&s<1100?s:null;
   a.w={};a.z={};a.lat=item.latitude;a.lon=item.longitude;
   for(const l of levels){
    const k='wind_speed_'+l+'hPa';
    const d='wind_direction_'+l+'hPa',z='geopotential_height_'+l+'hPa';
    a.w[l]=a.sp>l+8&&units[k]==='km/h'&&units[d]==='°'?wind(h[k]?.[u],h[d]?.[u]):null;
    a.z[l]=a.sp>l+8&&units[z]==='m'&&validHeight(h[z]?.[u],l)?h[z][u]:null;
   }
   return a;
  };
  const rows=Array.from({length:T},(_,j)=>sample(j));
  if(!city)for(const j of [-2,-1]){
   const u=i+6*j;if(u>=0&&t.slice(u,i+1).every((v,k)=>v===start/1000+j*21600+k*3600))rows[j]=sample(j);
  }
  return rows;
 }
 function neighbors(frame,i,r=1){
  const x=i%N,y=Math.floor(i/N),a=[];
  for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){
   if(Math.max(Math.abs(u),Math.abs(v))!==r||x+u<0||x+u>=N||y+v<0||y+v>=M)continue;
   const z=frame[i+v*N+u];if(z)a.push(z);
  }
  return a;
 }
 // Signed tangential circulation around the centre. Remove steering wind for
 // shape checks and require rotation in both axes to suppress straight shear.
 function rotation(p,ring,l){
  const points=ring.filter(a=>a.w[l]);
  if(!p.w[l]||points.length<7||Math.abs(p.lat)<4)return null;
  const u=mean(points.map(a=>a.w[l][0])),v=mean(points.map(a=>a.w[l][1])),sign=Math.sign(p.lat);
  let t=0,shape=0,pos=0,real=0,across=0,along=0,radii=0;
  for(const a of points){
   const [x,y]=coord(p,a),r=Math.hypot(x,y),[east,north]=a.w[l];
   const dx=sign*(north-v)*x/r,dy=-sign*(east-u)*y/r;
   t+=dx+dy;across+=dx;along+=dy;shape+=Math.hypot(east-u,north-v);radii+=r;
   if(dx+dy>.35)pos++;if(sign*(north*x-east*y)/r>.3)real++;
  }
  return {z:200*t/radii,u,real,pos,ratio:shape?t/shape:0,balance:t>0?Math.min(across,along)/t:0};
 }
 const altitude={850:[200,2200],700:[1500,3900],500:[4000,6200],400:[5300,8000],300:[7100,10300]};
 const validHeight=(z,l)=>F(z)&&z>altitude[l][0]&&z<altitude[l][1];
 const height=(p,l)=>l===0?p?.sp>860?p.p:null:p?.z?.[l];
 const stencil=(frame,i,n)=>[-n-1,-n,-n+1,-1,0,1,n-1,n,n+1].map(k=>frame[i+k]);
 // A minimum has to be surrounded by usable samples. Fitting the curvature of
 // the mass field avoids moving a centre to the fast side of the circulation.
 function minimum(frame,i,stride,l){
  const q=stencil(frame,i,stride);
  const v=q.map(p=>height(p,l));
  if(!v.every(F))return null;
  const [nw,n,ne,w,c,e,sw,s,se]=v;
  const eps=l ? .1 : .01;
  if(v.some(x=>x<c)||v.filter(x=>x>c+eps).length<5)return null;
  const xx=e+w-2*c,yy=n+s-2*c,xy=(ne+sw-nw-se)/4,bx=(e-w)/2,by=(n-s)/2;
  const det=xx*yy-xy*xy;
  if(xx<=eps||yy<=eps)return null;
  let dx=0,dy=0;
  if(det>.1*xx*yy){
   dx=(xy*by-yy*bx)/det;dy=(xy*bx-xx*by)/det;
  }else return null;
  if(Math.max(Math.abs(dx),Math.abs(dy))>.72){
   dx=-bx/xx;dy=-by/yy;
  }
  const p=q[4],lat=p.lat+dy*(q[1].lat-q[7].lat)/2,lon=wrap(p.lon+dx*wrap(q[5].lon-q[3].lon)/2);
  return {lat,lon,depth:mean(v.filter((_,k)=>k!==4))-c,base:c};
 }
 // The winds themselves must turn round a centre. Subtracting background
 // wind alone can create a false vortex on an open trough or a jet flank.
 function enclosure(frame,i,n,l){
  const q=stencil(frame,i,n);
  const r=[1,0,3,6,7,8,5,2].map(k=>q[k]?.w[l]);
  if(!r.every(Boolean))return false;
  let turn=0;
  for(let k=0;k<8;k++){
   const [a,b]=r[k],[c,d]=r[(k+1)%8];
   if(Math.hypot(a,b)<.05)return false;
   const da=Math.atan2(a*d-b*c,a*c+b*d);
   if(Math.abs(da)>3.05)return false;
   turn+=da;
  }
  // Both cyclone and anticyclone wind vectors wind once. Rotation supplies the sign.
  return Math.abs(turn-2*Math.PI)<.1;
 }
 function circulation(r,z=.7){
  return !!r&&r.z>=z&&r.pos>=5&&r.real>=5&&r.ratio>.43&&r.balance>.06;
 }
 function jet(frame,i){
  // Nearby westerlies on the equatorward side also support a slowly moving cut-off.
  const p=frame[i],u=[];
  for(const row of [1,2,3]){
   const k=i+Math.sign(p.lat)*row*N;
   for(const off of [-1,0,1]){
    const a=frame[k+off]?.w[300];if(a)u.push(a[0]);
   }
  }
  return u.length>=5&&u.filter(v=>v>=10).length>=4&&mean(u)>10;
 }
 function diagnostics(p,ring){
  const rot={};for(const l of levels)rot[l]=rotation(p,ring,l);
  return rot;
 }
 function upperEvidence(r){
  const a=r[300],b=r[400],c=r[500];
  return a&&b&&c&&a.z>.65&&b.z>.65&&c.z>.32&&a.pos>=5&&b.pos>=5&&a.ratio>.31&&b.ratio>.31&&
   (a.balance>.045||b.balance>.045)?(a.z+b.z)/2:null;
 }
 // A flat pressure core does not resolve a unique sub-grid minimum.
 // Keep the 2.1 pressure-weighted regional estimate for those basins.
 function basin(frame,i,g,depth){
  const centre=g.nodes[i],c=frame[i].p;
  let sx=0,sy=0,w=0;
  for(const j of [-N-1,-N,-N+1,-1,0,1,N-1,N,N+1]){
   const q=g.nodes[i+j],diff=c+Math.min(3,depth)-frame[i+j].p;
   if(diff<=0)continue;
   const weight=diff*diff*(j===0?1.4:1);
   sx+=weight*wrap(q.lon-centre.lon);sy+=weight*(q.lat-centre.lat);w+=weight;
  }
  return {lat:centre.lat+sy/w,lon:wrap(centre.lon+sx/w)};
 }
 function candidates(frame,g){
  const pool=[],upper=[],detail=g.step<250;
  const publish=(at,i,type,s,level,score,props={})=>{
   if(!F(at.lat)||!F(at.lon)||!F(score)||!g.inside(at))return;
   pool.push({lat:at.lat,lon:at.lon,i,type,at:frame[i].at,s,level,score,spacing:g.step,...props});
  };
  for(let i=N+1;i<frame.length-N-1;i++){
   const p=frame[i];if(!p||i%N===0||i%N===N-1)continue;
   const ring=neighbors(frame,i);if(ring.length!==8)continue;
   const r=diagnostics(p,ring),la=Math.abs(p.lat);
   const surface=minimum(frame,i,N,0);
   if(surface&&circulation(r[850],.45)){
    const radius=neighbors(frame,i,2).filter(a=>F(height(a,0)));
    const outer=radius.length>=12?radius:ring,depth=mean(outer.map(q=>q.p))-p.p;
    if(depth>=(detail?1.2:1.8)&&surface.depth>.25)
     publish(surface,i,'low',depth,0,depth+Math.min(r[850].z,5),{p:p.p,z:r[850].z,anchor:0,basin:basin(frame,i,g,depth),radius:outer===ring?1:2});
   }
   const high=upperEvidence(r),mid=minimum(frame,i,N,500);
   const structured=la>18&&la<68&&high>=1.12;
   const west=structured&&jet(frame,i);
   const cut=structured&&[500,400,300].map(l=>{
    const m=l===500?mid:minimum(frame,i,N,l);
    return m&&m.depth>(detail?1.6:3)&&circulation(r[l],.62)&&enclosure(frame,i,N,l)?{...m,l}:null;
   }).find(Boolean);
   if(cut){
    publish(cut,i,'upper',high,350,high+8+(cut.l===500?2:0),{z:high,west,anchor:cut.l,closed:true,h:cut.base});
   }else if(structured&&high>=1.6){
    // For an open wave, locate the trough axis at a zonal height minimum.
    // Do not label a flank vorticity maximum as a closed circulation.
    const curves=[];
    for(const l of [400,300,500]){
     const w=height(frame[i-1],l),e=height(frame[i+1],l),c=height(p,l);
     if([w,e,c].every(F)&&w>=c&&e>=c&&w+e-2*c>(detail?3:6))curves.push((w-e)/2/(w+e-2*c));
    }
    if(curves.length>=2){
     const axis={lat:p.lat,lon:wrap(p.lon+mean(curves)*g.dx)};
     upper.push({axis,i,z:high,west});
    }
   }
   for(const l of [850,700,500]){
    if(!circulation(r[l],detail?1.18:.95)||!enclosure(frame,i,N,l))continue;
    const m=l===500?mid:minimum(frame,i,N,l);
    if(!m||m.depth<(detail ? .7 : 1.2))continue;
    if(l===500&&structured)continue;
    publish(m,i,'uac',r[l].z,l,r[l].z,{z:r[l].z,anchor:l,h:m.base,closed:true});
   }
  }
  // Keep a model trough as an axis, distinct from a closed height minimum.
  for(const a of upper){
   if(upper.some(b=>Math.abs(a.i%N-b.i%N)<=1&&Math.abs(a.i-b.i)<=N+1&&b.z>a.z))continue;
   if(pool.some(p=>p.type==='upper'&&p.closed&&km(a.axis,p)<Math.max(850,3.25*g.step)))continue;
   publish(a.axis,a.i,'upper',a.z,350,a.z,{z:a.z,west:a.west,closed:false});
  }
  const keep=[];
  for(const p of pool.sort((a,b)=>Number(!!b.closed)-Number(!!a.closed)||b.score-a.score)){
   if(keep.some(q=>q.type===p.type&&km(p,q)<Math.max(230,g.step*1.48)))continue;
   keep.push(p);
  }
  // Only co-located lower features are consolidated. A separate surface low may coexist.
  return keep.filter(p=>p.type!=='uac'||!keep.some(l=>(l.type==='low'||l.type==='upper'&&l.closed)&&km(p,l)<Math.max(220,g.step*1.32)));
 }
 // Local model request for a selected closed centre. Never apply these data to
 // a bulletin fix, a different pressure level, an open axis or a missing time.
 function mesh(p,g){
  if(!p||p.office||!F(p.anchor)||Math.abs(p.lat)>80)return null;
  const step=g.step<250?45:90,lat=p.seed?.lat??p.lat,lon=p.seed?.lon??p.lon;
  const nodes=Array.from({length:49},(_,i)=>({
   lat:lat+(3-Math.floor(i/7))*step/K,
   lon:wrap(lon+(i%7-3)*step/(K*Math.cos(lat*R)))
  }));
  return {nodes,step,lat,lon,l:p.anchor,type:p.type};
 }
 function fineQuery(m,model){
  const l=m.l||850,s=l+'hPa',args=query(m.nodes,model);
  args.hourly=['surface_pressure',m.l?'geopotential_height_'+s:'pressure_msl','wind_speed_'+s,'wind_direction_'+s].join(',');
  return {...args,forecast_hours:75,past_hours:2};
 }
 function fineRow(o,node,m,at){
  const l=m.l||850,s=l+'hPa',speed='wind_speed_'+s,dir='wind_direction_'+s,hKey=m.l?'geopotential_height_'+s:'pressure_msl';
  if(!F(o?.latitude)||!F(o.longitude)||Math.abs(o.latitude)>90||Math.abs(o.longitude)>180||km(node,{lat:o.latitude,lon:o.longitude})>m.step*.56)return null;
  const u=o.hourly_units,h=o.hourly;
  if(u?.surface_pressure!=='hPa'||u[speed]!=='km/h'||u[dir]!=='°'||u[hKey]!== (m.l?'m':'hPa')||!Array.isArray(h?.time))return null;
  const i=h.time.indexOf(at/1000);
  if(i<0||i!==h.time.lastIndexOf(at/1000))return null;
  const sp=h.surface_pressure?.[i],z=h[hKey]?.[i],w=wind(h[speed]?.[i],h[dir]?.[i]);
  if(!w||!F(sp)||sp<=l+8||sp>1100||!F(z)||(m.l?!validHeight(z,l):z<=800||z>=1100))return null;
  return {lat:o.latitude,lon:o.longitude,w:{[l]:w},sp,p:m.l?null:z,z:{[l]:m.l?z:null}};
 }
 function refine(p,m,raw,previous=null){
  if(!p||p.office||!m||m.type!==p.type||m.l!==p.anchor||!Array.isArray(raw)||raw.length!==49)return null;
  const seed=p.seed||p;
  if(km(seed,m)>m.step*3.65)return null;
  const frame=raw.map((o,i)=>fineRow(o,m.nodes[i],m,p.at)),hits=[];
  for(let i=8;i<41;i++){
   if(!frame[i]||i%7===0||i%7===6)continue;
   let c=minimum(frame,i,7,m.l),ringGrid=frame,k=i,width=7,scale=1;
   // Whole-metre height rounding can give a small flat core. Require
   // an intact inner stencil and check closure on a wider ring too.
   if(!c&&m.l&&i%7>=2&&i%7<=4&&i>=16&&i<=32){
    const inner=stencil(frame,i,7),v=height(frame[i],m.l);
    if(inner.every(p=>p&&height(p,m.l)>=v)){
     const outer=[-16,-14,-12,-2,0,2,12,14,16].map(d=>frame[i+d]);
     const fit=minimum(outer,4,3,m.l);
     if(fit&&km(fit,frame[i])<m.step){
      ringGrid=outer;k=4;width=3;scale=2;c=fit;
     }
    }
   }
   if(!c||km(seed,c)>p.spacing*.94&&!(previous?.fine&&km(previous,c)<p.spacing*.65&&km(seed,c)<p.spacing*1.25)||km(m,c)>m.step*2.72)continue;
   const ring=stencil(ringGrid,k,width);ring.splice(4,1);
   if(ring.some(q=>km(frame[i],q)<m.step*.4*scale||km(frame[i],q)>m.step*2.1*scale))continue;
   const r=rotation(frame[i],ring,m.l||850);
   if(!r||r.z<.28||r.pos<5||r.real<4||r.balance<.02)continue;
   if(m.l&&(!enclosure(ringGrid,k,width,m.l)||c.depth<.23))continue;
   if(!m.l&&(c.depth<.15||!enclosure(frame,i,7,850)))continue;
   const separation=m.l?null:Math.min(...ring.map(q=>q.p))-c.base;
   hits.push({...c,separation,d:km(seed,c)});
  }
  hits.sort((a,b)=>a.d-b.d);
  if(!hits.length||hits.some(h=>h.d<hits[0].d+m.step&&km(h,hits[0])>m.step*.85))return null;
  const c=hits[0];
  // The 1 hPa pressure contrast is an app display threshold. Small differences
  // between competing cells do not justify replacing a broad low by a tight pin.
  if(!m.l&&c.separation<1){
   if(!p.basin||km(p.basin,seed)>p.spacing*.8)return null;
   return {...p.basin,diffuse:true};
  }
  return {lat:c.lat,lon:c.lon,fine:m.step,localValue:c.base};
 }
 function connect(groups,g){
  const list=[];
  for(let j=0;j<groups.length;j++){
   const current=groups[j],prior=list.filter(t=>t.last===j-1),pairs=[];
   for(const tr of prior){
    const q=tr.points[j-1],a=tr.points[j-2];
    const prev=a?coord(a,q):[0,0];
    for(const p of current){
     if(p.type!==q.type)continue;
     if(p.type==='upper'&&p.closed!==q.closed&&km(p,q)>Math.min(395,g.step*1.55))continue;
     const [x,y]=coord(q,p),d=Math.hypot(x,y),upper=p.type==='upper';
     const delta=Math.hypot(x-prev[0],y-prev[1]);
     if(d>(upper?750:495)||a&&delta>(upper?710:535))continue;
     if(a&&Math.hypot(...prev)>200&&d>200&&x*prev[0]+y*prev[1]<-.35*d*Math.hypot(...prev))continue;
     if(p.type==='low'&&Math.abs(q.p-p.p)>16)continue;
     if(p.type==='uac'&&Math.abs(q.level-p.level)>200)continue;
     const score=.47*d+.53*delta+Math.min(130,Math.abs(Math.log(p.s/q.s))*65);
     pairs.push({tr,p,score});
    }
   }
   const taken=new Set();
   for(const {tr,p,score} of pairs.sort((a,b)=>a.score-b.score)){
    if(tr.last===j||taken.has(p))continue;
    if(pairs.some(r=>r.p!==p&&r.tr===tr&&r.score<score+50||r.p===p&&r.tr!==tr&&r.score<score+50))continue;
    tr.last=j;tr.points[j]=p;taken.add(p);
   }
   for(const p of current)if(!taken.has(p)){
    const points=Array(groups.length).fill(null);points[j]=p;
    list.push({first:j,last:j,type:p.type,points});
   }
  }
  const output=[];
  for(const t of list){
   const path=t.points.filter(Boolean);
   if(path.length<2)continue;
   const first=path[0],end=path[path.length-1];
   const east=coord(first,end)[0];
   if(t.type==='upper'){
    const corridor=path.some(p=>p.lat>20&&p.lat<45&&p.lon>=50&&p.lon<=85);
    const steering=path.filter(p=>p.west).length>=path.length*.55;
    const cut=path.filter(p=>p.closed&&p.west).length>=Math.max(3,path.length*.55);
    // An embedded upper wave travels east. A deep, detached low can stall.
    t.wd=path.length>=4&&corridor&&mean(path.map(p=>p.lat))>=23&&steering&&
     (east>=160||cut&&east>=-120&&mean(path.map(p=>p.z))>1.2);
    if(!t.wd&&path.length<3)continue;
   }
   if(t.type==='upper'&&!t.wd&&path.every(p=>p.closed)){
    // Outside the WD flow, a closed upper low is a circulation, not an open trough.
    t.type='uac';
    for(const p of path){p.type='uac';p.level=p.anchor}
   }
   const peak=Math.max(...path.map(p=>p.s));
   t.rank=(t.wd?40:t.type==='low'?30:t.type==='uac'?20:5)+Math.min(9,peak)+Math.min(9,path.length);
   output.push(t);
  }
  return output.sort((a,b)=>a.first-b.first||b.rank-a.rank);
 }
 function build(raw,g,start){
  const rows=g.nodes.map((p,i)=>decode(raw[i],p,start));
  const count=rows.filter(Boolean).length;
  if(count<Math.ceil(.55*N*M))throw Error('Regional coverage incomplete');
  const frames=Array.from({length:T},(_,j)=>rows.map(r=>r?.[j]??null));
  const levelsOK=frames[0].filter(v=>v?.w[500]&&v.w[400]&&v.w[300]&&F(v.z[500])&&F(v.z[400])&&F(v.z[300])&&F(v.p)).length;
  if(levelsOK<N*M*.38)throw Error('Upper levels unavailable');
  const prior=[-2,-1].map(j=>rows.map(r=>r?.[j]??null));
  const tracks=connect([...prior,...frames].map(f=>candidates(f,g)),g).map(t=>({
   ...t,points:t.points.slice(2),first:Math.max(0,t.first-2),last:t.last-2
  })).filter(t=>t.last>=0);
  for(const t of tracks)for(const q of t.points)if(q)q.seed={lat:q.lat,lon:q.lon};
  return {g,start,count,tracks,frames};
 }
 function grade(p){
  if(!p||p.type!=='upper'||!F(p.z))return '';
  return p.z<2.5?'Weak':p.z<6?'Moderate':'Strong';
 }
 function trend(a,b){
  if(!a||!b||b.at<=a.at)return 'Uncertain';
  if(a.office){
   if(!F(a.kt)||!F(b.kt))return 'Uncertain';
   return b.kt>=a.kt+5?'Strengthening':b.kt<=a.kt-5?'Weakening':'Little change';
  }
  if(a.type==='low'){
   if(a.radius!==b.radius)return 'Uncertain';
   if(b.s-a.s>=1&&b.p<=a.p-.5)return 'Deepening';
   if(b.s-a.s<=-1&&b.p>=a.p+.5)return 'Filling';
   return Math.abs(b.s-a.s)<1.25?'Little change':'Mixed signals';
  }
  if(a.level!==b.level||a.closed!==b.closed)return 'Uncertain';
  return b.s>a.s*1.22&&b.s-a.s>.4?'Strengthening':b.s<a.s*.78&&a.s-b.s>.4?'Weakening':'Little change';
 }
 function places(g,place,earth){
  const out=[];
  if(g.inside(place))out.push({...place,home:true});
  if(earth&&g.inside(place))for(const [name,lat,lon] of earth[1]){
   const city={name,lat,lon};
   if(!g.inside(city)||km(place,city)>360||out.some(p=>km(p,city)<70||p.name===name))continue;
   out.push(city);if(out.length>=7)break;
  }
  if(earth&&g.inside(place))for(const [name,lat,lon] of earth[1]){
   const city={name,lat,lon};
   if(!g.inside(city)||km(place,city)>850||out.some(p=>km(p,city)<Math.min(g.step*.7,118)||p.name===name))continue;
   out.push(city);if(out.length>=13)break;
  }
  if(earth)for(const [name,lat,lon] of earth[1]){
   const city={name,lat,lon};
   if(!g.inside(city)||out.some(p=>km(p,city)<g.step*.93||p.name===name))continue;
   out.push(city);if(out.length>=48)break;
  }
  return out;
 }
 return {grid,places,query,decode,build,candidates,connect,trend,grade,minimum,enclosure,mesh,fineQuery,refine,km,coord,movement,wind,wrap,clamp,levels,H,N,M,T};
})();
