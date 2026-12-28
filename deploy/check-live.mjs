// Verify the URL returned by the owner's hosting account. No credentials, writes or publishing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {createHash} from 'node:crypto';
const url=new URL(process.argv[2]||process.env.SWD_URL||'https://tammarjan94.github.io/SWD/');
assert.ok(url.protocol==='https:'&&url.pathname.endsWith('/')&&!url.username&&!url.password&&!url.search&&!url.hash);
async function get(path){
  const r=await fetch(new URL(path.slice(1)+'?check='+Date.now(),url),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(60000)});
  assert.equal(r.status,200,path);
  return r;
}
const result=await (await get('/bulletin-status.json')).json();
assert.equal(result.source,'archive');
assert.equal(result.checking,false,'Wait for the current refresh to finish');
const day=new Date(Date.now()+5*3600000).toISOString().slice(0,10);
assert.ok(Date.now()-Date.parse(result.lastCheckPKT)<86400000);
const data=await (await get('/bulletin.json')).json();
assert.equal(data.schema,1);assert.equal(data.records.length,result.issues);
const ids=new Set();
for(const r of data.records){
  const id=[r.year,r.kind,r.m||0,r.issued,r.sha256].join('.');
  assert.ok(!ids.has(id)&&r.cutoff<=r.issued&&r.issued<=day);
  if(r.kind==='month')assert.ok(r.values.length===27&&r.values.every(Number.isFinite));
  ids.add(id);
}
const initial=JSON.parse(readFileSync(new URL('../ops/hosted/web/worker/seed.json',import.meta.url)));
for(const old of initial.records)assert.deepEqual(data.records.find(r=>r.sha256===old.sha256&&r.kind===old.kind),old);
if(process.argv[3]){
  const prior=JSON.parse(readFileSync(process.argv[3]));
  for(const old of prior.records)assert.ok(data.records.some(r=>JSON.stringify(r)===JSON.stringify(old)),'A previous issue is missing');
}
if(result.lastVerified)assert.ok(result.lastVerified.fields===27&&data.records.some(r=>r.kind==='month'&&r.sha256===result.lastVerified.sha256));
console.log('Read back',result.issues,'issues. Notices',result.notices);
const [html,client,sw,manifest,release,apk,qr]=await Promise.all([
  get('/').then(r=>r.text()),get('/web.js').then(r=>r.text()),get('/tmdsw.js').then(r=>r.text()),
  get('/manifest.webmanifest').then(r=>r.json()),get('/swd-release.json').then(r=>r.json()),
  get('/TMD-2.9.6.apk').then(r=>r.arrayBuffer()),get('/TMD-QR.png').then(r=>r.arrayBuffer())
]);
assert.ok(html.includes('Install SWD Weather')&&html.includes(release.version)&&sw.includes(release.version));
assert.ok(client.includes(url.href)&&!client.includes('chatgpt.site'));
assert.deepEqual(manifest.icons.map(i=>i.sizes),['192x192','512x512']);
assert.equal(createHash('sha256').update(new Uint8Array(apk)).digest('hex'),'27d9d67ba2d8a0f09b287ffdf75cce20f80b599f5b36467f7567a0a12dc74f8b');
assert.equal(new DataView(qr).getUint32(0),0x89504e47);
assert.equal(manifest.scope,url.pathname);
assert.equal(manifest.start_url,url.pathname);
const expected=process.env.SWD_COMMIT||process.env.GITHUB_SHA;
if(expected)assert.equal(release.commit,expected);

const signed=await (await get('/SWD-3.0.0.apk')).arrayBuffer();
assert.equal(createHash('sha256').update(new Uint8Array(signed)).digest('hex'),'4484845f431d80ffbd0361e47c18e93aab19d15f18dae667776ab78b8aa8fc28');
console.log('SWD-APK verified Android 3.0.0 installer');
const mobile=await (await get('/swd-android.json')).json();
assert.equal(mobile.schema,1);
assert.equal(mobile.version,release.version);
assert.match(mobile.sha256,/^[a-f0-9]{64}$/);
const content=await (await get('/swd-'+mobile.sha256+'.zip')).arrayBuffer();
assert.equal(content.byteLength,mobile.bytes);
assert.equal(createHash('sha256').update(new Uint8Array(content)).digest('hex'),mobile.sha256);
console.log('SWD-MOBILE',mobile.version,mobile.bytes,'bytes checked on GitHub Pages');
console.log('SWD-LIVE',release.version,'website, PWA, sharing, archived issues and signed APK verified.');
