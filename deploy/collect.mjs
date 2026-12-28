// GitHub Actions serializes runs. Nothing writes to the archive from a web request.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync as load,writeFileSync as save,renameSync,mkdirSync,readdirSync,lstatSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {read,refresh,reply} from '../ops/hosted/web/worker/bulletin.mjs';
import {core} from '../.swd-build/private/model.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const gridPath=digest=>'swd/v1/grids/'+digest+'.nc';
const bundled='android/region/checks/NMME.prate.202612.ENSMEAN.anom.nc';
const catalog='swd/v1/catalog.json';
const writeOnce={etagDoesNotMatch:'*'};
function ensure(file,data) {
  if(existsSync(file)){
    assert.ok(load(file).equals(Buffer.from(data)),'Stored data changed '+file);
    return;
  }
  mkdirSync(dirname(file),{recursive:true});
  save(file,data,{flag:'wx'});
}
export function archive(root) {
  function path(key){
    assert.ok(key===catalog||/^swd\/v1\/grids\/[0-9a-f]{64}\.nc$/.test(key),'Invalid archive key');
    return join(root,key);
  }
  return {
    async get(key) {
      const file=path(key);
      if(!existsSync(file))return null;
      const bytes=load(file),etag=hash(bytes);
      if(key!==catalog)assert.equal(gridPath(etag),key,'Stored grid digest mismatch');
      return {etag,json:async()=>JSON.parse(bytes),arrayBuffer:async()=>Uint8Array.from(bytes).buffer};
    },
    async put(key,value,{onlyIf,sha256}){
      const file=path(key),bytes=Buffer.from(value),etag=hash(bytes);
      if(key!==catalog){
        assert.equal(sha256,etag,'New grid digest mismatch');
        assert.equal(key,gridPath(etag));
        assert.equal(onlyIf.etagDoesNotMatch,'*');
      }
      const old=await this.get(key);
      if(old?onlyIf.etagMatches!==old.etag:onlyIf.etagDoesNotMatch!=='*')return null;
      if(key!==catalog)ensure(file,bytes);
      else{
        mkdirSync(dirname(file),{recursive:true});
        save(file+'.tmp',bytes);
        renameSync(file+'.tmp',file);
      }
      return {etag};
    }
  };
}

export async function collect(root,site,now=Date.now(),retrieve) {
  mkdirSync(root,{recursive:true});
  for(const p of readdirSync(root,{recursive:true}))assert.ok(!lstatSync(join(root,p)).isSymbolicLink(),'Unexpected archive link');
  const bucket=archive(root);
  const seed=core.seed.records[0];
  assert.deepEqual(await core.I.fromGrid(Uint8Array.from(load(bundled)).buffer,1,core.weights,core.grid,false,2027),seed);
  await bucket.put(gridPath(seed.sha256),load(bundled),{onlyIf:writeOnce,sha256:seed.sha256});
  const before=await read(bucket,core,now);
  const after=await refresh(bucket,core,before,now,retrieve);
  const feed=await reply(after).json(),status=await reply(after,true).json();
  assert.equal(status.source,'archive');
  assert.equal(status.checking,false);
  assert.ok(feed.records.length>=before.state.records.length);
  const seen=new Map(feed.records.map(r=>[core.I.uid(r),r]));
  for(const r of before.state.records)assert.deepEqual(seen.get(core.I.uid(r)),r);
  const dir=join(root,'issues');
  mkdirSync(dir,{recursive:true});
  for(const name of readdirSync(dir)){
    assert.ok(name.endsWith('.json')&&seen.has(name.slice(0,-5)),'A previous record is missing from the catalog');
  }
  mkdirSync(join(site,'data'),{recursive:true});
  const latest=new Map();
  for(const [id,r] of seen) {
    assert.match(id,/^[0-9a-z.-]+$/);
    ensure(join(dir,id+'.json'),JSON.stringify(r)+'\n');
    if(r.kind==='month')latest.set(r.cycle,r);
  }
  for(const [cycle,r] of latest){
    const grid=await bucket.get(gridPath(r.sha256));
    assert.ok(grid,'Missing grid '+cycle);
    const raw=await grid.arrayBuffer();
    assert.deepEqual(await core.I.fromGrid(raw,r.m,core.weights,core.grid,false,r.year),r,'Grid replay '+cycle);
    save(join(site,'data','NMME.prate.'+cycle+'.nc'),new Uint8Array(raw));
  }
  if(status.lastVerified){
    assert.equal(status.lastVerified.fields,27);
    assert.ok(feed.records.some(r=>r.kind==='month'&&r.sha256===status.lastVerified.sha256));
  }
  save(join(site,'bulletin.json'),JSON.stringify(feed)+'\n');
  save(join(site,'bulletin-status.json'),JSON.stringify(status)+'\n');
  return status;
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const status=await collect('.swd-archive','.swd-build/site');
  console.log('SWD-ARCHIVE',JSON.stringify(status));
  for(const note of status.notices)console.log('::warning::'+note);
}
