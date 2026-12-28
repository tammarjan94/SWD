'use strict';
const Earth=(()=>{
 let serial=0;
 const atlas={};
 let load;
 function maps(){
  if(!load)load=Promise.all(['borders','earth'].map(async key=>{
   const r=await fetch(key+'.json');
   if(!r.ok)throw Error('Map data');
   atlas[key==='earth'?'world':'borders']=await r.json();
  })).catch(()=>{load=null});
  return load;
 }
 function open(root,place,{sheet,dismiss,escape,coordinates,get,save}){
  const id=++serial,I=Art.icon,html=document.documentElement,native=window.Device;
  const el=s=>root.querySelector(s),overlay=document.getElementById('overlay');
  const flags=get('earthLayers')||{};
  const layers={countries:flags.countries!==false,states:flags.states!==false,cities:flags.cities!==false};
  const button=(key,label,icon)=>`<button type="button" data-earth="${key}" aria-label="${label}" title="${label}">${I(icon,20)}</button>`;
  const toggles=[['countries','Countries'],['states','Provinces'],['cities','Cities']];
  root.innerHTML=`<div class="etools"><button class="etitle" data-earth="guide" aria-label="Earth map guide"><span>Earth</span><small>Surface wind ${I('down',13)}</small></button>
  <div class="ezoom">${button('out','Zoom out','minus')}${button('in','Zoom in','plus')}</div>
  ${button('home','Centre on selected place','gps')}${button('full','Full screen','expand')}</div>
  <div class="eglobe"><canvas aria-label="Earth map for ${escape(place.name)}"></canvas></div>
  <div class="etrail"><div class="elayers">${toggles.map(([k,v])=>`<button data-earth="${k}" aria-pressed="${layers[k]}"><span></span>${v}</button>`).join('')}</div>
  <div class="efoot"><button class="epoint" data-earth="home" title="Centre on selected place"></button><button data-earth="guide" aria-label="Map guide">Map guide ${I('info',16)}</button></div></div>`;
  html.classList.add('earthopen');
  const canvas=el('canvas'),stage=el('.eglobe'),status=el('.epoint'),full=el('[data-earth=full]');
  const header=document.querySelector('header'),nav=document.querySelector('nav');
  const startScale=()=>Math.round(Globe.clamp(stage.clientWidth*5.8,1650,3900));
  let c,hash='',view=null,mode='loading',closed=false,expanded=false;
  let moving=false,settling=false,unsupported=false,original=false,menu=false,placed=false;
  let timer,wait,paintFrame,resizeFrame;
  let error='';
  const winds=EarthWinds(stage,paint);atlas.winds=winds;
  const selected=()=>({lon:place.lon,lat:place.lat,s:startScale()});
  const remote=()=>mode==='online'||mode==='loading';
  const busy=()=>moving||settling;
  function draw(){
   if(closed||!c)return;
   const base=mode!=='online',paused=!base&&(busy()||menu||unsupported||original);
   canvas.style.visibility=paused?'hidden':'visible';
   stage.classList.toggle('ebase',base);
   stage.classList.toggle('eloading',mode==='loading');
   if(!paused)Globe.draw(canvas,c,place,atlas,layers,base,base?null:view);
   let message=coordinates(place),action='home';
   if(mode==='loading'){message='Opening Earth…';action='guide'}
   else if(mode==='offline'){message='Open Nullschool';action='external'}
   else if(unsupported){message='Borders paused · Reset globe';action='reset'}
   else if(menu){message='Earth menu open';action='guide'}
   else if(original){message='Show SWD layers';action='original'}
   else if(!atlas.borders||!atlas.world){message='Preparing map labels…';action='guide'}
   else if(busy())message='Aligning boundaries…';
   else if(view&&layers.states&&c.s*stage.clientWidth/view[0]<570){message='Zoom in for provinces';action='in'}
   const hint=action==='home'?'Centre on '+place.name:message;
   status.setAttribute('aria-label',hint);status.dataset.earth=action;
   status.innerHTML=I(action==='external'?'external':action==='retry'?'refresh':action==='in'?'plus':action==='guide'?'earth':'pin',15)+'<span>'+escape(message)+'</span>';
   el('[data-earth=out]').disabled=c.s<=140||mode==='loading'||unsupported;
   el('[data-earth=in]').disabled=c.s>=24000||mode==='loading'||unsupported;
   for(const [k] of toggles)el('[data-earth='+k+']').setAttribute('aria-pressed',String(layers[k]&&!original));
  }
  function paint(){cancelAnimationFrame(paintFrame);paintFrame=requestAnimationFrame(draw)}
  function frame(){
   if(closed)return;
   const r=stage.getBoundingClientRect();
   if(!r.width||!r.height)return;
   if(remote()&&native?.earthFrame)native.earthFrame(id,window.innerWidth,r.x,r.y,r.width,r.height,!overlay.hidden);
   placed=true;
  }
  function layout(){
   if(closed)return;
   root.style.top=(expanded?0:header.getBoundingClientRect().bottom)+'px';
   root.style.bottom=(expanded?0:window.innerHeight-nav.getBoundingClientRect().top)+'px';
   frame();paint();
  }
  function resize(){
   if(closed)return;
   cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(layout);
  }
  function after(ms){
   clearTimeout(timer);settling=true;
   timer=setTimeout(()=>{settling=false;paint()},ms);
   paint();
  }
  function fallback(reason='Borders only'){
   clearTimeout(wait);clearTimeout(timer);
   mode='offline';menu=moving=settling=unsupported=original=false;error=reason;
   view=null;native?.earthClose?.(id);paint();
  }
  function send(target,force=false,reset=false){
   const next=Globe.link(target,reset?'':hash);
   c=Globe.read(next);hash=next;
   if(mode==='offline'&&!force){paint();return}
   if(!native?.earthMap||!native.earthFrame){fallback();return}
   if(force||!view){mode='loading';view=null}
   unsupported=menu=moving=false;frame();
   if(!placed){fallback();return}
   after(520);clearTimeout(wait);
   wait=setTimeout(()=>fallback(),31500);
   native.earthMap(id,next,force);
  }
  window.earthState=(token,event,value)=>{
   if(token!==id||closed||!remote())return;
   if(event==='error'){fallback();return}
   if(event==='moving'){moving=true;paint();return}
   if(event==='settle'){moving=false;after(700);return}
   if(event!=='view'||!Array.isArray(value)||!(value[0]>0&&value[1]>0))return;
   clearTimeout(wait);
   const updated=Globe.read(value[3]),changed=hash!==value[3];
   view=value;mode='online';menu=!!value[2];unsupported=!updated;
   if(updated){c=updated;hash=value[3]}
   if(changed&&!busy())after(210);else paint();
  };
  function showGuide(){
   const live=remote();
   sheet('Earth map',`<div class="eguide"><div class="tag">${escape(place.name)}</div>
    <small>${coordinates(place)}${place.name==='My location'&&place.area?' · '+escape(place.area):''}</small>
    <p>Tap the place name at the top to search or use your location. The teal pin stays on your selected place. Tap the target to return to it.</p>
    <p>Drag to move. Pinch or use + and − to zoom. Arrows show where the 10 m wind is blowing. Their colours show model wind speed. Circles mean calm wind. Samples use GFS via Open-Meteo. Open Nullschool to explore additional layers and times in a separate tab.</p>
    <div class="ekey"><span data-key="countries">Country</span><span data-key="states">State or province</span><span data-key="disputed">Disputed</span></div>
    <p>Boundaries and cities come from Natural Earth. Lines are approximate. Amber dashes also mark uncertain frontiers. Use the orthographic globe for SWD layers. Borders return when movement stops. Zoom in to see provincial lines.</p>
    <button class="action" data-cmd="retry">${I('refresh',17)} Refresh wind</button>
    ${live?`<button data-cmd="original">${I('layers',18)} ${original?'Show SWD layers':'Show original map only'}</button><button data-cmd="offline">${I('map',18)} Use offline boundaries</button>`:''}
    <button data-cmd="external">${I('external',17)} Open earth.nullschool.net in browser</button>
    <small>Earth is a separate site. It receives the rounded map centre. Its weather layers need internet and are separate from the 5.6 rain forecast. External browsers show the original site.</small></div>`);
   document.querySelector('.eguide').onclick=e=>{
    const key=e.target.closest('[data-cmd]')?.dataset.cmd;
    if(key){dismiss();action(key)}
   };
  }
  function expand(on){
   expanded=on;html.classList.toggle('earthfull',on);
   full.innerHTML=I(on?'collapse':'expand',20);
   full.title=on?'Exit full screen':'Full screen';full.setAttribute('aria-label',full.title);
   layout();
  }
  function action(k){
   if(!k||closed)return;
   if(Object.prototype.hasOwnProperty.call(layers,k)){
    if(original){original=false;layers[k]=true}else layers[k]=!layers[k];
    save('earthLayers',layers);paint();return;
   }
   if(k==='home')send(selected(),unsupported||menu,unsupported);
   if(k==='reset'){original=false;send(selected(),true,true)}
   if(k==='full')expand(!expanded);
   if(k==='in'||k==='out')send({...c,s:Globe.clamp(Math.round(c.s*(k==='in'?1.55:1/1.55)),140,24000)});
   if(k==='retry'){winds.reset();send(c,true)}
   if(k==='original'){original=!original;paint()}
   if(k==='offline')fallback('Offline map');
   if(k==='guide')showGuide();
   if(k==='external'){
    const path=Globe.link(c,hash);
    if(native?.earthBrowser)native.earthBrowser(path);
    else window.open('https://earth.nullschool.net/#'+path,'_blank','noopener,noreferrer');
   }
  }
  root.onclick=e=>action(e.target.closest('[data-earth]')?.dataset.earth);
  // Local map gestures work even when Earth cannot be reached.
  const fingers=new Map();let drag;
  function measure(){
   const [a,b]=[...fingers.values()];
   return !a?null:!b?{x:a.x,y:a.y,d:0}:{x:(b.x+a.x)/2,y:(b.y+a.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  function resetDrag(){drag={pt:measure(),start:c}}
  stage.onpointerdown=e=>{
   if(mode!=='offline'||e.target.closest('button'))return;
   stage.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});resetDrag();
  };
  stage.onpointermove=e=>{
   if(mode!=='offline'||!fingers.has(e.pointerId)||!drag?.pt)return;
   fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   const n=measure(),{pt,start}=drag,k=180/Math.PI/start.s;
   const d=pt.d>0&&n.d>0?n.d/pt.d:1;
   c={s:Globe.clamp(start.s*d,140,24000),lon:Globe.wrap(start.lon-(n.x-pt.x)*k/Math.max(.1,Math.cos(start.lat*Math.PI/180))),lat:Globe.clamp(start.lat+(n.y-pt.y)*k,-90,90)};
   paint();
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{fingers.delete(e.pointerId);resetDrag()};
  const observer=new MutationObserver(frame);observer.observe(overlay,{attributes:true,attributeFilter:['hidden']});
  const size=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
  for(const node of [header,nav,stage])size?.observe(node);
  window.addEventListener('resize',resize);
  layout();c=selected();send(c);
  maps().then(()=>{if(!closed)paint()});
  return {
   refresh(){if(unsupported)action('reset');else action('retry')},
   pause(){if(!moving)return;moving=false;paint()},
   wake(){winds.reset();resize()},
   exitFull(){if(!expanded)return false;expand(false);return true},
   close(){
    closed=true;winds.close();delete atlas.winds;observer.disconnect();size?.disconnect();window.removeEventListener('resize',resize);
    clearTimeout(wait);clearTimeout(timer);cancelAnimationFrame(paintFrame);cancelAnimationFrame(resizeFrame);
    native?.earthClose?.(id);delete window.earthState;
    html.classList.remove('earthopen','earthfull');root.onclick=null;root.innerHTML='';
   }
  };
 }
 return {open};
})();

