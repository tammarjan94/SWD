import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const src=n=>readFileSync('.swd-build/site/'+n,'utf8');
const base=JSON.parse(src('manifest.webmanifest')).scope;
test('Opening online uses the latest build. A network failure restores the stored shell.',async()=>{
  const handlers={}, cache=new Map(), root='https://swd.example',state={version:'one',online:true};
  const key=x=>new URL(x.url||x,root).pathname;
  const env={URL,Response,self:{location:{origin:root},addEventListener:(k,f)=>handlers[k]=f,clients:{claim(){}},skipWaiting(){}},
    caches:{open:async()=>({put:async(k,r)=>cache.set(key(k),await r.text()),match:async k=>cache.has(key(k))?new Response(cache.get(key(k))):null}),
      keys:async()=>[],delete:async()=>{}},
    fetch:async()=>{if(!state.online) throw Error('Offline');return new Response(state.version)}};
  vm.runInNewContext(src('tmdsw.js'),env);
  const resolve=async name=>{let task;handlers[name]({waitUntil:r=>{task=r}});return task};
  await resolve('install');await resolve('activate');
  const request=async url=>{
    let response;
    handlers.fetch({request:new Request(root+url),respondWith:r=>{response=r}});
    return response?(await response).text():undefined;
  };
  assert.equal(await request(base),'one');
  state.version='two';assert.equal(await request(base),'two');
  state.online=false;assert.equal(await request(base),'two');
  assert.ok(cache.has(base+'verification.json'));
  for(const route of ['/bulletin.json','/bulletin-status.json','/net/wx?latitude=25','/TMD-2.9.6.apk','/swd-release.json']) {
    assert.equal(await request(base+route.slice(1)),undefined,route);
  }
});
test('An installed app refreshes after a published change, without disrupting a form or repeating a reload',async()=>{
  let now=0,version='a'.repeat(24),next=version,form=false,reloads=0;
  const handlers={},prefs=new Map();
  const document={hidden:false,documentElement:{classList:{toggle(){}}},querySelector:()=>({content:version}),
    getElementById:()=>({hidden:true}),activeElement:{matches:()=>form},addEventListener:(k,f)=>handlers[k]=f};
  const window={addEventListener:(k,f)=>handlers[k]=f,matchMedia:()=>({matches:true})};
  vm.runInNewContext(src('install.js'),{document,window,Date:{now:()=>now},navigator:{onLine:true},
    location:{reload(){reloads++}},sessionStorage:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)},
    fetch:async()=>({ok:true,json:async()=>({version:next})}),AbortSignal});
  const resume=async()=>{now+=20000;document.hidden=true;await handlers.visibilitychange();now+=15000;document.hidden=false;await handlers.visibilitychange()};
  await resume();assert.equal(reloads,0);
  next='b'.repeat(24);form=true;await resume();assert.equal(reloads,0);
  form=false;await resume();assert.equal(reloads,1);
  await resume();assert.equal(reloads,1);
});
