'use strict';
const fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto'),path=require('path');
const A=path.resolve(process.argv[2]||path.join(__dirname,'../../app/assets'));
const R=require(A+'/region.js'),x=require(A+'/zones.json');
const areas=require(A+'/annual.json').concat(x.extra),file=__dirname+'/NMME.prate.202612.ENSMEAN.anom.nc';
const raw=fs.readFileSync(file);
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'70fe9e3e018f4e9e4797f79f18e45a1c630f52d4e6d49e814fce4f1e489abd04');
const grid=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length);
const v=R.grid(grid,1,areas);
const sum=a=>a.reduce((x,y)=>x+y,0);
let n=0;
for(let i=0;i<26;i++){
 const z=areas[i];
 assert.equal(i,z.id);assert.equal(z.periods.length,17);
 assert.equal(x.temperature[i].length,8);
 assert(x.temperature[i].every(Number.isFinite));
 assert(Math.abs(sum(z.weights.map(pair=>pair[1]))-1)<1e-6);
 assert(Math.abs(v[i]-z.periods[1].raw)<1e-5,[v[i],z.periods[1].raw]);
 const original=JSON.stringify(z);
 const updated=R.revise(areas,i,1,v);
 assert(updated.revised&&Number.isFinite(updated.mm)&&updated.mm>=0);
 assert.equal(JSON.stringify(z),original);
 assert.equal(sum(R.percent(updated.p)),100);
 for(let m=0;m<17;m++){
  const f=z.periods[m],allowed=m===0?8:m===13?2:m===14||m===15?3:m===16||m>8?0:1;
  assert.equal(f.known.length,allowed);
  assert.equal(f.raw==null,!allowed);
  assert.equal(f.models.length,allowed?5:0);
  assert(f.years.every(y=>y<=2025));
  assert(f.lo<=f.hi&&f.mm>=0&&f.normal>=0);
  assert(Math.abs(f.mm-sum(f.p.map((p,k)=>p*f.amount[k])))<1e-8);
  assert.equal(sum(R.percent(f.p)),100);
  assert(Math.max(...f.p)-f.p[f.k]<1e-9);
  n++;
 }
}
assert.equal(n,442);
assert.deepEqual(new Set(areas[24].districts.concat(areas[25].districts)),new Set(areas[3].districts));
assert(areas[24].districts.every(d=>!areas[25].districts.includes(d)));
assert.throws(()=>R.grid(grid.slice(0,50),1,areas));
assert.throws(()=>R.grid(grid,2,areas));
const zero=grid.slice(0);new Uint8Array(zero).fill(0,zero.byteLength-12*360*181*4);
assert.throws(()=>R.grid(zero,1,areas));
const wrong=grid.slice(0);new DataView(wrong).setFloat32(wrong.byteLength-4*(12*360*181+194),-90);
assert.throws(()=>R.grid(wrong,1,areas));
console.log('PASS 425 visible period records and 17 original combined-area records. Separate district groups, 26 verified January model fields, independent revisions, valid weights and model coverage.');
console.log('PASS wrong issue, truncated field, empty field and corrupt latitude rejected.');
