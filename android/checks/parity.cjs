const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const o=fs.readFileSync(process.argv[2],'utf8'), code=Array.from(o.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]).join('\n').replace(/setLabTab\("date"\);\s*$/,'');
const c={window:{addEventListener(){}},document:{addEventListener(){}},setInterval(){return 0},setTimeout:fn=>fn()};
vm.runInNewContext(code+'\nthis.e={liveClassic,replay50,samples50}',c);
const candidate=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../app/assets/engine.js'),'utf8')+'\n;liveClassic');
const plain=v=>JSON.parse(JSON.stringify(v));
let cases=0,blocks=0;
function check(packet){
 const a=c.e.liveClassic(plain(packet)),b=candidate(plain(packet));
 assert(a&&b&&b.q.scene56.blocks.length===8);assert.deepStrictEqual(plain(b),plain(a));cases++;blocks+=8;
}
for(const d of Object.keys(c.e.samples50)){
 assert(d<='2024-12-31');
 const p=c.e.replay50(d).s.packet; check(p);
}
assert.equal(cases,85);
for (const name of process.argv.slice(3)) check(JSON.parse(fs.readFileSync(name,'utf8')));
assert.equal(candidate({}),null);
console.log(cases,'live input comparisons passed.',blocks,'three-hour windows. No output differences.');
