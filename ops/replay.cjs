const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=path.join(__dirname,'../android/app/assets');
const I=require(A+'/issues.js'),f=require(A+'/frozen.js'),patch=require(A+'/sindh.json'),book=require(A+'/frozen.json');
const {areas}=I.geometry(require(A+'/annual.json'),require(A+'/zones.json'),patch);
const tally={'Common':[0,0,0,0],'GPCC scale':[0,0,0,0]};
let n=0;
for(const line of fs.readFileSync(__dirname+'/source/overall.csv','utf8').trim().split(/\r?\n/).slice(1)){
 const [,y,m,,,amount,version,call,,, ,observed,lo,hi]=line.split(',');
 const v=I.overall(book,y,patch.province,version==='Common');
 const j=['JJAS','Jun','Jul','Aug','Sep'].indexOf(m);
 assert(Math.abs(v.values[j]-Number(amount))<1e-6);
 assert.equal(v.lo[j],+lo);assert.equal(v.hi[j],+hi);
 assert.equal(+observed,patch.province.history[y].actual_mm[j]);
 const k=x=>f.category(x,+lo,+hi);
 assert.equal(['Below','Near','Above'][k(v.values[j])],call);
 const score=tally[version];
 if(k(v.values[j])===k(+observed))score[j?1:0]++;
 if(!j){const error=Math.abs(v.values[j]-observed);score[2]+=error/15;score[3]+=Number(error<=.2*observed)}
 n++;
}
assert.equal(n,150);
for(const [v,counts] of Object.entries(tally)){
 assert.deepEqual([counts[0],counts[1],+counts[2].toFixed(2),counts[3]],v==='Common'?[12,34,54.62,8]:[13,37,37.84,9]);
 console.log('PASS Overall Sindh vs GPCC',v,counts);
}
for(const id of I.ids){
 const fields=Object.fromEntries([6,7,8].map(m=>[m,areas.map(z=>z.periods[m].raw)]));
 for(const m of [6,7,8,15]){
  const r=I.early(areas,id,m,fields,12);
  assert(Math.abs(r.mm-areas[id].periods[m].mm)<1e-6&&r.k===areas[id].periods[m].k);
 }
}
console.log('PASS 32 December reproductions, including reconstructed Eastern and Central Sindh.');
I.validateMay(book[2026],2026,patch.province);
console.log('PASS frozen 2026 packet accepted without modifying inputs.');
