// Only static, non-personal products go into the Pages artifact. No follower locations are stored.
import {writeFileSync as save} from 'node:fs';
import {GET,target} from '../.swd-build/private/relay.mjs';
import assert from 'node:assert/strict';
const out='.swd-build/site/data/';
const now=Date.now(),cycle=new Date(now+5*3600000).toISOString().slice(0,7).replace('-','');
const written=[],failed=[];
async function fetchProduct(route,query={}) {
  const url=new URL('https://swd.invalid/net/'+route);
  url.search=new URLSearchParams(query);
  assert.ok(target(url));
  const r=await GET(new Request(url));
  if(!r.ok)throw Error('Unavailable');
  return r;
}
async function index(key){
  const text=await (await fetchProduct(key)).text();
  const rows=text.split(/\r?\n/).filter(s=>/^\s*(?:19|20)\d\d[\s\d.+Ee-]+$/.test(s));
  assert.ok(rows.length>30);
  save(out+key+'.txt',rows.join('\n')+'\n');
}
async function cyclone(){
  const list=await (await fetchProduct('india')).json();
  const record={checked:now,file:null};
  if(Object.keys(list).length){
    const file=String(list.fpoint||'').replace(/^(?:https:\/\/dss\.imd\.gov\.in)?\/?dwr_img\/GIS\//i,'').replace(/^\.\//,'');
    const points=await (await fetchProduct('india',{file})).json();
    assert.ok(Array.isArray(points.features));
    record.file=file;record.points=points;
  }
  save(out+'cyclone.json',JSON.stringify(record)+'\n');
}
async function grid(model,variable){
  const data=Buffer.from(await (await fetchProduct('nmme',{model,variable,issue:cycle})).arrayBuffer());
  const leads=model==='NMME'?12:9;
  const header=data.length-4*360*181*leads;
  assert.ok(header>2300&&header<16000&&data.readUInt32BE(0)===0x43444601);
  assert.ok(data.subarray(0,header).includes([model,variable,cycle].join(' ')));
  save(out+[model,variable,cycle,'nc'].join('.'),data);
}
async function attempt(label,task){
  try{await task();written.push(label)}catch{failed.push(label)}
}
await Promise.all([
  ...['nino','dmi','ao','nao','rmm'].map(key=>attempt(key,()=>index(key))),
  attempt('IMD',cyclone),
  ...[['CFSv2','prate'],['CFSv2','tmp2m'],['NMME','tmp2m']].map(([m,v])=>attempt(m+'-'+v,()=>grid(m,v)))
]);
console.log('SWD-SNAPSHOTS',cycle,'saved',written.sort().join(', '),'unavailable',failed.sort().join(', ')||'none');
if(failed.length)console.log('::warning::Some optional models or agency feeds are unavailable. Last known forecasts are retained.');
