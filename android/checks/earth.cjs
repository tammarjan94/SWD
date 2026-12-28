'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const asset=file=>fs.readFileSync(path.join(__dirname,'../app/assets',file),'utf8');
const G=vm.runInNewContext(asset('globe.js')+'\nGlobe');
const check=(x,y,t=1e-5)=>assert(Math.abs(x-y)<t,`${x} vs ${y}`);
const input='current/wind/surface/level/orthographic=69.23,25.52,1400/loc=69.231,25.521';
const start=G.read(input);
assert.equal(G.link(start,input),input.split('/loc=')[0]);
assert.equal(G.link({lon:-1.553,lat:51.7654,s:1761.7},'current/wind/isobaric/500hPa/orthographic=69.23,25.52,1400/loc=0,0'),
 'current/wind/isobaric/500hPa/orthographic=-1.55,51.77,1762');
for(const s of ['current/wind','winkel3=3,4,120','ortho=4,91,99','orthographic=12,15,0','orthographic=1,2,300,45','orthographic=10,NaN,1400',null])assert.equal(G.read(s),null);
console.log('PASS Earth deep links, height preservation and unsupported projection handling');
// Two geographic points read from the public map before and after a drag, 1363 × 936 CSS pixels.
for(const [lon,lat,px,py,x,y] of [[69.23,25.52,781,468,73.745,25.452],[65.24,28.06,781,538,69.746,25.122]]){
 const v=G.lens({lon,lat,s:1400},1363,936),[u,w]=v.point(x,y),delta=Math.hypot(u-px,w-py);
 assert(delta<.25);console.log('PASS browser reference',px,py,'offset',delta.toFixed(3),'CSS pixels');
}
const layers=JSON.parse(asset('borders.json')),world=JSON.parse(asset('earth.json'));
assert(layers.length===3&&world[1].length>5000);
for(const rows of layers){
 assert(rows.length>=250);
 for(const [l,b,r,t,p] of rows){
  assert(l<=r&&l>=-180000&&r<=180000&&b<=t&&b>=-90000&&t<=90000&&p.length>=4&&p.length%2===0);
  for(let i=0;i<p.length;i+=2){assert(l<=p[i]&&p[i]<=r&&b<=p[i+1]&&p[i+1]<=t);if(i)assert(Math.max(Math.abs(p[i]-p[i-2]),Math.abs(p[i+1]-p[i-1]))<=350)}
 }
}
const near=(x,y,deg,layer)=>layer.some(([a,b,c,d,p])=>a/1000<=x+deg&&c/1000>=x-deg&&b/1000<=y+deg&&d/1000>=y-deg&&p.some((v,i)=>i%2===0&&Math.hypot(v/1000-x,p[i+1]/1000-y)<deg));
assert(near(70.8,25.6,.95,layers[0])&&near(67.3,26.5,1,layers[1]));
assert(near(-117.04,49,1,layers[0])&&near(-120,39.1,.5,layers[1]));
assert(near(141,-35,.5,layers[1]));
console.log('PASS country, province and disputed lines',layers.map(r=>r.length).join(' / '),'chunks,',world[1].length,'place label candidates');
let tests=0;
for(const [lon,lat] of [[69.23,25.52],[179.8,-17.5],[-179.9,69],[151.21,-33.87],[0,0],[-122.4,37.8],[19,89.999],[-80,-88]]){
 for(const s of [150,670,2200,12700]){
  const c={lon,lat,s},v=G.lens(c,393,569);
  const [cx,cy]=v.point(lon,lat);check(cx,196.5);check(cy,284.5);
  assert.equal(v.point(lon+180,-lat),null);
  assert.equal(v.invert(cx+s+1,cy),null);
  for(let u=10;u<392;u+=36)for(let t=5;t<569;t+=53){
   const a=v.invert(u,t);if(!a)continue;
   const [x,y]=v.point(a.lon,a.lat);
   check(x,u);check(y,t);tests++;
   const b=[Math.floor(a.lon*1000),Math.floor(a.lat*1000),Math.ceil(a.lon*1000),Math.ceil(a.lat*1000)];
   assert(v.visible(b,1000));
  }
 }
}
console.log('PASS',tests,'projection round trips including poles and date line, visible bounds and hidden hemisphere');

