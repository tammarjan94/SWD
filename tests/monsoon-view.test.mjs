import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const V=vm.runInNewContext(fs.readFileSync(new URL('../web/public/monsoon-view.js',import.meta.url),'utf8')+';SWDMonsoonView');
const feed=JSON.parse(fs.readFileSync(new URL('../web/public/august-status.json',import.meta.url),'utf8'));
const normal={target:100,lo:80,hi:120};
const row=mm=>({mm,cls:V.classification(mm,35,60),target:50});
test('four whole amounts required; sum not frozen total; reject null or nonfinite',()=>{
 const r=[row(30),row(90),row(70),row(10)],z=V.combine(normal,r,'final');
 assert.equal(z.mm,200);assert.equal(z.cls,'Above normal');
 for(const bad of [null,undefined,NaN,Infinity,-1,'70']){
  const invalid=V.combine(normal,[r[0],r[1],{mm:bad},r[3]],'final');
  assert.equal(invalid.mm,null);assert.equal(invalid.cls,'Not available');
  assert.match(invalid.message,/August/);
 }
 assert.equal(V.combine(normal,[row(0),row(0),row(0),row(0)],'final').mm,0);
});
test('above normal only percentage; near and below use mm; distinguish signed departure',()=>{
 assert.deepEqual(JSON.parse(JSON.stringify(V.format({mm:135,target:100,cls:'Above normal'}))),{category:'Above normal',value:'35.0% above normal',unit:'',normal:'—',departure:'35.0% above normal',hidden:true});
 assert.equal(V.format({mm:110,target:100,cls:'Near normal'}).value,'110.0 mm');
 assert.equal(V.format({mm:40,target:100,cls:'Below normal'}).value,'40.0 mm');
 assert.equal(V.format({mm:80,target:100,cls:'Above normal'}).value,'20.0% below normal');
 assert.equal(V.format({mm:null,target:100,cls:'Above normal'}).value,'—');
});
test('Recovery13 cannot authorize a forecast, even if arbitrary numeric data is injected',()=>{
 const clock=Date.parse('2027-05-02T00:00:00Z');
 assert.ok(V.readReview(feed,clock));
 assert.equal(V.readReview({...feed,qualified:true},clock),null);
 const r={year:2027,mode:'EVIDENCE_ONLY',status:'WITHHELD',mm:null,A3:null,public:false,backup_activated:false,cutoff:'2027-04-30T19:00:00+00:00',issue_pk:'2027-05-01T00:00:00+05:00',recorded:'2027-04-30T19:07:00+00:00',reasons:['NO_PRE_CUTOFF_BATCH'],missing:['CFSv2'],record_sha256:'a'.repeat(64),code_sha256:'b'.repeat(64),input_manifest_sha256:'c'.repeat(64)};
 const data={...feed,records:[r]};
 assert.ok(V.readReview(data,clock));
 assert.equal(V.august(normal,data,2027,true).status,'WITHHELD');
 assert.equal(V.august(normal,data,2027,true).mm,null);
 for(const t of [{...r,mode:'SIMULATION'},{...r,mm:50},{...r,A3:true},{...r,public:true},{...r,backup_activated:true}]){
  assert.equal(V.readReview({...feed,records:[t]},clock),null);
 }
 assert.equal(V.readReview(data,Date.parse('2027-04-30T19:00:00Z')),null);
 assert.equal(V.august(normal,null,2027,true).mm,null);
});
test('similar years are prior issue features only; no false positive factors',()=>{
 const book=JSON.parse(fs.readFileSync(new URL('../web/public/frozen.json',import.meta.url),'utf8'));
 const actual=V.nearest(book,book['2026'],2026,1,[1],{});
 assert.equal(actual.length,5);assert.ok(actual.every(y=>y<2026));
 const f={mm:125,target:100,cls:'Above normal',years:[2027,2024],counts:[6,1,3],models:[['x',-10]]};
 const e=V.evidence(f,2027);
 assert.deepEqual(Array.from(e.years),[2024]);assert.ok(e.cautions.some(x=>x.includes('signal drier')));
 assert.ok(e.factors.some(x=>x.includes('No separately verified')));
});
