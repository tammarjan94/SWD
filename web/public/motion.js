'use strict';
// TMD 2.9.6 Motion.java, using the original 161-by-161 masks, 2 km per pixel.
const WebMotion=(()=>{
 const N=161,MIN=60000,round=Math.round,hypot=Math.hypot;
 const east=p=>(p%N-80)*2,north=p=>(80-Math.floor(p/N))*2;
 const dir=(x,y)=>['N','NE','E','SE','S','SW','W','NW'][round(Math.atan2(x,y)*4/Math.PI+8)%8];
 const point=(c,at)=>({x:round(c.x),y:round(c.y),at,area:c.pixels.length*4});
 const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y);
 function components(grid){
  let active=grid;const cells=[],queue=new Int32Array(N*N);
  for(let floor=1;floor<=8;floor++){
   let more=false;const seen=new Uint8Array(N*N),next=new Uint8Array(N*N);
   for(let p=0;p<active.length;p++){
    if(!active[p]||seen[p])continue;
    queue[0]=p;seen[p]=1;let len=1,x=0,y=0,near=Infinity,signal=0,cropped=false;
    for(let i=0;i<len;i++){
     const a=queue[i],u=a%N,v=Math.floor(a/N),e=east(a),n=north(a),w=active[a];
     x+=w*e;y+=w*n;signal+=w;near=Math.min(near,hypot(e,n));cropped||=Math.abs(e)>=158||Math.abs(n)>=158;
     for(let j=Math.max(0,v-1);j<=Math.min(v+1,N-1);j++)for(let k=Math.max(0,u-1);k<=Math.min(u+1,N-1);k++){
      const l=j*N+k;if(active[l]&&!seen[l]){seen[l]=1;queue[len++]=l}
     }
    }
    if(len<4)continue;
    const pixels=Array.from(queue.subarray(0,len));
    if(floor===1||(len<=700&&!cropped))cells.push({x:x/signal,y:y/signal,signal,near,cropped,floor,pixels});
    if(len>700||cropped)for(const a of pixels)if(grid[a]>floor){next[a]=grid[a];more=true}
   }
   if(!more)break;active=next;
  }
  return cells.sort((a,b)=>a.near-b.near);
 }
 function match(c,cells,hours){
  let cost=1e6,second=1e6,best=null;
  for(const q of cells){
   if(q.floor!==c.floor)continue;
   const d=dist(q,c),r=c.pixels.length/q.pixels.length;
   if(r>4.5||r<1/4.5||d>125*hours+1)continue;
   const score=d+7*Math.abs(Math.log(r));
   if(score<cost){second=cost;cost=score;best=q}else if(score<second)second=score;
  }
  return second<cost+Math.max(3,.25*cost)?null:best;
 }
 function track(fs,last,c,now){
  const t=fs[last],m=fs[last-1],f=fs[last-2];
  const o={...point(c,t.time),km:round(c.near),side:dir(c.x,c.y),state:'Unresolved',trend:'Unknown',confidence:'Low',why:'Motion needs three matching scans.',bypass:'Unknown',floor:c.floor};
  const state=(s,w,bypass='Unknown')=>Object.assign(o,{state:s,why:w,bypass});
  if(c.cropped||c.pixels.length>2600)return state('Broad rain area','The footprint is too broad or clipped for a reliable centre.');
  if(last<2||!m||!f)return o;
  const ab=(m.time-f.time)/36e5,bc=(t.time-m.time)/36e5;
  if(ab<.1||bc<.1||ab>.35||bc>.35||Math.abs(ab-bc)>.04)return o;
  const b=match(c,m.cells,bc);
  if(!b){
   if(c.near<100&&!m.cells.some(q=>dist(q,c)<35))Object.assign(o,{trend:'Newly visible',why:'A new echo appeared. Growth or a gap in coverage could explain it.'});
   return o;
  }
  if(match(b,t.cells,bc)!==c)return o;
  const a=match(b,f.cells,ab);if(!a||match(a,m.cells,ab)!==b||a.cropped||b.cropped)return o;
  let follow=a;
  o.path=[point(a,f.time),point(b,m.time),point(c,t.time)];
  for(let j=last-3;j>=0&&fs[j];j--){
   const dt=(fs[j+1].time-fs[j].time)/36e5;
   if(Math.abs(dt-ab)>.04)break;
   const older=match(follow,fs[j].cells,dt);
   if(!older||older.cropped||match(older,fs[j+1].cells,dt)!==follow)break;
   o.path.unshift(point(older,fs[j].time));follow=older;
  }
  const ratio=c.signal/a.signal;
  o.trend=ratio>1.4&&c.signal>b.signal*1.06&&b.signal>a.signal*1.06?'Strengthening':
   ratio<.67&&c.signal<b.signal*.94&&b.signal<a.signal*.94?'Weakening':ratio>=.77&&ratio<=1.3?'Steady':'Variable';
  if(ratio<.36&&c.signal<b.signal&&b.signal<a.signal)o.trend='Fading';
  const ax=(b.x-a.x)/ab,ay=(b.y-a.y)/ab,bx=(c.x-b.x)/bc,by=(c.y-b.y)/bc;
  const vx=(c.x-a.x)/(ab+bc),vy=(c.y-a.y)/(ab+bc);
  const sp=hypot(vx,vy),sa=hypot(ax,ay),sb=hypot(bx,by),err=hypot(ax-bx,ay-by);
  if(Math.max(sa,sb)<11||sp<7&&err<20)return state('Slow movement','Motion is small relative to the grid. Timing is uncertain.');
  if(sp>125||Math.min(sa,sb)<5||err>Math.max(19,.82*sp)||ax*bx+ay*by<.66*sa*sb){
   const bend=a.near-b.near>=4&&c.near>b.near+2;
   return state(bend?'Possible turn':'Unstable track','The two motion estimates disagree. No arrival time is shown.',bend?'Possible':'Unknown');
  }
  const ids=c.pixels.slice().sort((x,y)=>x-y),runs=[];
  for(let i=0;i<ids.length;){
   const p=ids[i++];let end=p;
   while(i<ids.length&&ids[i]===end+1&&Math.floor(ids[i]/N)===Math.floor(p/N))end=ids[i++];
   runs.push(p,end-p+1);
  }
  Object.assign(o,{runs,error:err,speed:round(sp),heading:dir(vx,vy),vx,vy});
  const age=Math.max(0,now-t.time)/36e5;
  if(age>1)return state('Old scan','The latest precipitation frame is too old.');
  const ux=vx/sp,uy=vy/sp,spans=[];
  let entry=1e6,exit=-1e6,closest=1e6,tmin=0;
  for(const k of c.pixels){
   const x=east(k),y=north(k),along=-x*ux-y*uy,cross=Math.abs(x*uy-y*ux);
   const tm=Math.max(age,Math.min(age+2,along/sp)),d=hypot(x+vx*tm,y+vy*tm);
   if(d<closest){closest=d;tmin=tm}
   if(cross>4)continue;
   const width=Math.sqrt(16-cross*cross);
   if((along+width)/sp>=age)spans.push([(along-width)/sp,(along+width)/sp]);
  }
  spans.sort((x,y)=>x[0]-y[0]);
  for(const z of spans){if(exit>=age&&z[0]>exit+.1)break;entry=Math.min(entry,z[0]);exit=Math.max(exit,z[1])}
  const stable=err<Math.max(9,.36*sp)&&age<=.53&&ratio>.6&&ratio<1.7;
  const uncertainty=4+Math.max(4,err*.6)*tmin;
  o.closest=round(closest);o.confidence=stable?'Moderate':'Low';
  if(o.trend==='Fading')return state('Possible dissipation','The rain footprint is shrinking rapidly. Extrapolation is unreliable.');
  if(entry<=age+2&&exit>=age){
   const here=entry<=age;
   state(here?'Over the area':'Approaching','The projected path crosses the area, but the timing is too uncertain.',stable?'Lower':'Possible');
   if(age>.8||err*Math.max(age,entry)>32||(o.trend==='Weakening'&&entry>age+1))return o;
   o.margin=round(Math.min(35,Math.max(8,5+60*(2+Math.max(3,err*.48)*Math.max(age,entry))/sp)));
   o.until=now+120*MIN;
   if(!here)o.start=t.time+round(entry*36e5);
   if(exit<=age+2)o.end=t.time+round(exit*36e5);
   o.why='Three scans show a path within 4 km of the location. Timing assumes the footprint keeps moving at the same speed.';
   return o;
  }
  if(tmin<=age+.01)return state('Moving away','The projected distance increases from here.','Possible');
  if(tmin<age+1.99&&closest>uncertainty)return state('Likely bypass','The projected rain footprint stays to one side of the selected location.','Higher');
  return state('Passing nearby','The projected edge may miss, or timing extends beyond two hours.','Possible');
 }
 function pack(grid){
  const a=new Uint8Array(Math.ceil(grid.length/2));
  for(let i=0;i<grid.length;i++)a[i>>1]|=(grid[i]&15)<<(i%2?0:4);
  return btoa(String.fromCharCode(...a));
 }
 const priority=x=>(x.state==='Over the area'?-500:x.state==='Approaching'?-300:x.speed&&x.trend!=='Fading'?-146:0)+x.km;
 function evaluate(fs,now){
  const last=fs.length-1,head=fs[last],o={tracks:[],times:[],history:[],frames:0,state:'Latest scan missing'};
  fs.forEach((f,slot)=>{if(f){o.frames++;o.times.push(f.time);o.history.push({slot,at:f.time,data:pack(f.weight)})}});
  if(!head)return o;
  o.at=head.time;
  if(now-head.time>60*MIN||head.time>now+2*MIN){o.state='Scan too old';return o}
  for(const c of head.cells){
   if(c.near>145||o.tracks.length>=48)break;
   o.tracks.push(track(fs,last,c,now));
  }
  o.tracks.sort((a,b)=>priority(a)-priority(b));o.tracks=o.tracks.slice(0,9);
  if(o.tracks.length)o.state=o.tracks[0].state;
  else{
   const faded=last>=3&&o.frames>=4&&fs[last-1]?.cells.some(c=>c.near<=95&&!c.cropped&&['Fading','Weakening'].includes(track(fs,last-1,c,fs[last-1].time).trend));
   o.state=faded?'Possible dissipation':'No trackable echo';
  }
  return o;
 }
 const frame=(time,weight)=>({time,weight,cells:components(weight)});
 return {evaluate,frame,dir,east,north,N,MIN};
})();
