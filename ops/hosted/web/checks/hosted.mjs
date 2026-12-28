// Rehearse in memory only. Supply the archived December grid, never a production store.
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {read,refresh,reply,due} from '../worker/bulletin.mjs';
import {source} from '../scripts/swd-core.mjs';
const {core}=await import('data:text/javascript;base64,'+Buffer.from(source()).toString('base64'));
const grid=readFileSync(process.argv[2]||new URL('../../android/region/checks/NMME.prate.202612.ENSMEAN.anom.nc',import.meta.url));
const real=grid.buffer.slice(grid.byteOffset,grid.byteOffset+grid.byteLength);
const simulated=(key,day)=>Uint8Array.from(synthetic(key,day)).buffer;
const date=t=>Date.parse(t+'T07:00:00+05:00');
function synthetic(key, day = 7, hour = 9) {
  const data = Buffer.from(grid);
  const date = new Date(Date.UTC(+key.slice(0,4), +key.slice(4)-1, day, hour));
  const stamp = date.toUTCString().split(' ');
  const creation = [stamp[0].slice(0,3),stamp[2],String(day).padStart(2),stamp[4],stamp[3]].join(' ');
  assert.equal(creation.length, 24);
  data.write(creation, data.indexOf('Mon Dec  7 19:18:06 2026'), 'ascii');
  data.write(key, data.indexOf('NMME prate 202612') + 'NMME prate '.length, 'ascii');
  const start = data.length - 4*360*181*12;
  const ref = 12*(date.getUTCFullYear()-1960)+date.getUTCMonth();
  for (let n=0; n<12; n++) data.writeFloatBE(ref+n, start-4*(13-n));
  data.writeFloatBE(ref, start-4);
  return data;
}

function store(){
 const items=new Map(); let version=0;
 return {items,
 async get(k){const entry=items.get(k);return entry?{etag:entry.etag,json:async()=>JSON.parse(entry.data),arrayBuffer:async()=>entry.data}:null},
 async put(k,data,{onlyIf:c,sha256}){
   const old=items.get(k);
   if((c.etagDoesNotMatch==='*'&&old)||c.etagMatches&&old?.etag!==c.etagMatches)return null;
   if(sha256)assert.equal(Buffer.from(await crypto.subtle.digest('SHA-256',data)).toString('hex'),sha256);
   const etag='v'+(++version);items.set(k,{etag,data});return {etag};
 }};
}
const run=async (b,d,get=(k)=>simulated(k),c=core)=>refresh(b,c,await read(b,c,date(d)),date(d),get);
test('Real December grid, persistent receipt, 27 exact values, no duplicate or rewrite',async()=>{
 const b=store();let calls=0;
 const fetch=()=>{calls++;return real};
 const a=await run(b,'2026-12-29',fetch);
 await run(b,'2026-12-29',fetch);assert.equal(calls,1);
 assert.equal(a.state.verified.fields,27);
 assert.equal(a.state.verified.sha256,core.seed.records[0].sha256);
 const n=await run(b,'2026-12-30',fetch);
 assert.equal(b.items.size,2);
 assert.deepEqual(n.state.records,core.seed.records);
 assert.equal(await reply(n).text(),readFileSync(new URL('../worker/seed.json',import.meta.url),'utf8'));
 assert.equal((await reply(n,true).json()).source,'archive');
 const snapshot=await read(b,core,date('2026-12-31'));
 await Promise.all([refresh(b,core,snapshot,date('2026-12-31'),fetch),refresh(b,core,snapshot,date('2026-12-31'),fetch)]);
 assert.equal(calls,3);
});
test('Outages and wrong, future or corrupt grids keep the existing feed. Retry is bounded.',async()=>{
 for(const raw of [undefined,real,simulated('202701',28),real.slice(0,400)]){
  const b=store();const x=await run(b,'2027-01-11',()=>raw);
  assert.deepEqual(x.state.records,core.seed.records);assert.equal(x.state.notes.length,1);
  assert.equal(due(x.state,date('2027-01-11')+600000),false);
  assert.equal(due(x.state,date('2027-01-11')+10800000),true);
 }
});
async function throughMarch(b){
 for(const m of ['01','02','03'])await run(b,'2027-'+m+'-20');
 return run(b,'2027-03-22',k=>simulated(k,9));
}
test('April uses the last prior March bytes, keeps corrections, and ignores a missing April file',async()=>{
 const b=store(),m=await throughMarch(b);
 assert.equal(m.state.records.length,5);
 const a=await run(b,'2027-04-01',()=>{throw Error('No publication')});
 const r=a.state.records.at(-1);
 assert.equal(r.kind,'april');assert.equal(r.cutoff,'2027-03-09');
 assert.equal(r.sha256,m.state.march[2027]);assert.deepEqual(Object.keys(r.fields),['6','7','8','9']);
 assert.equal(a.state.records.filter(x=>x.m===4).length,2);
});
test('An absent, changed or late March file cannot supply an April revision',async()=>{
 for(const bad of ['absent','corrupt','late']){
  const b=store();
  if(bad!=='late'){
    const m=await throughMarch(b),k='swd/v1/grids/'+m.state.march[2027]+'.nc';
    if(bad==='absent')b.items.delete(k);else b.items.get(k).data=simulated('202703',10);
  }
  for(const d of ['2027-04-01','2027-04-08']){
    const s=await run(b,d);assert.ok(!s.state.records.some(r=>r.kind==='april'));
  }
 }
});
test('May requires a fresh, reviewed packet on the day. Nothing synthetic leaves this test.',async()=>{
 const packet=JSON.parse(readFileSync(new URL('../public/frozen.json',import.meta.url)))['2026'];
 const q={year:2027,method:'R5.3',lastTrainingYear:2026,cutoff:'2027-04-30',reviewed:true,packet,
 inputs:{ocean:'2027-04-20',rain:'2027-04-22',land:'2027-04-24',parent:'2027-04-21'}};
 const fresh=structuredClone(q);fresh.packet.regions[1].X[0][0]+=.02;
 for(const record of [null,q,{...fresh,reviewed:false},{...fresh,inputs:{...q.inputs,rain:'2027-05-01'}},fresh]){
  for(const d of ['2027-05-01','2027-05-02']){
   const c={...core,reviews:{'2027-may':JSON.stringify(record)}};
   const x=await run(store(),d,undefined,c);
   assert.equal(x.state.records.some(r=>r.kind==='may'),record===fresh&&d==='2027-05-01');
  }
 }
});
test('New December calendar and January grid require reviewed prior analogues',async()=>{
 const data=f=>JSON.parse(readFileSync(new URL('../public/'+f+'.json',import.meta.url)));
 const {areas}=core.I.geometry(data('annual'),data('zones'),data('sindh'));
 const q={year:2028,reviewed:true,years:areas[0].periods[0].years,counts:Object.fromEntries(core.I.ids.map(i=>[i,areas[i].periods.map(r=>r.counts)]))};
 const c={...core,reviews:{'2028-december':JSON.stringify(q)}};
 const b=store();
 assert.deepEqual((await run(b,'2027-12-09')).state.records,core.seed.records);
 const v=await run(b,'2027-12-10',undefined,c);
 assert.equal(v.state.records.length,3);
 assert.equal(v.state.records[1].kind,'month');assert.equal(v.state.records[2].kind,'december');
 assert.equal(core.I.annual(areas,v.state.records[2])[26].periods.length,17);
});
