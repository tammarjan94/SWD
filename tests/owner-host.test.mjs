import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
import {BlobsServer} from '@netlify/blobs/server';
import {getStore} from '@netlify/blobs';
import {archive} from '../deploy/store.mjs';
import {serve} from '../deploy/forecast.mjs';
import {core} from '../.swd-build/private/model.mjs';
import {target} from '../.swd-build/private/relay.mjs';
import weather from '../netlify/functions/weather.mjs';
import {config as schedule} from '../netlify/functions/daily.mjs';

const file=n=>'.swd-build/site/'+n;
const text=f=>readFileSync(file(f),'utf8');
const json=f=>JSON.parse(text(f));
const seed=readFileSync('ops/hosted/web/worker/seed.json','utf8');
const req=(p='bulletin.json',method='GET')=>new Request('https://swd.example/'+p,{method});
const december=()=>Uint8Array.from(readFileSync('android/region/checks/NMME.prate.202612.ENSMEAN.anom.nc')).buffer;
const day=Date.parse('2026-12-29T07:00:00+05:00');
async function fixture(t){
  const directory=mkdtempSync(join(tmpdir(),'swd-blobs-'));
  const emulator=new BlobsServer({directory});
  const {port}=await emulator.start();
  t.after(async()=>{await emulator.stop();rmSync(directory,{recursive:true,force:true})});
  return ()=>archive(getStore({name:'test-only',siteID:'local',token:'test-only',apiURL:'http://127.0.0.1:'+port,consistency:'strong'}));
}
test('Original app shell, assets, Today, seven tabs, protected engines and legacy APK',()=>{
  const html=text('index.html');
  assert.match(html,/<title>SWD Weather/);
  for (const item of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(existsSync(file(item[1].replace(/^\//,''))),item[1]);
    if(item[1].endsWith('.js')) new Script(text(item[1]),{filename:item[1]});
  }
  assert.equal((html.match(/data-tab="/g)||[]).length,7);
  assert.match(text('web.js'),/\?\s*'storm':'now'/);
  assert.deepEqual(core.I.ids,[0,2,1,24,4,25,5,26]);
  for(const n of ['region.js','frozen.js','issues.js','engine.js','sindh.json','frozen.json'])
    assert.ok(readFileSync(file(n)).equals(readFileSync('web/public/'+n)),n);
  assert.equal(createHash('sha256').update(readFileSync(file('TMD-2.9.6.apk'))).digest('hex'),
    '27d9d67ba2d8a0f09b287ffdf75cce20f80b599f5b36467f7567a0a12dc74f8b');
});
test('Installation, release identity, QR, WhatsApp and protected server routes',()=>{
  const ver=json('swd-release.json').version;
  assert.match(ver,/^[0-9a-f]{24}$/);
  assert.ok(text('index.html').includes(ver));
  assert.ok(text('tmdsw.js').includes(ver));
  assert.ok(!text('tmdsw.js').includes('bulletin.json'));
  new Script(text('tmdsw.js'));
  assert.ok(text('web.js').includes(new URL(process.env.URL||process.env.SWD_ORIGIN||'http://localhost:8888').origin));
  assert.doesNotMatch(text('web.js'),/chatgpt\.site/);
  assert.ok(text('panels.js').includes('https://wa.me/'));
  assert.match(text('index.html'),/data-install-swd/);
  const manifest=json('manifest.webmanifest');
  assert.equal(manifest.start_url,'/');assert.equal(manifest.display,'standalone');
  assert.deepEqual(manifest.icons.map(x=>x.sizes),['192x192','512x512']);
  for(const icon of manifest.icons){
    const png=readFileSync(file(icon.src.slice(1)));
    assert.equal(png.readUInt32BE(16),parseInt(icon.sizes));
    assert.equal(png.readUInt32BE(20),parseInt(icon.sizes));
  }
  assert.ok(readFileSync(file('TMD-QR.png')).length>450);
  for(const n of ['.git','.env','private','worker','ops','bulletin.json','bulletin-status.json','net','netlify.toml','package-lock.json'])
    assert.equal(existsSync(file(n)),false,n);
  assert.equal(schedule.schedule,'0 2 * * *');
});
test('Blocked writes, private provider allowlist and unchanged NMME target',async()=>{
  assert.equal((await serve(req('bulletin.json','PUT'),{})).status,405);
  assert.equal((await serve(req('other'),{})).status,404);
  assert.equal((await weather(req('net/unknown'))).status,400);
  assert.equal((await weather(req('net/wx','POST'))).status,405);
  const url=new URL(req('net/nmme?issue=202612&model=NMME&variable=prate').url);
  assert.equal(target(url).dest,'https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/2026120800/NMME.prate.202612.ENSMEAN.anom.nc');
});
test('Preview uses an isolated seed with no access to live storage',async()=>{
  let touched=false;
  const r=await serve(req(),{},{live:false,open(){touched=true}});
  assert.equal(await r.text(),seed);assert.ok(!touched);
});
test('Real December file through the Netlify storage emulator, new session, provider failure and deduplication',async t=>{
  const open=await fixture(t);let calls=0;
  const opt={open,now:day,live:true,retrieve:k=>{assert.equal(k,'202612');calls++;return december()}};
  const status=()=>serve(req('bulletin-status.json'),{},opt).then(r=>r.json());
  const first=await status();
  assert.equal(first.source,'archive');assert.deepEqual(first.notices,[]);
  assert.equal(first.lastVerified.fields,27);
  assert.equal(first.lastVerified.sha256,core.seed.records[0].sha256);
  assert.equal(await (await serve(req(),{},opt)).text(),seed);
  assert.equal((await status()).issues,1);assert.equal(calls,1);
  const raw=await (await open().get('swd/v1/grids/'+first.lastVerified.sha256+'.nc')).arrayBuffer();
  assert.deepEqual(new Uint8Array(raw),new Uint8Array(december()));
  opt.now+=86400000;assert.equal((await status()).issues,1);
  opt.now+=86400000;opt.retrieve=()=>{throw Error('No publication')};
  assert.deepEqual((await status()).notices,['202612 NOAA pending']);
  assert.equal(await (await serve(req(),{},opt)).text(),seed);
});
test('Conditional writes block duplicate creation, stale updates and corrupted grids',async t=>{
  const store=(await fixture(t))();
  const once={onlyIf:{etagDoesNotMatch:'*'}};
  const head=await store.put('x','1',once);
  assert.equal(await store.put('x','5',once),null);
  const conditional={onlyIf:{etagMatches:head.etag}};
  assert.ok(await store.put('x','2',conditional));
  assert.equal(await store.put('x','3',conditional),null);
  assert.equal(await (await store.get('x')).json(),2);
  await assert.rejects(store.put('x',december(),{...once,sha256:'a'.repeat(64)}),/digest/);
});
