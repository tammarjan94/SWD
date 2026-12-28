import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
import {archive,collect} from '../deploy/collect.mjs';
import {core} from '../.swd-build/private/model.mjs';
import {target} from '../.swd-build/private/relay.mjs';
import {writeFileSync,readdirSync} from 'node:fs';
const app=new URL(process.env.SWD_URL||'https://tammarjan94.github.io/SWD/');
const base=app.pathname;
const file=n=>'.swd-build/site/'+n;
const text=f=>readFileSync(file(f),'utf8');
const json=f=>JSON.parse(text(f));
const seed=readFileSync('ops/hosted/web/worker/seed.json','utf8');
const req=(p='bulletin.json',method='GET')=>new Request('https://swd.example/'+p,{method});
const december=()=>Uint8Array.from(readFileSync('android/region/checks/NMME.prate.202612.ENSMEAN.anom.nc')).buffer;
const day=Date.parse('2026-12-29T07:00:00+05:00');
test('Original app shell, assets, Today, seven tabs, protected engines and legacy APK',()=>{
  const html=text('index.html');
  assert.match(html,/<title>SWD Weather/);
  for (const item of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(existsSync(file(new URL(item[1],app).pathname.slice(base.length))),item[1]);
    assert.ok(new URL(item[1],app).pathname.startsWith(base));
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
test('Pages uses the project path for links, shortcuts, notifications, the QR code and installs',()=>{
  const ver=json('swd-release.json').version;
  assert.match(ver,/^[0-9a-f]{24}$/);
  assert.ok(text('index.html').includes(ver)&&text('tmdsw.js').includes(ver));
  assert.ok(text('web.js').includes(app.href));
  assert.ok(text('panels.js').includes('https://wa.me/'));
  assert.ok(text('web.js').includes(base+'tmdsw.js'));
  assert.ok(text('install.js').includes(base+'swd-release.json'));
  assert.ok(text('records.js').includes(base+'annual.html'));
  assert.ok(text('panels.js').includes(base+'SWD-3.0.0.apk'));
  assert.ok(text('install.js').includes(base+'SWD-3.0.0.apk'));
  assert.ok(readFileSync(file('SWD-3.0.0.apk')).equals(readFileSync('phone/release/SWD-3.0.0.apk')));
  assert.ok(text('panels.js').includes(base+'TMD-2.9.6.apk'));
  assert.ok(text('web.js').includes(base+'TMD-QR.png'));
  assert.match(text('index.html'),/data-install-swd/);
  const manifest=json('manifest.webmanifest');
  assert.equal(manifest.start_url,base);
  assert.equal(manifest.scope,base);
  assert.equal(manifest.display,'standalone');
  assert.deepEqual(manifest.icons.map(x=>x.sizes),['192x192','512x512']);
  for(const icon of manifest.icons){
    assert.ok(icon.src.startsWith(base));
    const png=readFileSync(file(icon.src.slice(base.length)));
    assert.equal(png.readUInt32BE(16),parseInt(icon.sizes));
    assert.equal(png.readUInt32BE(20),parseInt(icon.sizes));
  }
  for(const s of manifest.shortcuts)assert.ok(s.url.startsWith(base+'#'));
  for(const n of readdirSync(file('')).filter(s=>s.endsWith('.js'))){
    new Script(text(n),{filename:n});
    assert.doesNotMatch(text(n),/chatgpt\.site|netlify\./i,n);
  }
  assert.ok(readFileSync(file('TMD-QR.png')).length>450);
  for(const n of ['.git','.env','private','worker','ops','net','netlify.toml','package-lock.json','swd'])
    assert.equal(existsSync(file(n)),false,n);
  assert.equal(text('bulletin.json'),seed);
});
test('Browser adapter uses direct weather, local NOAA data and scoped bulletins and rejects unknown routes',async()=>{
  const requested=[];
  const window={fetch:async u=>{requested.push(u);return new Response('ok')},addEventListener:()=>{}};
  const script=new Script(text('web.js'));
  script.runInNewContext({window,location:app,navigator:{},URL,URLSearchParams,Response,document:{getElementById:()=>({addEventListener:()=>{}})}});
  for (const route of ['/bulletin.json','/net/wx?latitude=25&longitude=69','/net/nmme?issue=202612&model=NMME&variable=prate','/net/tile?path=/v2/radar/123&z=5&lat=25&lon=69','/net/nino']) {
    assert.ok((await window.fetch(route)).ok);
  }
  assert.deepEqual(requested,[base+'bulletin.json','https://api.open-meteo.com/v1/forecast?latitude=25&longitude=69',base+'data/NMME.prate.202612.nc','https://tilecache.rainviewer.com/v2/radar/123/256/5/25.000000/69.000000/2/0_0.png',base+'data/nino.txt']);
  assert.equal((await window.fetch('/net/unknown')).status,400);
  assert.equal((await window.fetch('/net/nmme?issue=../x&model=NMME&variable=prate')).status,400);
  assert.equal((await window.fetch('/net/wx?latitude=900&longitude=69')).status,400);
  assert.equal(target(new URL(req('net/nmme?issue=202612&model=NMME&variable=prate').url)).dest,'https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/2026120800/NMME.prate.202612.ENSMEAN.anom.nc');
});
function paths(t){
  const tmp=mkdtempSync(join(tmpdir(),'swd-github-'));
  t.after(()=>rmSync(tmp,{recursive:true,force:true}));
  return [join(tmp,'state'),join(tmp,'site')];
}
test('Git archive survives fresh processes, unavailable providers and duplicate cycles, with 27 exact values',async t=>{
  const [root,site]=paths(t);
  const first=await collect(root,site,day,()=>december());
  assert.equal(first.lastVerified.fields,27);
  assert.equal(first.lastVerified.sha256,core.seed.records[0].sha256);
  const next=await collect(root,site,day+86400000,()=>{throw Error('No publication')});
  assert.deepEqual(next.notices,['202612 NOAA pending']);
  assert.equal(next.issues,1);
  assert.equal(readFileSync(join(site,'bulletin.json'),'utf8'),seed);
  assert.equal(readdirSync(join(root,'issues')).length,1);
  assert.equal(readdirSync(join(root,'swd/v1/grids')).length,1);
  assert.ok(readFileSync(join(site,'data/NMME.prate.202612.nc')).equals(Buffer.from(december())));
  const index=join(root,'swd/v1/catalog.json');
  const record=JSON.parse(readFileSync(index));
  record.records=[];
  writeFileSync(index,JSON.stringify(record));
  await assert.rejects(collect(root,site,day+2*86400000,()=>december()),/Archive/);
  assert.equal(readFileSync(join(site,'bulletin.json'),'utf8'),seed);
});
test('Bad checksums, malformed archive paths, stale transactions and damaged monthly grids fail closed',async t=>{
  const [root,site]=paths(t);
  const b=archive(root),catalog='swd/v1/catalog.json',onlyIf={etagDoesNotMatch:'*'};
  assert.ok(await b.put(catalog,'{}',{onlyIf}));
  assert.equal(await b.put(catalog,'{}',{onlyIf}),null);
  assert.equal(await b.put(catalog,'{}',{onlyIf:{etagMatches:'wrong'}}),null);
  await assert.rejects(b.get('../x'),/Invalid/);
  const digest=core.seed.records[0].sha256;
  const key='swd/v1/grids/'+digest+'.nc';
  await assert.rejects(b.put(key,Buffer.from('bad'),{onlyIf,sha256:digest}),/digest/);
  const [root2,site2]=paths(t);
  await collect(root2,site2,day,()=>december());
  writeFileSync(join(root2,key),'invalid');
  await assert.rejects(collect(root2,site2,day+86400000,()=>december()),/digest/);
});
