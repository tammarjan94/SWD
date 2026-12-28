'use strict';
// Sample the current GFS field on the visible hemisphere. Redraw the sampled locations on the map as it moves.
function EarthWinds(stage,paint){
 const note=document.createElement('button');
 note.className='wind-key';note.type='button';note.dataset.earth='guide';
 note.textContent='Loading surface wind…';stage.append(note);
 const DEG=Math.PI/180;
 let grid=[],active,timer,valid=0,key='',interval,dead=false;
 function reset(){key='';paint()}
 interval=setInterval(()=>{if(!document.hidden)reset()},600000);
 function sample(c){
  const w=stage.clientWidth,h=stage.clientHeight;
  if(dead||!w||!h)return;
  const now=[c.lon.toFixed(4),c.lat.toFixed(4),Math.round(c.s),w,h].join('/');
  if(now===key)return;
  key=now;clearTimeout(timer);active?.abort();
  const lens=Globe.lens(c,w,h),sample=[],dx=Math.min(w*.43,c.s*.9),dy=Math.min(h*.43,c.s*.9);
  for(let row=-2;row<3;row++)for(let col=-2;col<3;col++){
   const q=lens.invert(w/2+col*dx/2,h/2+row*dy/2);
   if(q)sample.push(q);
  }
  if(!grid.length)note.textContent='Loading surface wind…';
  timer=setTimeout(async()=>{
   if(dead||document.hidden){key='';return}
   const control=active=new AbortController();
   try{
    const ww=await Weather.net('wx',{latitude:sample.map(q=>q.lat.toFixed(4)).join(','),longitude:sample.map(q=>q.lon.toFixed(4)).join(','),current:'wind_speed_10m,wind_direction_10m',wind_speed_unit:'kmh',timeformat:'unixtime',models:'gfs_seamless'},control.signal);
    if(control.signal.aborted||dead)return;
    if(!Array.isArray(ww)||ww.length!==sample.length)throw Error('No wind grid');
    const stamp=Math.max(...ww.map(q=>q?.current?.time||0))*1000;
    if(Date.now()-stamp>90*60000||stamp>Date.now()+15*60000)throw Error('Wind grid expired');
    const next=ww.flatMap(({current:d},i)=>d&&d.time*1000===stamp&&Number.isFinite(d.wind_speed_10m)&&Number.isFinite(d.wind_direction_10m)?[{...sample[i],speed:d.wind_speed_10m,from:d.wind_direction_10m}]:[]);
    if(!next.length)throw Error('No samples');
    grid=next;valid=stamp;
    note.innerHTML='10 m wind · '+new Date(stamp).toISOString().slice(11,16)+' UTC <span><i></i>0–14 <i></i>15–34 <i></i>35+ km/h</span>';
   }catch{
    if(dead||control.signal.aborted)return;
    grid=[];note.textContent='Boundaries · Wind data unavailable';
   }
   paint();
  },480);
 }
 function draw(g,c,w,h,proj){
  sample(c);
  if(Date.now()-valid>90*60000)return;
  g.save();
  for(const p of grid){
   const pt=proj.point(p.lon,p.lat);
   if(!pt||pt[0]<0||pt[0]>=w||pt[1]<0||pt[1]>=h)continue;
   const a=(p.from+180)*DEG;
   const end=proj.point(p.lon+.02*Math.sin(a)/Math.max(.025,Math.cos(p.lat*DEG)),Globe.clamp(p.lat+.02*Math.cos(a),-90,90));
   if(!end)continue;
   const s=p.speed,r=7+Math.min(s,65)*.107;
   g.save();g.translate(...pt);g.rotate(Math.atan2(end[1]-pt[1],end[0]-pt[0]));
   g.beginPath();
   if(s<1)g.arc(0,0,2,0,Math.PI*2);
   else{g.moveTo(-r,0);g.lineTo(r,0);g.moveTo(r-5,-4);g.lineTo(r,0);g.lineTo(r-5,4)}
   g.lineWidth=4;g.strokeStyle='#021722bb';g.stroke();
   g.lineWidth=1.9;g.strokeStyle=s<15?'#a0e7ff':s<35?'#6df9ab':'#ffd264';g.stroke();g.restore();
  }
  g.restore();
 }
 return {draw,reset,close(){dead=true;clearTimeout(timer);clearInterval(interval);active?.abort()}};
}
