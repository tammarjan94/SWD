// Node.js 18+, no network. Exercise the functions shipped in the WebView.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const assets=path.join(__dirname,'../web/public');
const atlas=JSON.parse(fs.readFileSync(path.join(assets,'wind-atlas.json'),'utf8'));
const src=fs.readFileSync(path.join(assets,'wind.js'),'utf8');
function extract(a,b){
  const start=src.indexOf(a),end=src.indexOf(b,start);
  assert(start>=0 && end>start,a);
  return src.slice(start,end);
}
const M=Function(extract('function smartMath(){','const M=smartMath()')+';return smartMath()')();
const classify=Function('M',extract('function chooseSystems(','function verticalStructure(')+';return chooseSystems;')(M);
const metar=Function(extract('function metarRow(','async function stationReading(')+';return metarRow;')();
const bin=Function('atlas',extract('function precipBin(','async function imergAt(')+';return precipBin;')(atlas);
const size=361*720,field=x=>new Float32Array(size).fill(x);
const wind=(x,y)=>({u:field(x),v:field(y)});
const pt={lat:25,lon:67},i=M.index(pt.lon,pt.lat);
assert.deepEqual(M.cell(i),pt);
assert.equal(M.index(-1,25),M.index(359,25));
assert(M.distance({lat:25,lon:179.5},{lat:25,lon:-179.5})<110);
const d={w850:wind(9,0),h850:field(80),t850:field(295),h700:field(74),ground:field(0),
         water:field(52),cape:field(1700),w250:wind(19,0),w500:wind(10,0)};
assert.equal(M.moisture(d,850,i).zone,1);
assert.equal(M.shear(d,i),10);
assert.equal(M.upstream(d,850,pt).length,25);
assert(M.upstream(d,850,pt).at(-1).lon<pt.lon);
d.w850.u[i+2]=4;
assert(M.wind(d,850,i).div<0);
assert.equal(M.moisture(d,850,i).zone,3);
assert.equal(M.potential(d,i).zone,3);
assert.equal(M.potential({...d,cape:null},i).zone,0);
d.h850[i]=20;d.h700[i]=22;d.water[i]=12;d.cape[i]=0;d.w850.u[i+2]=12;
assert.equal(M.moisture(d,850,i).zone,2);
assert.equal(M.potential(d,i).zone,1);
d.ground[i]=110;
assert.equal(M.moisture(d,850,i).zone,0);
assert.equal(M.potential(d,i).zone,0);
assert.equal(M.wind(d,850,i),null);
d.ground[i]=0;
const low={kind:'low',lon:67,lat:25,direct:true,value:998,score:8};
const prev={...low,lon:66,value:1001};
const before={...low,lon:65,value:1004};
assert.deepEqual(M.match([low],[prev]),prev);
for(const x of [{kind:'high'},{direct:false},{lon:78},{value:1025}]){
  assert.equal(M.match([low],[{...prev,...x}]),null);
}
assert.equal(M.match([low],[prev,{...prev,lon:68}]),null);
assert.equal(M.trend([low,low]).guess,null);
assert.equal(M.trend([low]),null);
assert.equal(M.trend([low,prev,before]).guess.lon,68);
assert.equal(M.trend([low,prev,before]).delta,3);
assert.equal(M.trend([low,{...prev,lon:71},before]).guess,null);
const time=Date.UTC(2022,7,8,13);
d.h850[i]=80;d.water[i]=43;
const scans={0:{features:[low]},700:{features:[{...low,direct:false}]},850:{features:[{...low,direct:false}]}};
const hasMonsoon=(s,t)=>classify(d,s,pt,t).some(x=>x.type==='Monsoon low');
assert(hasMonsoon(scans,time));
assert(!hasMonsoon({...scans,700:null},time));
assert(!hasMonsoon(scans,Date.UTC(2022,0,4)));
const trough={...low,kind:'trough',lat:33,direct:false};
const west={500:{features:[trough]},250:{features:[trough]}};
const wd=()=>classify(d,west,pt,time).some(x=>x.type==='Western disturbance');
assert(!wd());d.w250=wind(24,0);assert(wd());
const st={icao:'OPKC'};
const csv=(minute,weather)=>'OPKC,2022-08-08 13:'+minute+',OPKC 0813'+minute+'Z 26010KT 6000 '+weather+' FEW020';
assert.equal(metar(csv('05','-TSRA'),st,time).rain,true);
assert.equal(metar(csv('05','BR TEMPO +RA'),st,time).rain,false);
assert.equal(metar(csv('46','RA'),st,time),null);
assert.equal(metar(csv('05','RA'),{icao:'OPLA'},time),null);
assert.equal(metar(csv('40','-RA')+'\n'+csv('00','BR'),st,time).rain,false);
assert(atlas.stations.some(r=>r[0]==='OPKC'));
assert(atlas.gpm.length>100);
for(const [rgb,value,kind] of atlas.gpm.slice(0,6)){
  assert.deepEqual(bin([rgb>>16,(rgb>>8)&255,rgb&255]),{lower:value,kind});
}
console.log('PASS Smart Analysis • moisture, rain, terrain, shear, tracks, systems, METAR, IMERG');
