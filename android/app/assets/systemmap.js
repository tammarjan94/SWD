'use strict';
const SystemMap=(()=>{
 const S=Synoptic,W=800,H=600,D=50,R=Math.PI/180,F=Number.isFinite;
 const colours={low:'#ff976e',upper:'#bca6ff',uac:'#59e0ce',wd:'#c1a5ff',agency:'#ffd26b'};
 const colour=t=>colours[t.office?'agency':t.wd?'wd':t.type];
 const icon=(t,p)=>{
  if(!t.office)return t.wd?'WD':t.type==='low'?'L':t.type==='uac'?'UAC':'T';
  const grades={'Low pressure area':'L','Well-marked low':'WML','Depression':'D','Deep depression':'DD',
   'Cyclonic storm':'CS','Severe cyclonic storm':'SCS','Very severe cyclonic storm':'VSCS',
   'Extremely severe cyclonic storm':'ESCS','Super cyclonic storm':'SuCS','Tropical depression':'TD','Tropical storm':'TS','Typhoon':'TY','Hurricane':'HU','Tropical cyclone':'TC'};
  return grades[p?.stage]||grades[t.path[0].stage]||t.office;
 };
 function line(ctx,a,b,w,c){
  ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
 }
 function dot(ctx,x,y,r,fill,stroke='',weight=2){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.stroke()}
 }
 function label(ctx,x,y,s,size=21,fill='#c6e4ef',weight=500,align='center'){
  ctx.font=weight+' '+size+'px sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.strokeStyle='#061827ed';ctx.lineWidth=6;ctx.strokeText(s,x,y);ctx.fillStyle=fill;ctx.fillText(s,x,y);
 }
 function land(ctx,g,earth){
  ctx.fillStyle='#0b273f';ctx.fillRect(0,0,W,H);
  ctx.lineJoin='round';
  if(earth)for(const [x0,y0,x1,y1,pts] of earth[0]){
   if(y0/100>g.lat+6*g.dy||y1/100<g.lat-6*g.dy)continue;
   for(const s of [-360,0,360]){
    if(x1/100+s<g.lon-8*g.dx||x0/100+s>g.lon+8*g.dx)continue;
    ctx.beginPath();
    for(let j=0;j<pts.length;j+=2){
     const x=D*(8+(pts[j]/100+s-g.lon)/g.dx),y=D*(6+(g.lat-pts[j+1]/100)/g.dy);
     if(j)ctx.lineTo(x,y);else ctx.moveTo(x,y);
    }
    ctx.closePath();ctx.fillStyle='#1a3b49';ctx.fill();ctx.lineWidth=1.7;ctx.strokeStyle='#567b86';ctx.stroke();
   }
  }
  for(let x=0;x<=16;x+=2)line(ctx,[D*x,0],[D*x,H],1,'#98d8f31f');
  for(let y=0;y<=12;y+=2)line(ctx,[0,D*y],[W,D*y],1,'#98d8f31f');
 }
 const palettes={
  rain:[[.2,65,158,204],[2,31,186,190],[5,63,194,124],[10,248,205,70],[20,250,123,61],[40,212,74,126]],
  wind:[[10,65,151,196],[20,49,188,182],[35,223,199,91],[50,251,132,60],[70,230,84,111],[100,189,124,240]]
 };
 function field(ctx,frame,key){
  const pal=palettes[key],c=document.createElement('canvas');
  c.width=256;c.height=192;
  const a=c.getContext('2d'),image=a.createImageData(c.width,c.height),bytes=image.data;
  for(let y=0;y<192;y++)for(let x=0;x<256;x++){
   const u=x>>4,v=y>>4,i=v*17+u,m=(x%16)/16,n=(y%16)/16;
   const s=frame[i]?.[key],t=frame[i+1]?.[key],p=frame[i+17]?.[key],q=frame[i+18]?.[key];
   if(!F(s)||!F(t)||!F(p)||!F(q))continue;
   const z=(s*(1-m)+t*m)*(1-n)+(p*(1-m)+q*m)*n;
   if(z<pal[0][0])continue;
   let b=0;while(b+1<pal.length&&z>=pal[b+1][0])b++;
   const pos=4*(y*256+x);
   for(let k=1;k<=3;k++)bytes[pos+k-1]=pal[b][k];
   bytes[pos+3]=Math.min(208,110+b*21);
  }
  a.putImageData(image,0,0);ctx.drawImage(c,0,0,W,H);
 }
 function contours(ctx,frame,focus){
  const words=[];
  for(let y=0;y<12;y++)for(let x=0;x<16;x++){
   const i=17*y+x,a=[i,i+1,i+18,i+17].map(j=>frame[j]?.p);
   if(!a.every(F))continue;
   const ps=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]];
   for(let v=Math.ceil(Math.min(...a)/4)*4;v<=Math.max(...a);v+=4){
    const hits=[];
    for(let k=0;k<4;k++){
     const m=(k+1)%4;if((a[k]<v)===(a[m]<v))continue;
     const f=(v-a[k])/(a[m]-a[k]);
     hits.push(ps[k].map((w,j)=>D*(w+(ps[m][j]-w)*f)));
    }
    if(hits.length!==2)continue;
    line(ctx,hits[0],hits[1],focus?2.6:1.25,focus?'#add9e7ad':'#b8deed49');
    const [cx,cy]=hits[0];
    if(focus&&cx>45&&cy>60&&cy<H-40&&cx<W-65&&!words.some(w=>Math.hypot(w.x-cx,w.y-cy)<(w.v===v?375:146)))
     words.push({x:cx,y:cy,v});
   }
  }
  for(const t of words)label(ctx,t.x,t.y,String(t.v),19,'#ccedfa',600);
 }
 function arrow(ctx,x,y,angle,size,c,w){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(-size,0);ctx.lineTo(size,0);ctx.moveTo(size*.38,-size*.5);ctx.lineTo(size,0);ctx.lineTo(size*.38,size*.5);ctx.stroke();ctx.restore();
 }
 function winds(ctx,frame,l){
  for(let j=1;j<12;j++)for(let i=1;i<16;i++){
   const v=frame[j*17+i]?.w[l];if(!v)continue;
   const speed=Math.hypot(...v)*3.6;
   if(speed<2)continue;
   arrow(ctx,i*D,j*D,Math.atan2(-v[1],v[0]),Math.min(20,7+Math.sqrt(speed)*1.1),speed>100?'#f7b574':speed>55?'#fdde97':'#aeeae9bf',3);
  }
 }
 function draw(canvas,{g,earth,frame,mode,place,entries,selected,alternate,pin,time}){
  const ctx=canvas.getContext('2d');
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  const xy=p=>g.xy(p).map(n=>n*D);
  land(ctx,g,earth);
  if(frame){
   if(palettes[mode])field(ctx,frame,mode);
   if(mode==='rain'||mode==='pressure')contours(ctx,frame,mode==='pressure');
   if(F(+mode))winds(ctx,frame,+mode);
   frame.forEach((p,i)=>{
    if(!p||mode==='rain'&&!F(p.rain)||mode==='wind'&&!F(p.wind)||mode==='pressure'&&!F(p.p)||F(+mode)&&!p.w[+mode]){
     const x=(i%17)*D,y=Math.floor(i/17)*D;
     ctx.fillStyle='#06182789';ctx.fillRect(x-25,y-25,50,50);
     line(ctx,[x-14,y+14],[x+14,y-14],1.5,'#aacbd450');
    }
   });
  }
  const occupied=[],hit=[];
  function avoid(x,y,a,b){occupied.push([x,y,a,b])}
  function room(x,y,a,b){return x>a&&x<W-a&&y>b&&y<H-b&&!occupied.some(([u,v,w,h])=>Math.abs(x-u)<a+w&&Math.abs(y-v)<b+h)}
  function track(t,alt=false){
   const dots=(t.office?t.path:t.points).filter(Boolean);
   const color=alt?'#f6c369':colour(t);
   ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
   for(let i=1;i<dots.length;i++){
    const p=xy(dots[i-1]),q=xy(dots[i]);
    if(Math.abs(p[0]-q[0])>W*1.5)continue;
    ctx.setLineDash(alt?[4,10]:dots[i].at>time?[12,8]:[]);
    line(ctx,p,q,alt?8:10,'#071926cc');line(ctx,p,q,alt?4:5.5,color);
   }
   ctx.setLineDash([]);
   for(let i=0;i<dots.length;i++){
    const q=dots[i],[x,y]=xy(q);
    const spacing=alt?4:6;
    if(i===0||i===dots.length-1||t.office||i%2===0){
     dot(ctx,x,y,spacing,'#0f2636',color,3);
     if(!alt&&i>0&&q.at>time&&room(x,y-23,31,16)&&g.inside(q)){
      const hrs=Math.round((q.at-time)/S.H);if(hrs%12===0||i===dots.length-1){
       label(ctx,x,y-23,'+'+hrs+'h',18,color,700);avoid(x,y-23,31,16);
      }
     }
    }
    if(!alt&&i===dots.length-1&&i>0){
     const prev=xy(dots[i-1]);
     if(Math.hypot(x-prev[0],y-prev[1])>14)arrow(ctx,x,y,Math.atan2(y-prev[1],x-prev[0]),15,color,4);
    }
   }
   ctx.restore();
  }
  const home=xy(place);
  if(g.inside(place))avoid(home[0],home[1]+10,94,42);
  if(pin&&g.inside(pin))avoid(...xy(pin),32,32);
  if(alternate)track(alternate,true);
  if(selected)track(selected);
  // The small central point stays on the geographic coordinate, even
  // when a nearby label has to move to keep the point or place visible.
  const order=entries.filter(a=>a.p&&g.inside(a.p)).sort((a,b)=>Number(a.t!==selected)-Number(b.t!==selected));
  const centres=order.map(e=>xy(e.p));
  const trail=selected?(selected.office?selected.path:selected.points).filter(Boolean).map(xy):[];
  for(const entry of order){
   const {t,p}=entry,[px,py]=xy(p),active=t===selected,text=icon(t,p),w=Math.max(23,text.length*7+10);
   let x=px,y=py,cost=Infinity;
   for(const [dx,dy] of [[-58,-42],[58,-42],[-62,32],[62,32],[0,-66],[0,66],[-77,0],[77,0]]){
    const a=px+dx,b=py+dy;
    if(a<w+6||a>W-w-6||b<27||b>H-33)continue;
    let loss=0;
    if((b<70&&a<205)||(b<68&&a>715)||(b>H-70&&a>W-215))loss+=5;
    if(!room(a,b,w+3,22))loss+=3;
    if(centres.some(([u,v])=>Math.hypot(u-a,v-b)<w+18))loss+=6;
    if(trail.some(([u,v])=>Math.hypot(u-a,v-b)<w+12))loss+=4;
    if(hit.some(h=>Math.abs(h.x-a)<h.w+w+8&&Math.abs(h.y-b)<49))loss+=8;
    if(loss<cost){cost=loss;x=a;y=b}
    if(!loss)break;
   }
   avoid(x,y,w+4,24);avoid(px,py,19,19);
   hit.push({x,y,t,w,active,p,px,py,text});
  }
  if(earth){
   let n=0;
   for(const [name,lat,lon] of earth[1]){
    if(n>=(F(+mode)?6:10))break;
    const p={lat,lon};if(!g.inside(p)||name.toLowerCase()===place.name.toLowerCase())continue;
    const [x,y]=xy(p),w=name.length*5.5+7;
    if(!room(x,y,w,21))continue;
    dot(ctx,x-w+1,y,3.4,'#c0d8e6');label(ctx,x+3,y,name,20);
    avoid(x,y,w+6,21);n++;
   }
  }
  for(const {x,y,t,w,active,p,px,py,text} of [...hit].reverse()){
   const color=colour(t),axis=t.type==='upper'&&!p.closed;
   line(ctx,[px,py],[x,y],5,'#061729e6');
   line(ctx,[px,py],[x,y],2.2,color);
   if(p.diffuse){
    ctx.setLineDash([5,6]);dot(ctx,px,py,36,color+'1b',color+'b8',2);ctx.setLineDash([]);
   }else if(active)dot(ctx,px,py,22,color+'35',color+'b8',2);
   if(axis){
    ctx.setLineDash([5,5]);dot(ctx,px,py,13,'#061929b3',color,3);ctx.setLineDash([]);
   }else{
    dot(ctx,px,py,active?13:10,'#051a2d',color,3);
    dot(ctx,px,py,active?6:4,color);
   }
   ctx.beginPath();
   ctx.moveTo(x-w+11,y-20);ctx.arcTo(x+w,y-20,x+w,y+20,11);
   ctx.arcTo(x+w,y+20,x-w,y+20,11);ctx.arcTo(x-w,y+20,x-w,y-20,11);
   ctx.arcTo(x-w,y-20,x+w,y-20,11);ctx.closePath();
   ctx.fillStyle=active?color:'#071c2e';ctx.fill();ctx.lineWidth=2.6;ctx.strokeStyle=active?'#082336':color;ctx.stroke();
   ctx.font='bold '+(text.length>3?18:22)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=active?'#081d2e':color;
   ctx.fillText(text,x,y+1,2*w-9);
  }
  if(g.inside(place)){
   const [x,y]=home;
   dot(ctx,x,y,18,'#8cffff2e');dot(ctx,x,y,9,'#0d908b','#fff',4);
   const v=place.name.length>19?place.name.slice(0,17)+'…':place.name,w=v.length*6.4;
   label(ctx,S.clamp(x,w+4,W-w-4),y>H-48?y-30:y+32,v,23,'#fff',700);
  }
  if(pin&&g.inside(pin)){
   const [x,y]=xy(pin);
   dot(ctx,x,y,13,'#fff3','#fff',3);dot(ctx,x,y,4,'#fff');
  }
  return (x,y)=>{
   const l=hit.find(h=>Math.abs(x*W-h.x)<h.w+8&&Math.abs(y*H-h.y)<28);
   if(l)return l.t;
   const nearest=hit.map(h=>({t:h.t,d:Math.hypot(x*W-h.px,y*H-h.py)})).sort((a,b)=>a.d-b.d)[0];
   return nearest?.d<28?nearest.t:null;
  };
 }
 return {draw,colour,icon};
})();
