'use strict';
// SWD Wind keeps its camera/time hash private so Back and deep links still belong to SWD.
const Earth=(()=>{
 const H=3600000,levels=['surface','1000hPa','850hPa','700hPa','500hPa','250hPa','70hPa','10hPa'];
 const step=()=>Math.floor(Date.now()/(3*H))*3*H;
 const format=t=>new Date(t).toISOString().slice(0,16).replace('T',' ');
 const urlTime=t=>format(t).replaceAll('-','/').replace(' ','/').replace(':','')+'Z';
 function open(stage,place){
  const html=document.documentElement,header=document.querySelector('header'),nav=document.querySelector('nav');
  html.classList.add('earthopen');
  function canvas(cls){
   const el=document.createElement('canvas');el.className='wind-'+cls;stage.append(el);return el;
  }
  const base=canvas('base'),color=canvas('color'),surface=canvas('surface');
  surface.setAttribute('aria-label','SWD Wind 1.3 · Drag to rotate, pinch or scroll to zoom, tap for wind');
  const home='orthographic='+[place.lon,place.lat,Math.max(920,Math.min(innerWidth*3.1,2500))].join(',');
  const initial='current/wind/surface/level/'+home;
  const life=new AbortController(),signal=life.signal,source=WindFlow.source(),renderer=WindFlow.render(surface,color);
  let hash='#'+initial,cam=Globe.read(initial),stamp=step(),globe,deck,grid,job,timer,resizeFrame,paintFrame;
  let full=false,paused=false,unit=0,loading=false,indexReady,loadingAtlas=false;
  const pointers=new Map();
  const local={
   stage,surface,home,levels,layer:'wind',level:'surface',layers:Object.keys(WindFlow.layers),
   grid:false,hd:false,utc:false,playing:!matchMedia('(prefers-reduced-motion: reduce)').matches,
   closed:false,notice:'Loading wind…',field:source.field,
   route:{get hash(){return hash},set hash(v){navigate(v)},reload:refresh},
   context(){
    const level=parseInt(local.level)||0;
    return {level,stamp,key:stamp+'|'+level,now:hash.startsWith('#current/'),name:level?level+' hPa':'Surface'};
   },
   clock(){
    const offset=local.utc?0:new Date(stamp).getTimezoneOffset()*60000;
    return format(stamp-offset)+(local.utc?' UTC':' Local');
   },
   setLevel(level){
    const part=level==='surface'?'surface/level':'isobaric/'+level;
    navigate(hash.replace(/wind\/(surface\/level|isobaric\/\d+hPa)/,'wind/'+part));
   },
   setLayer(layer){local.layer=layer;load();},
   toggle(key,value){local[key]=value;paint();},
   expand(value){full=value;html.classList.toggle('earthfull',full);layout();},
   external(){
    const path=hash.slice(1).replace('/orthographic=',(local.layer==='wind'?'':'/overlay='+local.layer)+'/orthographic=');
    window.Device.earthBrowser(path);
   },
   units(){unit=(unit+1)%3;},
   reading(lon,lat){
    const p=grid?.read(lon,lat);
    if(!p||!p.every(Number.isFinite))return loading?'Loading wind…':'No matching wind reading';
    const [u,v,z]=p,velocity=Math.hypot(u,v);
    const [factor,suffix]=[[3.6,'km/h'],[1,'m/s'],[1.94384,'kt']][unit];
    const deg=Math.round(Math.atan2(-u,-v)*180/Math.PI+360)%360;
    const extra=['none','wind'].includes(local.layer)?'':' · '+z.toFixed(1)+' '+WindFlow.layers[local.layer][3];
    return (grid.regional?'≈ ':'')+(velocity<.05?'Calm':deg+'° · '+(velocity*factor).toFixed(1)+' '+suffix)+extra;
   },
   action(id){
    if(id==='motion'){
     local.playing=!local.playing;renderer.play(local.playing&&!paused);deck.update();return;
    }
    const when=id==='now'?'current':urlTime(stamp+(id==='next'?3:-3)*H);
    navigate('#'+when+hash.slice(hash.indexOf('/wind/')));
   }
  };
  function navigate(raw){
   if(local.closed)return;
   const next='#'+raw.replace(/^#/,'');
   const match=next.match(/^#(current|(\d{4})\/(\d\d)\/(\d\d)\/(\d\d)(\d\d)Z)\/wind\/(surface\/level|isobaric\/(\d+hPa))\//);
   const target=Globe.read(next);
   if(!match||!target)return;
   const t=match[1]==='current'?step():Date.UTC(+match[2],+match[3]-1,+match[4],+match[5],+match[6]);
   const level=match[8]||'surface',changed=t!==stamp||level!==local.level;
   const moved=target.lon!==cam.lon||target.lat!==cam.lat||target.s!==cam.s;
   hash=next;cam=target;local.level=level;stamp=t;
   if(changed||(moved&&(!grid||grid.regional)))load(moved&&!changed?420:80);
   else if(moved)paint();
   deck?.update();
  }
  function move(c){
   const view='orthographic='+[Globe.wrap(c.lon).toFixed(5),Globe.clamp(c.lat,-89.9,89.9).toFixed(5),Globe.clamp(Math.round(c.s),95,32000)].join(',');
   navigate(hash.replace(/orthographic=[^/]+/,view));
  }
  function paint(){
   if(paintFrame||local.closed||paused)return;
   paintFrame=requestAnimationFrame(()=>{
    paintFrame=0;
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h||local.closed||paused)return;
    Globe.draw(base,cam,null,{world:globe},{cities:false},true);
    if(local.grid){
     const g=base.getContext('2d'),lens=Globe.lens(cam,w,h);
     g.strokeStyle='#ffffff52';g.lineWidth=.6;g.beginPath();
     for(let i=-180;i<180;i+=10){
      let last=false;
      for(let j=-90;j<=90;j++){
       const p=lens.point(i,j);
       if(p)last?g.lineTo(...p):g.moveTo(...p);
       last=p;
      }
     }
     for(let j=-80;j<=80;j+=10){
      let last=false;
      for(let i=-180;i<=180;i++){
       const p=lens.point(i,j);
       if(p)last?g.lineTo(...p):g.moveTo(...p);
       last=p;
      }
     }
     g.stroke();
    }
    renderer.draw(cam,grid,local.layer,local.hd);renderer.play(local.playing);
    deck?.update();
   });
  }
  function layout(){
   if(local.closed)return;
   stage.style.top=(full?0:header.getBoundingClientRect().bottom)+'px';
   stage.style.bottom=(full?0:Math.max(0,innerHeight-nav.getBoundingClientRect().top))+'px';
   cancelAnimationFrame(resizeFrame);
   resizeFrame=requestAnimationFrame(()=>{
    if(local.closed)return;
    if(grid?.regional)load(400);else paint();
   });
  }
  function load(delay=60){
   if(local.closed)return;
   clearTimeout(timer);job?.abort();renderer.clear();grid=null;
   loading=true;local.notice='Loading wind…';paint();deck?.update();
   const controller=job=new AbortController(),s=controller.signal,c=local.context();
   const kind=WindFlow.layers[local.layer][0];
   timer=setTimeout(async()=>{
    const limit=setTimeout(()=>controller.abort(),24000);
    let result;
    try{
     await indexReady;if(s.aborted)return;
     try{
      const [raw,scalar]=await Promise.all([deck.data(c,'wind',s),['wind','none'].includes(kind)?null:deck.data(c,kind,s)]);
      result=WindFlow.globalMap(raw,scalar,kind);
     }catch{
      if(s.aborted)return;
      result=await WindFlow.regional(c,cam,stage.clientWidth,stage.clientHeight,kind,s);
     }
    }catch{}finally{
     clearTimeout(limit);
     if(job===controller&&!local.closed){
      loading=false;grid=result;local.notice=grid?'':'Wind unavailable for this time or level';
      paint();deck.update();
     }
    }
   },delay);
  }
  async function atlas(){
   if(loadingAtlas||!local.swdAtlasPart)return;
   loadingAtlas=true;
   try{
    const r=await fetch('wind-atlas.json',{signal});
    if(!r.ok)throw Error();
    const text=await r.text();
    if(!signal.aborted)deck.atlas(text);
   }catch{if(!signal.aborted)deck.error('City atlas unavailable. Try Refresh.');}
   finally{loadingAtlas=false;}
  }
  function refresh(){
   if(local.closed)return;
   if(hash.startsWith('#current/'))stamp=step();
   if(!globe)fetch('earth.json',{signal}).then(r=>r.json()).then(world=>{globe=world;paint();}).catch(()=>{});
   atlas();source.clear();
   indexReady=Promise.race([source.refresh(signal),new Promise(resolve=>setTimeout(resolve,3500))]);
   load();
  }
  function relative(e){
   const b=surface.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];
  }
  let start=null,drag=false;
  function gesture(){
   const [p,q]=pointers.values();
   if(!p)return null;
   return {x:q?(p[0]+q[0])/2:p[0],y:q?(p[1]+q[1])/2:p[1],d:q?Math.max(1,Math.hypot(q[0]-p[0],q[1]-p[1])):1,cam};
  }
  surface.onpointerdown=e=>{
   if(e.button!==0)return;
   surface.setPointerCapture(e.pointerId);
   pointers.set(e.pointerId,relative(e));start=gesture();
   if(pointers.size>1){drag=true;deck.moving();}
  };
  surface.onpointermove=e=>{
   if(!pointers.has(e.pointerId)||!start)return;
   pointers.set(e.pointerId,relative(e));
   const p=gesture(),dx=p.x-start.x,dy=p.y-start.y;
   if(!drag&&Math.hypot(dx,dy)<5)return;
   if(!drag){drag=true;deck.moving();}
   const c=start.cam,k=180/Math.PI/c.s;
   move({lon:c.lon-k*dx/Math.max(.2,Math.cos(c.lat*Math.PI/180)),lat:c.lat+k*dy,s:c.s*p.d/start.d});
  };
  surface.onpointercancel=surface.onlostpointercapture=surface.onpointerup=e=>{
   if(!pointers.delete(e.pointerId))return;
   if(!pointers.size){
    if(drag)deck.settled();
    else if(e.type==='pointerup'){
     const [x,y]=relative(e),p=Globe.lens(cam,surface.clientWidth,surface.clientHeight).invert(x,y);
     if(p&&!deck.tap(x,y))navigate(hash.split('/loc=')[0]+'/loc='+p.lon.toFixed(3)+','+p.lat.toFixed(3));
    }
    drag=false;
   }
   start=gesture();
  };
  surface.addEventListener('wheel',e=>{
   e.preventDefault();deck.moving();move({...cam,s:cam.s*(e.deltaY<0?1.15:1/1.15)});deck.settled();
  },{passive:false,signal});
  deck=SWDWind.mount(local);
  const observer=new ResizeObserver(layout);observer.observe(header);observer.observe(nav);
  window.addEventListener('resize',layout,{signal});layout();refresh();
  const clock=setInterval(()=>{if(!paused&&hash.startsWith('#current/')&&stamp!==step())refresh();},60000);
  return {
   refresh,exitFull:()=>local.windDeckBack(),
   pause(){paused=true;renderer.stop();},
   wake(){paused=false;layout();if(hash.startsWith('#current/')&&stamp!==step()||!loading&&!grid)refresh();},
   close(){
    local.closed=true;life.abort();job?.abort();clearInterval(clock);clearTimeout(timer);
    observer.disconnect();cancelAnimationFrame(resizeFrame);cancelAnimationFrame(paintFrame);
    renderer.clear();deck.close();source.clear();stage.replaceChildren();
    html.classList.remove('earthopen','earthfull');
   }
  };
 }
 return {open};
})();
