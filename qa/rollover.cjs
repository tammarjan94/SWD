'use strict';
// All generated fixtures stay in memory and never become issued forecasts.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=path.join(__dirname,'../android/app/assets');
const I=require(A+'/issues.js'),R=require(A+'/region.js'),s=require(A+'/sindh.json'),book=require(A+'/frozen.json');
const {areas}=I.geometry(require(A+'/annual.json'),require(A+'/zones.json'),s);
const jan=require(A+'/issued.json').records[0],v=(x,t)=>I.validate(x,s.province,t);
const input=fs.readFileSync(A+'/../../region/checks/NMME.prate.202612.ENSMEAN.anom.nc');
const raw=input.buffer.slice(input.byteOffset,input.byteOffset+input.length);
const data=structuredClone(jan);
v(data,'2026-12-07');
for(const update of [{m:2},{cycle:'202611'},{values:Array(27).fill(0)},{issued:'2026-12-06'},{cutoff:'2026-12-08'},{values:[1,2]}])
 assert.throws(()=>v({...data,...update},'2026-12-28'));
assert.throws(()=>v(jan,'2026-12-06'));
assert.equal(I.vintage(raw,'202612'),'2026-12-07');
assert.throws(()=>I.vintage(raw,'202712'));
const fields={};
for(let m=1;m<=8;m++){
 fields[m]=R.grid(raw,1,areas,m);
 for(const i of I.ids)assert(Math.abs(areas[i].periods[m].raw-fields[m][i])<1e-5);
}
assert.throws(()=>R.grid(raw,1,areas,9));
assert.throws(()=>R.grid(raw,1,areas,1,2028));
const counts=Object.fromEntries(I.ids.map(i=>[i,areas[i].periods.map(r=>r.counts)]));
const dec={kind:'december',year:2028,method:'December calendar',cycle:'202712',cutoff:'2027-12-07',issued:'2027-12-11',sha256:'a'.repeat(64),fields,counts,years:areas[0].periods[0].years};
const next=I.annual(areas,v(dec,dec.issued));
for(const i of I.ids)for(let j=0;j<17;j++){
 assert(Math.abs(next[i].periods[j].mm-areas[i].periods[j].mm)<1e-5);
 assert.equal(next[i].periods[j].k,areas[i].periods[j].k);
}
assert.throws(()=>v({...dec,years:Array(10).fill(2027)},dec.issued));
assert.throws(()=>v({...dec,fields:{}},dec.issued));
const april={kind:'april',year:2027,issued:'2027-04-01',cycle:'202703',cutoff:'2027-03-08',sha256:'a'.repeat(64),fields:{6:fields[3],7:fields[4],8:fields[5],9:fields[6]}};
assert.throws(()=>v(april,'2027-03-31'));
v(april,'2027-04-01');
assert.throws(()=>v({...april,fields:{...april.fields,9:undefined}},'2027-04-01'));
for(const i of I.ids)assert(I.early(areas,i,15,april.fields).mm>=0);
const may={kind:'may',year:2027,method:'R5.3',issued:'2027-05-01',cutoff:'2027-04-30',sha256:'b'.repeat(64),lastTrainingYear:2026,
 inputs:Object.fromEntries(['ocean','rain','land','parent'].map(k=>[k,'2027-04-21'])),packet:structuredClone(book[2026])};
assert.throws(()=>v(may,'2027-04-30'));
for(const key of Object.keys(may.inputs))assert.throws(()=>v({...may,inputs:{...may.inputs,[key]:'2027-05-01'}},'2027-05-01'));
assert.throws(()=>v({...may,packet:{}},'2027-05-01'));
assert.throws(()=>v({...may,lastTrainingYear:2027},'2027-05-01'));
assert.throws(()=>v({...may,cutoff:'2027-03-30'},'2027-05-01'));
may.packet.regions[1].X[0][0]+=.01;
v(may,'2027-05-01');
assert(!may.packet.regions[26]);
console.log('PASS issue-date and cutoff guards, wrong grid, 64 monthly fields, 136 calendar reproductions, April leads, missing May inputs and year rollover. Synthetic future inputs used only in memory.');
