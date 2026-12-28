'use strict';
// Stand-alone model and bulletin tests. No weather outcome data or archived warnings ship in the app.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const source=['synoptic','bulletins','systemmap','systems'].map(k=>fs.readFileSync(path.join(__dirname,'../app/assets',k+'.js'),'utf8')).join('\n');
const {S,B,U,A}=vm.runInNewContext(source+'\n;({S:Synoptic,B:Bulletins,U:Systems,A:SystemMap})',{Art:{}});
const p={name:'Test',lat:25,lon:70},g=S.grid(p),start=Date.UTC(2020,0,1,0),hour=S.H;
let count=0;
function pass(v,t){assert(v,t);count++;console.log('PASS',t)}
const now=start+2*hour;
pass(g.nodes.length===221&&S.km(g.nodes[110],p)<.001,'Selected point at grid centre');
pass(S.km({lat:0,lon:179.8},{lat:0,lon:-179.8})<50,'Short distance across the date line');
pass(S.grid({lat:88,lon:179.5}).nodes.every(x=>Math.abs(x.lat)<=87.01&&Math.abs(x.lon)<=180),'Valid polar and date-line coordinates');
pass(Math.abs(S.wind(36,270)[0]-10)<.001,'Meteorological wind convention');
pass(S.wind(null,270)===null&&S.wind(15,undefined)===null,'Missing wind');
function scene(grid=g,kind='low',flip=false){
 const cx=grid.nodes[110];
 return grid.nodes.map((v,i)=>{
  const [x,y]=S.coord(cx,v),d=Math.hypot(x,y);
  const k=Math.sign(cx.lat)*(flip?-1:1)*.045*Math.exp(-((d/650)**2));
  const pressure=kind==='low'?1015-12*Math.exp(-((d/515)**2)):1015;
  const w={};
  for(const l of S.levels)w[l]=kind==='strip'?[y*.02,0]:kind==='upper'?(l<=500?[24-k*y,k*x]:[4,0]):(l>=700?[-k*y,k*x]:[4,0]);
  const z={};
  for(const [l,h] of Object.entries({300:9200,400:7100,500:5600,700:3000,850:1500})){
   const D=kind==='upper'?Math.abs(x):d;
   z[l]=h-50*Math.exp(-((D/550)**2));
  }
  return {...v,at:start,w,z,p:pressure,sp:1000,wind:20,rain:1};
 });
}
const has=(frame,kind,grid=g)=>S.candidates(frame,grid).some(c=>c.type===kind&&S.km(c,grid.nodes[110])<grid.step);
pass(has(scene(),'low'),'Closed surface minimum with cyclonic support');
pass(!has(scene(g,'low',true),'low'),'Anticyclonic winds do not confirm low');
pass(!has(scene().map(x=>({...x,sp:730})),'low'),'Suppress terrain artefact');
pass(has(scene(g,'aloft'),'uac')&&!has(scene(g,'aloft'),'low'),'UAC can occur without a surface low');
pass(!has(scene(g,'strip'),'uac'),'Straight wind shear rejected');
pass(has(scene(g,'upper'),'upper'),'Westerly trough signal');
const south=S.grid({lat:-28,lon:170});
pass(has(scene(south),'low',south),'Opposite Southern Hemisphere rotation');
const missing=scene();missing[109]=null;
pass(!has(missing,'low'),'Gap adjacent to pressure minimum');
const group=(xs,lat=32,type='upper')=>Array.from({length:13},(_,i)=>xs[i]==null?[]:[{type,at:start+6*i*hour,lat,lon:xs[i],level:350,west:true,s:4,p:1000}]);
const track=xs=>S.connect(group(xs),g);
pass(track([62,64,66,68])[0].wd,'Eastward candidate in WD corridor');
pass(!track([68,66,64,62])[0].wd,'Westward feature is not a WD');
pass(!S.connect(group([62,64,66,68],19),g)[0].wd,'Tropical trough stays separate');
pass(!track([62,64,66])[0].wd,'Insufficient WD duration');
pass(!track([62,64,null,65,66]).length,'No jump across a missing forecast step');
pass(!track([62,64,88,90]).length,'Excessive speed breaks track');
const amb=group([62,64,66,68]);amb[1].push({...amb[1][0],lon:64.1});
pass(!S.connect(amb,g).some(t=>t.first===0),'Ambiguous identity does not force a link');
const al=track([62,64,66,68])[0],other=track([62.7,64,66.8,69])[0];
pass(U.compare(al,{tracks:[other],g},0)===other,'Model pairing');
pass(!U.compare(al,{tracks:[other,other],g},0),'Ambiguous model alternatives');
const a={type:'low',radius:2,s:3,p:1001,at:start},b={...a,p:997,s:6,at:start+12*hour};
pass(S.trend(a,b)==='Deepening','Low deepens with greater contrast and falling pressure');
pass(S.trend(a,{...b,p:1003})==='Mixed signals','Conflicting intensity clues');
pass(S.trend(a,{...b,radius:1})==='Uncertain','Do not compare different sampling radii');
pass(S.trend(a,null)==='Uncertain','No extrapolation past track end');
const fake=(hour,stage,kt,x=70)=>({geometry:{type:'Point',coordinates:[x,14]},properties:{Hour:hour,'Date/Time':'01.01.20/'+String(hour).padStart(2,'0')+'00',Category:stage,'MSW (kt)':kt,CYCLONE_NAME:'TEST'}});
const fc={features:[fake(0,'D',25),fake(6,'DD',30,71),fake(12,'CS',35,72)]};
const f=B.india(fc,'Cyclone/file.geojson',now)[0];
pass(f.path.map(v=>v.stage).join(',')==='Depression,Deep depression,Cyclonic storm','Agency categories preserved at each lead');
pass(S.trend(f.path[0],f.path[1])==='Strengthening','Agency wind trend');
pass(!B.india(fc,'file',now+24*hour).length,'Stale advisory rejected');
pass(!B.india(fc,'file',now-6*hour).length,'Future advisory rejected');
pass(!B.india({features:[fc.features[1]]},'file',now).length,'Missing analysis point rejected');
pass(!B.india(fc,'Cyclone/X_01_01_20_1200_F.geojson',now).length,'Conflicting issue and valid times rejected');
pass(B.kind('WML')==='Well-marked low'&&B.kind('unknown')==='Unclassified','Well-marked low and missing class');
pass(A.icon(f,f.path[0])==='D'&&A.icon(f,f.path[2])==='CS','Map symbols follow bulletin category');
pass(!B.current(f,start+5*hour+24*hour,false),'No invented future agency fix');
const bulletin='2020010100 08P TEST 001\nT000 153S 1489W 035\nT012 161S 1490W 030\nSUBJ: TROPICAL CYCLONE 08P TEST\nFINAL WARNING';
const w=B.warning(bulletin,now);
pass(w.final&&w.path.length===2&&w.path[0].lat===-15.3&&w.path[0].lon===-148.9,'JTWC coordinates and final flag');
pass(S.trend(...w.path)==='Weakening','Forecast winds weakening');
pass(B.warning(bulletin,now+24*hour)===null,'Stale JTWC product rejected');
const cities=[{...p,at:start,rain:null,wind:null,gust:null},{...p,at:start,rain:2,wind:20,gust:34},{...p,at:start,lat:-20,rain:20,wind:50,gust:45},{...p,at:start+60*hour,rain:50}];
const near=U.effects(cities.map(v=>[v]),[{...p,at:start}],start,false);
pass(near.length===1&&near[0].best.rain===2,'Impact filters cover missing data, distance and time');
const hourly={time:Array.from({length:85},(_,i)=>start/1000+(i-6)*3600),precipitation:Array(85).fill(1),wind_speed_10m:Array(85).fill(20)};
const sample={latitude:25,longitude:70,hourly_units:{precipitation:'mm',wind_speed_10m:'km/h'},hourly};
pass(S.decode(sample,p,start,true)[12].rain===6,'Six-hour total at +72 h');
hourly.precipitation[5]=null;
pass(S.decode(sample,p,start,true)[0].rain===null,'Incomplete rain window stays unknown');
hourly.time[3]=hourly.time[4];
pass(S.decode(sample,p,start,true)===null,'Repeated hourly timestamp rejected');

