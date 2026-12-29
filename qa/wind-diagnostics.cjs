// No network, Android SDK or external dependencies required. Run with Node.js 18+.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const assets=path.join(__dirname,'../web/public');
const code=fs.readFileSync(path.join(assets,'wind.js'),'utf8');
const engineText=code.slice(code.indexOf('function weatherEngine(){'),code.indexOf('// Keep all layers tied'));
const engine=Function(engineText+';return weatherEngine();')();
const N=720*361, at=(lon,lat)=>(180-lat*2)*720+((lon+360)%360)*2;
const terrain=Buffer.from(JSON.parse(fs.readFileSync(path.join(assets,'wind-atlas.json'))).terrain40,'base64');
assert.equal(terrain.length,N);
assert(terrain[at(66,15)]<=1 && terrain[at(89,32)]>75);
const raw={level:700,t:1,u:new Float32Array(N),v:new Float32Array(N)};
const p=new Float32Array(N).fill(1010);
function cell(lon,lat,op){
  for(let dy=-20;dy<=20;dy++) for(let dx=-20;dx<=20;dx++){
    const a=dx*Math.cos(lat*Math.PI/180), b=dy, speed=3*Math.exp(-(a*a+b*b)/70);
    op(at(lon+dx/2,lat+dy/2),a*speed,b*speed,speed);
  }
}
cell(20,30,(i,x,y,s)=>{raw.u[i]=-y;raw.v[i]=x;p[i]-=s*5;});
cell(60,30,(i,x,y,s)=>{raw.u[i]=y;raw.v[i]=-x;p[i]+=s*5;});
cell(20,-30,(i,x,y)=>{raw.u[i]=-y;raw.v[i]=x;});
cell(60,-30,(i,x,y)=>{raw.u[i]=y;raw.v[i]=-x;});
cell(100,30,(i,x,y)=>{raw.u[i]=-x;raw.v[i]=-y;});
cell(140,30,(i,x,y)=>{raw.u[i]=x;raw.v[i]=y;});
cell(0,52,(i,x,y)=>{raw.u[i]=-y;raw.v[i]=x;});
for(let y=-26;y<=26;y++)for(let x=-20;x<=20;x++){
  const d=6*Math.exp(-(x*x)/30-(y*y)/1500);
  p[at(100+x/2,-30+y/2)]-=d;p[at(140+x/2,-30+y/2)]+=d;
}
const nearby=(data,kind,lon,lat,r=1)=>data.features.find(f=>f.kind===kind&&Math.hypot(f.lon-lon,f.lat-lat)<=r);
const w=engine.analyse(raw,null,null);
for(const [kind,lon,lat] of [['low',20,30],['high',60,30],['high',20,-30],['low',60,-30],['con',100,30],['out',140,30],['low',0,52]]){
 const f=nearby(w,kind,lon,lat);
 assert(f,kind+' near '+lon+','+lat);assert(!f.direct);
}
const pressure=engine.analyse({...raw,level:0},p,null);
assert(nearby(pressure,'low',20,30).direct);
assert(nearby(pressure,'high',60,30).direct);
assert(nearby(pressure,'trough',100,-30,4)?.path?.length>=8);
assert(nearby(pressure,'ridge',140,-30,4)?.path?.length>=8);
assert(!nearby(pressure,'low',60,-30));
assert(!nearby(pressure,'high',20,-30));
const cover=new Uint8Array(N).fill(205);
assert.equal(engine.analyse(raw,null,cover).features.length,0);
assert.throws(()=>engine.decode(new ArrayBuffer(1024),'wind',1,700));
console.log('Pass: terrain, both hemispheres, meridian, pressure, trough, ridge, convergence, divergence, missing data.');
