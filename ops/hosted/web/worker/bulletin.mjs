// Public read-through cache. Request data never enters the model, object names, clock or provider URL.
const INDEX='swd/v1/catalog.json', HOUR=3600000;
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
const bytes=s=>new TextEncoder().encode(s);
const pk=t=>new Date(t+5*HOUR).toISOString();
const rawPath=hash=>'swd/v1/grids/'+hash+'.nc';
const reason=e=>e?.message==='No publication'?'pending':'unavailable';
const requireOK=(x,label)=>{if(!x)throw Error(label)};
async function retrieve(key) {
  const url='https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+key+'0800/NMME.prate.'+key+'.ENSMEAN.anom.nc';
  const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(22000),cache:'no-store'});
  if(r.status===404)throw Error('No publication');
  requireOK(r.ok && r.body && Number(r.headers.get('content-length')||0)<=4400000,'NOAA response');
  const reader=r.body.getReader(), chunks=[];
  let n=0;
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    n+=value.byteLength;
    if(n>4400000){await reader.cancel();throw Error('Grid size')}
    chunks.push(value);
  }
  const out=new Uint8Array(n);
  let i=0;
  for(const chunk of chunks){out.set(chunk,i);i+=chunk.byteLength}
  return out.buffer;
}
const write=(bucket,data,etag)=>bucket.put(INDEX,JSON.stringify(data),{
  onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}
});
export async function read(bucket,core,now){
  const item=await bucket.get(INDEX);
  if(!item)return {state:{records:structuredClone(core.seed.records),march:{},checked:0,notes:[]},etag:null};
  const state=await item.json(), {I,province,seed}=core;
  requireOK(state.records.length<=200 && seed.records.every(r=>state.records.some(s=>JSON.stringify(s)===JSON.stringify(r))),'Archive');
  const ids=new Set();
  for(const r of state.records){
    I.validate(r,province,pk(now).slice(0,10));
    requireOK(!ids.has(I.uid(r)),'Duplicate');ids.add(I.uid(r));
  }
  return {state,etag:item.etag};
}
export function due(state,now){
  if(state.lease>now)return false;
  if(!state.checked || pk(state.checked).slice(0,10)!==pk(now).slice(0,10))return true;
  // An early reader cannot prevent the scheduled morning check. Back off after a failed attempt.
  if(pk(state.checked).slice(11,13)<'07' && pk(now).slice(11,13)>='07')return true;
  return state.notes.length>0 && now-state.checked>=3*HOUR;
}
export async function refresh(bucket,core,snapshot,now,getGrid=retrieve){
  const {state,etag}=snapshot;
  if(!due(state,now))return snapshot;
  const lock=await write(bucket,{...state,lease:now+90000},etag);
  if(!lock)return read(bucket,core,now);
  const next=structuredClone(state);
  const {I,weights,grid,province,history,reviews}=core;
  const day=pk(now).slice(0,10), cycle=day.slice(0,7).replace('-','');
  const year=Math.max(2027,+day.slice(0,4)+(day.slice(5,7)==='12'?1:0));
  const records=next.records, notes=[];
  const has=(kind,m)=>records.some(r=>r.year===year&&r.kind===kind&&(!m||m===r.m));
  function add(r){
    I.validate(r,province,day);
    const old=records.find(s=>I.uid(s)===I.uid(r));
    if(old){requireOK(JSON.stringify(old)===JSON.stringify(r),'Record conflict');return}
    requireOK(records.length<200,'Archive capacity');
    if(r.kind!=='month')requireOK(!has(r.kind),'Named issue conflict');
    records.push(r);
  }
  async function persist(raw,entry){
    I.validate(entry,province,day);
    const file=rawPath(entry.sha256);
    // Only official validated grids enter storage. Conditional writes prevent replacement.
    await bucket.put(file,raw,{onlyIf:{etagDoesNotMatch:'*'},sha256:entry.sha256});
  }
  const open=year===2027||has('december');
  if(!open) {
    try {
      const text=reviews[year+'-december'];
      requireOK(day.startsWith(year-1+'-12-') && text,'Review');
      const q=JSON.parse(text);
      requireOK(q.reviewed===true&&q.year===year,'Review');
      const raw=await getGrid(I.cycle(1,year));
      const jan=await I.fromGrid(raw,1,weights,grid,false,year);
      const joint=new Uint8Array(raw.byteLength+bytes(text).length);
      joint.set(new Uint8Array(raw));joint.set(bytes(text),raw.byteLength);
      const fields=Object.fromEntries(Array.from({length:8},(_,j)=>[j+1,grid(raw,1,weights,j+1,year)]));
      const dec={year,kind:'december',method:'December calendar',issued:day,cutoff:jan.cutoff,
        cycle:jan.cycle,counts:q.counts,years:q.years,fields,sha256:await sha(joint)};
      I.validate(dec,province,day);await persist(raw,jan);
      requireOK(records.length<=198,'Capacity');add(dec);add(jan);
    }catch{notes.push('December calendar requires reviewed analogues and a verified December grid')}
  } else {
    // Do the date-critical operations first. A March grid collected after March cannot qualify.
    if(day===year+'-04-01'&&!has('april')){
      try{
        const prev=records.filter(r=>r.kind==='month'&&r.year===year&&r.m===4).at(-1);
        requireOK(prev&&next.march[year]===prev.sha256,'No eligible March archive');
        const march=await (await bucket.get(rawPath(prev.sha256))).arrayBuffer();
        const a=await I.fromGrid(march,4,weights,grid,true,year);
        requireOK(a.sha256===prev.sha256&&a.cutoff===prev.cutoff,'March integrity');
        add(a);
      }catch{notes.push('April revision unavailable without verified March archive')}
    }
    if(day===year+'-05-01'&&!has('may')){
      try{
        const text=reviews[year+'-may'],q=JSON.parse(text);
        requireOK(q.reviewed===true&&q.year===year&&q.method==='R5.3','Review');
        requireOK(!history.some(old=>I.six.every(id=>JSON.stringify(old[id])===JSON.stringify(q.packet.regions[id].X))),'Historical packet');
        add({year,method:q.method,lastTrainingYear:q.lastTrainingYear,inputs:q.inputs,cutoff:q.cutoff,packet:q.packet,
          sha256:await sha(bytes(text)),kind:'may',issued:day});
      }catch{notes.push('May final requires a new reviewed April R5.3 export')}
    }
    // At most two downloads per run, prioritising the open cycle. Catch up missing archives in order.
    const eligible=Array.from({length:12},(_,i)=>i+1).filter(m=>{
      const k=I.cycle(m,year);return k===cycle||k<cycle&&!has('month',m);
    }).sort((a,b)=>Number(I.cycle(b,year)===cycle)-Number(I.cycle(a,year)===cycle));
    for(const m of eligible.slice(0,2)){
      const k=I.cycle(m,year);
      try{
        const raw=await getGrid(k);
        const r=await I.fromGrid(raw,m,weights,grid,false,year);
        await persist(raw,r);add(r);
        if(m===4&&day<year+'-04-01')next.march[year]=r.sha256;
        next.verified={cycle:k,sha256:r.sha256,fields:r.values.length,at:now};
      }catch(e){notes.push(k+' NOAA '+reason(e))}
    }
    if(eligible.length>2)notes.push('Additional cycles pending');
  }
  records.sort((a,b)=>a.issued.localeCompare(b.issued));
  next.notes=notes;next.checked=now;delete next.lease;
  requireOK(await write(bucket,next,lock.etag),'Concurrent refresh');
  return read(bucket,core,now);
}
export function reply(snapshot,status=false,offline=false) {
  const {state,etag}=snapshot;
  const result=status?{
    source:offline?'fallback':etag?'archive':'bootstrap',issues:state.records.length,
    lastCheckPKT:state.checked?pk(state.checked).slice(0,19)+'+05:00':null,
    lastVerified:state.verified??null,checking:Boolean(state.lease),
    notices:offline?['Archive unavailable']:state.notes
  }:{schema:1,records:state.records};
  return new Response(JSON.stringify(result)+'\n',{status:status&&offline?503:200,
    headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