// Check sub-grid fits on an analytic field at multiple scales, latitudes and longitudes.
const closedGrid=(grid,type,center,flip=false)=>grid.nodes.map(v=>{
 const [x,y]=S.coord(center,v),r=Math.hypot(x,y),p0=(r/grid.step)**2;
 const spin=.024*Math.sign(center.lat)*(flip?-1:1),w={},z={};
 for(const [l,h] of Object.entries({300:9170,400:7150,500:5540,700:2980,850:1500})){
  const use=type==='upper'?+l<=500:type==='uac'?+l===700:+l===850;
  w[l]=use?[-spin*y,spin*x]:[5,0];
  z[l]=h+(use?Math.min(280,p0*19):0);
 }
 return {...v,at:start,sp:1000,p:type==='low'?992+Math.min(24,3*p0):1010,w,z};
});
for(const [lat,lon,step,type] of [[31,66,340,'upper'],[39,78,145,'upper'],[-27,179.9,145,'low'],[18,89,340,'uac'],[-15,52,145,'uac'],[21,65,340,'low']]){
 const region=S.grid({lat,lon},step),q=region.point(8.3,6.23),f=closedGrid(region,type,q);
 const best=S.candidates(f,region).find(a=>a.type===type);
 pass(best&&S.km(best,q)<step*.06,'Offset '+type+' centre · '+lat+'° / '+lon+'° at '+step+' km');
 pass(!S.candidates(closedGrid(region,type,q,true),region).some(t=>t.type===type),'Reject opposite spin at '+lat+'°');
}
const middle=closedGrid(g,'uac',p);
pass(!S.candidates(middle.map(p=>({...p,z:{}})),g).length,'Do not anchor a UAC without heights');
pass(!S.candidates(middle.map(p=>({...p,z:{...p.z,700:3000}})),g).length,'Wind curvature without a mass-field minimum');
pass(!S.candidates(middle.map(p=>({...p,w:{...p.w,700:[p.w[700][0]+40,p.w[700][1]]}})),g).length,'No closed UAC from an advected bend');
pass(S.candidates(scene(g,'upper'),g).every(t=>t.type==='upper'&&!t.closed&&!S.mesh(t,g)),'Distinguish an open wave from a closed centre');
const deep=closedGrid(g,'upper',p);
pass(!S.candidates(deep,g).some(t=>t.type==='uac'),'No duplicate UAC for one deep upper system');
const cut=group([63,63.2,63.2,63.1,63.5],34);
for(const q of cut.flat())Object.assign(q,{closed:true,z:1.9});
const weak=S.connect(cut,g)[0];
pass(weak.wd&&S.grade(weak.points[0])==='Weak'&&A.icon(weak,weak.points[0])==='WD','Slow weak WD keeps its WD label');
pass(!S.connect(cut.map(xs=>xs.map(q=>({...q,west:false}))),g)[0].wd,'No WD without nearby westerlies');
pass(!S.connect(group([120,122,124,126],35),g)[0].wd,'Eastward trough away from South Asia');
pass(S.grade({type:'upper',z:3.8})==='Moderate'&&S.grade({type:'upper',z:8.8})==='Strong','Model rotation grades independent of WD label');
pass(!U.compare(weak,{tracks:[{...weak,wd:false}],g},0),'No model pairing across WD classification');
pass(!S.mesh(f.path[0],g)&&!S.refine(f.path[0],null,[]),'Protect dated official coordinates');
const seed={...p,type:'uac',spacing:340,anchor:700,at:start};
const m=S.mesh(seed,g),mc={lat:p.lat+.43,lon:p.lon-.63};
function makePatch(m,pt){
 return m.nodes.map(n=>{
  const [x,y]=S.coord(pt,n),s=Math.hypot(x,y);
  const speed=s*.045*3.6,dir=(Math.atan2(y,-x)*180/Math.PI+360)%360;
  return {latitude:n.lat,longitude:n.lon,hourly_units:{surface_pressure:'hPa',wind_speed_700hPa:'km/h',wind_direction_700hPa:'°',geopotential_height_700hPa:'m'},
   hourly:{time:[start/1000],surface_pressure:[1008],wind_speed_700hPa:[speed],wind_direction_700hPa:[dir],geopotential_height_700hPa:[3000+s*s*.0004]}};
 });
}
const patch=makePatch(m,mc),fix=S.refine(seed,m,patch);
pass(fix&&fix.fine===90&&S.km(fix,mc)<4,'49 samples resolve an off-grid UAC minimum');
pass(S.mesh(seed,S.grid(p,145)).step===45,'Closer view uses a smaller mesh');
pass(!S.refine({...seed,at:start+6*hour},m,patch),'No reuse of a position at a different time');
pass(!S.refine({...seed,anchor:500},m,patch),'No reuse on a different pressure level');
pass(!S.refine(seed,m,patch.slice(1)),'No partial mesh shifts a position');
pass(!S.refine(seed,m,patch.map(x=>({...x,longitude:x.longitude+4}))),'Reject displaced provider grid');
pass(!S.refine(seed,m,patch.map(x=>({...x,hourly:{...x.hourly,surface_pressure:[650]}}))),'Ignore below-ground level in refinement');
pass(!S.refine(seed,m,patch.map(x=>({...x,hourly:{...x.hourly,time:[start/1000,start/1000]}}))),'No double timestamp in a finer sample');
pass(S.fineQuery(m,'gfs_seamless').hourly.includes('geopotential_height_700hPa'),'Request height for the selected layer');
pass(S.query(g.nodes,'gfs_seamless').past_hours===12,'Use earlier motion for the opening map');
const dated={t:f,p:f.path[0]},regional={t:{type:'low'},p:{lat:14.4,lon:70,at:start}};
const paired=U.paired([dated,regional]);
pass(paired.has(f)&&paired.get(f).d<50&&f.path[0].lat===14,'Original agency pin takes priority with separate model difference');
pass(!U.paired([dated,{...regional,p:{...regional.p,at:start+2*hour}}]).size,'No pairing with older nearby fix');
pass(!U.paired([dated,regional,regional]).size,'No merge across two nearby model lows');
pass(!U.paired([dated,{...regional,p:{...regional.p,lon:87}}]).size,'Remote lows stay separate');
pass(!U.paired([dated,{...regional,t:{type:'uac'}}]).size,'An upper-level circulation is not a cyclone fix');
console.log(count,'regional system checks passed.');
