// Runs inside the Device adapter. "target" is the same provider selector as the original web app.
const nativeFetch=window.fetch.bind(window);
const here=__SWD_PATH__;
const unavailable=()=>new Response('Weather source unavailable',{status:503});
const loadSnapshot=(name,opts)=>nativeFetch(here+'data/'+name,{...opts,credentials:'omit',cache:'no-store'});
async function cyclone(query,opts){
  const r=await loadSnapshot('cyclone.json',opts);
  if(!r.ok)return unavailable();
  const c=await r.json(), elapsed=Date.now()-c.checked;
  if(!Number.isFinite(elapsed)||elapsed < -600000 || elapsed>8*3600000)return unavailable();
  if(!query.has('file'))return Response.json(c.file?{fpoint:c.file}:[]);
  return query.get('file')===c.file&&c.points?Response.json(c.points):unavailable();
}
window.fetch=async(input,opts)=>{
  if(input==='/bulletin.json')return nativeFetch(here+'bulletin.json',opts);
  if(typeof input!=='string'||!input.startsWith('/net/'))return nativeFetch(input,opts);
  const u=new URL(input,location.href), name=u.pathname.slice(5), q=u.searchParams;
  const spec=target(u);
  if(!spec||name.includes('/'))return new Response('Invalid weather request',{status:400});
  if(name==='nmme')return loadSnapshot([q.get('model'),q.get('variable'),q.get('issue'),'nc'].join('.'),opts);
  if(['nino','dmi','ao','nao','rmm'].includes(name))return loadSnapshot(name+'.txt',opts);
  const direct=()=>nativeFetch(spec.dest,{...opts,credentials:'omit',referrerPolicy:'no-referrer',mode:'cors'});
  if(name==='india'){
    try{
      const r=await direct();
      if(r.ok&&r.headers.get('content-type')?.includes('json'))return r;
    } catch(e) { if(opts?.signal?.aborted)throw e; }
    return cyclone(q,opts);
  }
  return direct();
};
