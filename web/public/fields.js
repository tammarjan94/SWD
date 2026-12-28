'use strict';
// Model maps are an independent request. Never read or write the 5.6 input packet.
const Fields=(()=>{
 const defs={
  temp:['Temp','temperature_2m','°C',[-20,0,15,25,35,45],['935ad2','286eb5','139eac','62a16a','d48231','c23c54']],
  wind:['Wind','wind_speed_10m','km/h',[0,10,25,45,75,110],['244775','138a99','50a66b','d7aa48','d76034','b64491']],
  humid:['Humidity','relative_humidity_2m','%',[0,25,50,75,100],['9a5135','c49141','1b9684','156bae','704eba']],
  press:['Pressure','pressure_msl','hPa',[980,995,1010,1025,1040],['89419a','306db9','27887e','b88a43','c84349']]
 };
 let cached;
 async function load(pr,signal,force){
  const key=pr.seg.map(s=>s.bbox).join(';');
  if(!force&&cached?.key===key&&Date.now()-cached.fetched<300000)return cached;
  let latitude=[],longitude=[];
  for(let r=0;r<5;r++)for(let c=0;c<5;c++){
   latitude.push((pr.top-r*pr.dy/4).toFixed(5));
   longitude.push(Weather.wrap(pr.west+c*pr.dx/4).toFixed(5));
  }
  const res=await Weather.net('wx',{latitude:latitude.join(','),longitude:longitude.join(','),current:'temperature_2m,wind_speed_10m,wind_direction_10m,relative_humidity_2m,pressure_msl',wind_speed_unit:'kmh',timeformat:'unixtime',models:'gfs_seamless'},signal);
  if(!Array.isArray(res)||res.length!==25||signal.aborted)throw Error('Grid unavailable');
  const data=res.map(x=>x?.current),at=Math.max(...data.map(d=>d?.time||0))*1000;
  if(Date.now()-at>90*60000||at>Date.now()+15*60000)throw Error('Grid expired');
  return cached={key,fetched:Date.now(),at,data:data.map(d=>d?.time===at/1000?d:null)};
 }
 const rgb=x=>[0,2,4].map(n=>parseInt(x.slice(n,n+2),16));
 function paint(ctx,grid,mode,wi,ht){
  const [,key,,steps,colours]=defs[mode],palette=colours.map(rgb),values=grid.data.map(p=>p?.[key]);
  if(!values.some(Number.isFinite))return false;
  const c=document.createElement('canvas');c.width=180;c.height=164;
  const a=c.getContext('2d'),image=a.createImageData(c.width,c.height),px=image.data;
  // Interpolate only between simultaneous neighbours. Missing cells retain the base map.
  for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
   const x=i/45,y=j/41,u=Math.floor(x),v=Math.floor(y),m=x-u,n=y-v,k=v*5+u;
   const q=[values[k],values[k+1],values[k+5],values[k+6]];
   if(!q.every(Number.isFinite))continue;
   const z=((1-m)*q[0]+m*q[1])*(1-n)+((1-m)*q[2]+m*q[3])*n;
   let h=1;while(h<steps.length-1&&z>steps[h])h++;
   const s=Math.min(1,Math.max(0,(z-steps[h-1])/(steps[h]-steps[h-1]))),offset=4*(j*c.width+i);
   for(let l=0;l<3;l++)px[offset+l]=palette[h-1][l]*(1-s)+palette[h][l]*s;
   px[offset+3]=215;
  }
  a.putImageData(image,0,0);ctx.drawImage(c,0,0,wi,ht);
  return true;
 }
 function numbers(ctx,grid,mode,wi,ht){
  const key=defs[mode][1];
  ctx.save();ctx.textAlign='center';ctx.font='bold 25px sans-serif';ctx.lineJoin='round';
  for(let i=0;i<25;i++){
   const d=grid.data[i],z=d?.[key];
   if(!ok(z))continue;
   const x=(i%5)*wi/4,y=Math.floor(i/5)*ht/4;
   if(x===0||x===wi||y===0||y===ht)continue;
   ctx.save();ctx.translate(x,y-(i===12?48:0));ctx.fillStyle='#fff';ctx.strokeStyle='#082235d0';ctx.lineWidth=6;
   const t=String(Math.round(z));ctx.strokeText(t,0,8);ctx.fillText(t,0,8);
   if(mode==='wind'&&ok(d.wind_direction_10m)&&z>0){
    ctx.translate(0,-34);ctx.rotate((d.wind_direction_10m+180)*Math.PI/180);
    ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(11,12);ctx.lineTo(0,6);ctx.lineTo(-11,12);ctx.closePath();ctx.stroke();ctx.fill();
   }
   ctx.restore();
  }
  ctx.restore();
 }
 function legend(mode){
  const [,,unit,steps,colours]=defs[mode];
  const stops=steps.map((s,i)=>'#'+colours[i]+' '+100*(s-steps[0])/(steps[steps.length-1]-steps[0])+'%');
  const about=mode==='wind'?'10 m wind · Arrows point downwind':mode==='press'?'Mean sea level pressure':mode==='humid'?'Relative humidity at 2 m':'Air temperature at 2 m';
  return `<div class="row"><b>${about}</b><small>${unit}</small></div><div class="fieldbar" style="background:linear-gradient(90deg,${stops.join(',')})"></div><div class="row">${steps.map(s=>'<small>'+s+'</small>').join('')}</div>`;
 }
 function arrows(ctx,pr,place,scan,at,height){
  if(!scan?.tracks||Date.now()-scan.at>3600000||Math.abs(at-scan.at)>60000||Math.abs(place.lat)>80)return 0;
  const xy=p=>[pr.x(place.lon+p.x/(111.195*Math.cos(place.lat*Math.PI/180))),pr.y(place.lat+p.y/111.195)];
  let count=0;
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  for(const t of scan.tracks){
   if(!ok(t.vx)||!ok(t.vy)||!t.speed||!t.path?.length)continue;
   const [x,y]=xy(t),[xx,yy]=xy({x:t.x+t.vx*.5,y:t.y+t.vy*.5});
   if(x<0||x>720||y<0||y>height)continue;
   ctx.beginPath();for(const p of t.path)ctx.lineTo(...xy(p));
   ctx.lineTo(xx,yy);
   const angle=Math.atan2(yy-y,xx-x);
   for(const v of [-.57,.57]){ctx.moveTo(xx,yy);ctx.lineTo(xx-14*Math.cos(angle+v),yy-14*Math.sin(angle+v))}
   ctx.lineWidth=8;ctx.strokeStyle='#072539';ctx.stroke();ctx.lineWidth=4;ctx.strokeStyle='#68ffe1';ctx.stroke();
   ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();count++;
  }
  ctx.restore();return count;
 }
 return {defs,load,paint,numbers,legend,arrows};
})();
