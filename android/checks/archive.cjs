'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const A=__dirname+'/../app/assets/',O=require(A+'outlook.js');
const p=require(A+'sites.json')[0];
let db=[],partial=false;
const D=vm.runInNewContext(fs.readFileSync(A+'seasondata.js','utf8').replace('await save(rows);','await mockSave(rows);')+';SeasonData',{
 Outlook:O,mockSave:async r=>db.push(r),Weather:{net:async (route,q)=>{
 assert.equal(route,'archive');assert.equal(q.models,'era5');assert.equal(q.timezone,'Asia/Karachi');
 const time=Array.from({length:29},(_,j)=>'2024-02-'+String(j+1).padStart(2,'0'));
 const rain=time.map(()=>2);if(partial)rain[4]=null;
 return {daily:{time,precipitation_sum:rain,temperature_2m_mean:time.map(()=>16)}}
 }}
});
(async()=>{
 const entries=[{items:[{date:'2024-02',lead:1},{date:'2024-02',lead:0},{date:'2099-01',lead:1}]}];
 partial=true;await D.verify(p,entries);assert(!entries[0].items[0].actual);
 partial=false;await D.verify(p,entries);
 assert.equal(entries[0].items[0].actual[0],58);assert.equal(entries[0].items[0].actual[1],16);
 assert(!entries[0].items[1].actual);assert(!entries[0].items[2].actual);
 assert.equal(db.length,2);
 console.log('PASS simulated ERA5 leap month, missing input stays unscored, no current-month or future verification');
})();
