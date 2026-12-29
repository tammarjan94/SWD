'use strict';
// TMD draws from local geography and the public orthographic view. No weather pixels are sampled.
const Globe=(()=>{
 const R=Math.PI/180,wrap=v=>((v+180)%360+360)%360-180;
 const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
 const orth=/^(?:orthographic|ortho)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(\d+(?:\.\d+)?)$/;
 function read(hash){
  if(typeof hash!=='string'||hash.length>450)return null;
  const parts=hash.split('/'),i=parts.findIndex(v=>orth.test(v));
  if(i<0)return null;
  const [,x,y,s]=orth.exec(parts[i]);
  if(Math.abs(+x)>360||Math.abs(+y)>90||+s<1||+s>1e6)return null;
  return {lon:wrap(+x),lat:+y,s:+s};
 }
 function link(c,previous=''){
  const head='current/wind/surface/level';
  const geo='orthographic='+wrap(c.lon).toFixed(2)+','+clamp(c.lat,-90,90).toFixed(2)+','+Math.round(c.s);
  if(!read(previous))return head+'/'+geo;
  return previous.split('/').filter(m=>!m.startsWith('loc=')).map(m=>orth.test(m)?geo:m).join('/');
 }
 function lens(c,w,h){
  const a=Math.sin(c.lat*R),b=Math.cos(c.lat*R),cx=w/2,cy=h/2;
  function point(lon,lat){
   const dx=(lon-c.lon)*R,v=lat*R,sv=Math.sin(v),cv=Math.cos(v),q=cv*Math.cos(dx);
   if(a*sv+b*q < -1e-9)return null;
   return [cx+c.s*cv*Math.sin(dx),cy-c.s*(b*sv-a*q)];
  }
  function invert(x,y){
   const u=(x-cx)/c.s,v=(cy-y)/c.s,t=1-u*u-v*v;
   if(t<0)return null;
   const z=Math.sqrt(t);
   return {lon:wrap(c.lon+Math.atan2(u,b*z-a*v)/R),lat:Math.asin(clamp(a*z+b*v,-1,1))/R};
  }
  const r=Math.asin(Math.min(1,Math.hypot(cx+8,cy+8)/c.s))/R;
  const lonSpan=r+Math.abs(c.lat)>=90?180:Math.asin(clamp(Math.sin(r*R)/b,0,1))/R;
  function visible(row,k){
   if(row[3]<(c.lat-r)*k||row[1]>(c.lat+r)*k)return false;
   const left=c.lon*k-lonSpan*k,right=c.lon*k+lonSpan*k;
   return row[2]>=left&&row[0]<=right || row[2]>=left+360*k||row[0]<=right-360*k;
  }
  return {point,invert,visible};
 }
 function draw(canvas,c,place,atlas,settings,base,viewport){
  const box=canvas.getBoundingClientRect(),w=viewport?.[0]||box.width,h=viewport?.[1]||box.height;
  if(w<=0||h<=0)return;
  const ratio=Math.min(2.5,window.devicePixelRatio||1);
  canvas.width=Math.round(box.width*ratio);canvas.height=Math.round(box.height*ratio);
  const g=canvas.getContext('2d'),globe=lens(c,w,h),{point,visible}=globe;
  const ui=w/box.width,z=c.s/ui;
  g.scale(canvas.width/w,canvas.height/h);
  g.lineCap='round';g.lineJoin='round';
  if(base){
   g.fillStyle='#071625';g.fillRect(0,0,w,h);
   g.beginPath();g.arc(w/2,h/2,c.s,0,Math.PI*2);g.fillStyle='#102e45';g.fill();
  }
  function lines(rows,k,color,size,dash,land=false){
   const path=new Path2D(),fill=new Path2D();
   for(const row of rows){
    if(!visible(row,k))continue;
    const p=row[4],shape=land?new Path2D():path;
    let prior=false,all=true,px=-1,py=-1;
    for(let i=0;i<p.length;i+=2){
     const v=point(p[i]/k,p[i+1]/k);
     if(!v){prior=all=false;continue}
     if(!prior)shape.moveTo(v[0],v[1]);
     else if(i+2===p.length||Math.abs(px-v[0])+Math.abs(py-v[1])>.55*ui)shape.lineTo(v[0],v[1]);
     else continue;
     prior=true;px=v[0];py=v[1];
    }
    if(land){path.addPath(shape);if(all)fill.addPath(shape)}
   }
   if(land){g.fillStyle='#224553';g.fill(fill)}
   g.setLineDash(dash.map(n=>n*ui));
   if(!land){g.lineWidth=(size+1.5)*ui;g.strokeStyle='rgba(4,18,32,.6)';g.stroke(path)}
   g.strokeStyle=color;g.lineWidth=size*ui;g.stroke(path);g.setLineDash([]);
  }
  if(base&&atlas.world)lines(atlas.world[0],100,'#69959d',.55,[],true);
  if(atlas.borders){
   const [countries,states,disputed]=atlas.borders;
   if(settings.states&&z>=570)lines(states,1000,'#9bf5ee',z<1300?.95:1.2,[3.5,3.5]);
   if(settings.countries){
    lines(countries,1000,'#fff9de',z<600?.88:1.45,[]);
    lines(disputed,1000,'#ffcf7d',1.55,[5,4]);
   }
  }
  if(base&&atlas.winds)atlas.winds.draw(g,c,w,h,globe);
  // Label sizes remain legible if the two WebViews report different CSS densities.
  g.scale(ui,ui);
  const W=w/ui,H=h/ui,busy=base?[]:[[0,H-55,118,H],[W-156,H-55,W,H]];
  if(!base&&viewport?.[3]?.includes('/loc='))busy.push([0,H-151,245,H]);
  const fits=(x,y,right,bottom)=>x>3&&y>3&&right<W-3&&bottom<H-3&&
   !busy.some(([a,b,r,d])=>x<=r&&right>=a&&y<=d&&bottom>=b);
  const pos=(lon,lat)=>{const v=point(lon,lat);return v?[v[0]/ui,v[1]/ui]:[-1000,-1000]};
  const dot=(x,y,r,col)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=col;g.fill()};
  const [x,y]=place?pos(place.lon,place.lat):[-1000,-1000];
  g.textBaseline='middle';g.textAlign='center';
  if(x>=0&&x<=W&&y>=0&&y<=H&&fits(x-2,y-2,x+2,y+2)){
   g.font='bold 13px sans-serif';
   let name=place.name;
   if(name.length>24)name=name.slice(0,23)+'…';
   const dx=Math.min(W/2-7,g.measureText(name).width/2+10);
   const X=clamp(x,dx+5,W-dx-5),Y=y>48?y-29:y+29;
   if(fits(X-dx,Y-12,X+dx,Y+12)){
    g.fillStyle='#071d2df5';g.beginPath();
    if(g.roundRect)g.roundRect(X-dx,Y-12,dx*2,24,7);else g.rect(X-dx,Y-12,dx*2,24);
    g.fill();g.strokeStyle='#6cf2d6';g.lineWidth=1;g.stroke();
    g.fillStyle='#fff';g.fillText(name,X,Y+1,dx*2-12);
    busy.push([X-dx-7,Y-16,X+dx+7,Y+16]);
   }
   dot(x,y,13,'#46f6dd45');dot(x,y,9,'#082035');dot(x,y,7.5,'white');dot(x,y,5.25,'#009b86');
   busy.push([x-15,y-15,x+15,y+15]);
  }
  if(!atlas.world||!settings.cities)return;
  const limit=clamp(Math.floor(W*H/11000),5,55),size=W<360?11:12;
  let n=0;
  g.font='600 '+size+'px sans-serif';g.textAlign='left';
  const shown=new Set();
  for(const [name,lat,lon] of atlas.world[1]){
   const [a,b]=pos(lon,lat);
   if(a<5||a>W-5||b<10||b>H-10||shown.has(name))continue;
   if(Math.hypot(a-x,b-y)<13||Math.abs(place.lat-lat)+Math.abs(wrap(place.lon-lon))<.018)continue;
   const ww=g.measureText(name).width;
   for(const dir of [1,-1]){
    const l=dir>0?a+6:a-ww-6,min=Math.min(a-4,l-2),max=Math.max(a+4,l+ww+2);
    if(!fits(min,b-9,max,b+9))continue;
    busy.push([min-10,b-14,max+10,b+14]);shown.add(name);n++;
    dot(a,b,3,'#08192f');dot(a,b,1.9,'#f0fbff');
    g.lineWidth=3.4;g.strokeStyle='rgba(4,17,37,.94)';g.strokeText(name,l,b+.6);
    g.fillStyle='white';g.fillText(name,l,b+.6);
    break;
   }
   if(n>=limit)break;
  }
 }
 return {read,link,lens,draw,wrap,clamp};
})();

