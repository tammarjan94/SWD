'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const src=n=>fs.readFileSync(path.join(__dirname,'../app/assets/',n+'.js'),'utf8');
const {W,S,L}=vm.runInNewContext(['engine','weather','art','satellite'].map(src).join('\n')+'\n;({W:Weather,S:Satellite,L:liveClassic})');
assert(W.valid(W.home));
assert(W.valid(W.local('25.5210332, 69.2308432')));
assert(!W.local('90.1, 21'));
assert(!W.local('-89, -181'));
assert(!W.local('name'));
assert.equal(W.zone('Invalid/Zone'),'UTC');
assert.equal(W.isoIn(Date.parse('2024-01-01T00:00:00Z'),'Asia/Karachi'),'2024-01-01T05:00');
assert.equal(W.isoIn(Date.parse('2024-01-01T23:00:00Z'),'Asia/Kathmandu'),'2024-01-02T04:45');
assert.equal(W.isoIn(Date.parse('2024-03-10T07:00:00Z'),'America/New_York'),'2024-03-10T03:00');
assert.equal(W.isoIn(Date.parse('2024-11-03T06:00:00Z'),'America/New_York'),'2024-11-03T01:00');
const ms=Date.parse('2024-03-10T06:32:00Z'),start=Math.floor(ms/3600000)*3600000;
const iso=ms=>new Date(ms).toISOString().slice(0,16);
const time=Array.from({length:25},(_,i)=>iso(start+3600000*i));
const data={url:{hourly:{time,precipitation:time.map(()=>0)}}};
for(const tz of ['Asia/Karachi','America/New_York','Asia/Kolkata','Pacific/Auckland']){
 const p={lat:0,lon:0,name:'Fixture',tz};
 const r=W.prep(data,p,ms);
 assert.equal(r.start,start);assert.equal(r.tz,tz);
 const f=L(r.packet);assert(f);assert.equal(f.q.scene56.blocks.length,8);
 assert.equal(f.totals[1],null);assert.equal(f.totals[2],null);
 assert(f.q.scene56.blocks.every(b=>b.near===null));
}
for(const [lat,lon] of [[-33.9,151.2],[51.5,-.12],[0,179.99],[67,-179.99],[89.99,2],[-89.99,160],[26,70]]){
 const p={lat,lon,name:'Fixture'},ring=W.ring(p);
 const ya=ring.latitude.split(',').map(Number),xa=ring.longitude.split(',').map(Number);
 assert.equal(ya.length,9);assert.equal(xa.length,9);
 for(let i=1;i<=8;i++){
  const r=Math.PI/180,dist=Math.acos(Math.sin(lat*r)*Math.sin(ya[i]*r)+Math.cos(lat*r)*Math.cos(ya[i]*r)*Math.cos((lon-xa[i])*r))*6371;
  assert(Math.abs(dist-20)<0.003);assert(Math.abs(xa[i])<=180);
 }
 const pr=S.projection(p,480);
 assert.equal(pr.seg.reduce((s,p)=>s+p.n,0),720);
 for(const segment of pr.seg){
  const [a,b,c,d]=segment.bbox.split(',').map(Number);
  assert(a>=-180&&c<=180&&b>=-90&&d<=90&&a<c&&b<d);
 }
}
const req=W.requests(W.home,ms);
assert.equal(req.newer[1].run,'2024-03-10T00:00');
assert.equal(req.older[1].run,'2024-03-09T12:00');
assert.equal(req.earlier[1].run,'2024-03-09T00:00');
assert.equal(req.near[1].longitude,'69.2308432,69.231,69.372,69.430,69.372,69.231,69.090,69.032,69.090');
assert.equal(S.region(25.52,69.23).rain,'h63');
assert.equal(S.region(25.52,69.23).cloud,'india');
assert.equal(S.region(-33.9,151.2).cloud,'pacific');
assert.equal(S.region(-33.9,151.2).bolt,false);
assert.equal(S.region(34,-118.25).cloud,'west');
assert.equal(S.region(34,-81).cloud,'east');
assert.equal(S.region(51,-.1).rain,'h60');
assert.equal(L({}),null);
for(const packet of process.argv.slice(2)){
 const p=JSON.parse(fs.readFileSync(packet,'utf8'));
 for(const missing of ['url','ens','near','older','earlier','newer']){
  const f=L({...p,[missing]:null});
  if(missing==='url'){assert.equal(f,null);continue}
  assert(f);
  if(missing==='ens')assert.equal(f.ens[0].n,0);
  if(missing==='near')assert.equal(f.totals[2],null);
 }
 const bad=JSON.parse(JSON.stringify(p));bad.url.hourly.precipitation[15]=null;
 assert.equal(L(bad),null);
}
console.log('PASS. Location input, local clocks and DST, ring geography, cycles, map bounds and missing inputs.');
