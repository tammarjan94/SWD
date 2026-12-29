'use strict';
// Only one port from the host is used. The page does not receive a Java object.
(()=>{
  let port,hasWind=false,allowed=false,pending,latest='Checking GitHub…';
  const toast=s=>window.WebHost?.toast(s);
  const states={
    current:'Up to date · GitHub Pages',checking:'Checking GitHub…',downloading:'Downloading update…',
    offline:'Saved version · Will retry online',waiting:'Ready · Update will open when you return',
    applied:'Updated · GitHub Pages',failed:'Saved version · Will retry later'
  };
  const ready=()=>!document.hidden&&document.getElementById('overlay')?.hidden&&
    !document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');
  const render=()=>document.querySelectorAll('[data-phone-status]').forEach(el=>{if(el.textContent!==latest)el.textContent=latest});
  function send(type,body={}){
    if(!port){toast('SWD is still starting. Try again shortly.');return false}
    port.postMessage(JSON.stringify({type,...body}));
    return true;
  }
  window.addEventListener('message',event=>{
    if(port||event.data!=='SWD_CHANNEL_1'||!event.ports?.[0])return;
    port=event.ports[0];
    port.onmessage=({data})=>{
      let msg;try{msg=JSON.parse(data)}catch{return}
      if(Object.hasOwn(states,msg.state)){
        latest=states[msg.state];render();
        if(msg.manual||msg.state==='applied')toast(latest);
      }
      if(msg.wind===true)hasWind=true;
      if(typeof msg.permission==='boolean'){
        allowed=msg.permission;
        if(pending){pending(allowed);pending=null;}
        window.tmdAlerts?.();
      }
    };
    send('ready');
  });
  async function save(blob,name){
    if(!blob?.size||blob.size>6*1024*1024)return toast('File is unavailable or too large.');
    const f=new FileReader();
    f.onload=()=>send('save',{name,content:f.result.split(',')[1]});
    f.onerror=()=>toast('File could not be opened.');
    f.readAsDataURL(blob);
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('a,button[data-phone-update]');
    if(!el)return;
    if(el.hasAttribute('data-phone-update')){
      e.preventDefault();send('check');return;
    }
    if(!el.href)return;
    const u=new URL(el.href,location.href);
    if(u.origin!==location.origin){
      e.preventDefault();send('open',{url:u.href});return;
    }
    if(el.hasAttribute('download')){
      e.preventDefault();
      fetch(u.href).then(r=>{if(!r.ok)throw Error();return r.blob()})
        .then(b=>save(b,el.download||u.pathname.split('/').pop())).catch(()=>toast('File unavailable.'));
    }
  },true);
  new MutationObserver(render).observe(document.getElementById('more'),{childList:true,subtree:true});
  window.SWDPhone=Object.freeze({
    get hasWind(){return hasWind},
    wind:()=>hasWind && send('wind'),
    get permitted(){return allowed},ready,save,
    request(){return new Promise(resolve=>{
      pending=resolve;if(!send('request')){pending=null;resolve(false)}
      setTimeout(()=>{if(pending===resolve){pending=null;resolve(false)}},45000);
    })},
    notify:(kind,title,body)=>send('notify',{kind,title,body}),
    settings:()=>send('settings'),
    open:url=>send('open',{url})
  });
})();
