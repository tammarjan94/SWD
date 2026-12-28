// Regional NOAA import. Based on the original research/experts/trial.js parser.
// NOAA's aggregate has 12 slots. Some later slots can be all zero.
const RegionalImport=async(files,D)=>{
 const check=(x,m)=>{if(!x)throw Error(m)};
 const fields={},dates=[];
 let key=null;
 for(const file of files){
  const match=/^NMME\.(prate|tmp2m|tmpsfc|z200)\.(20\d\d(?:0[5-8]|12))\.ENSMEAN\.anom\.nc$/.exec(file.name);
  check(match,'NOAA aggregate anomaly files only. Check names and issue month.');
  const [,v,id]=match;check(!fields[v]&&(!key||key===id),'Duplicate field or mixed issues.');key=id;
  check(file.size>3127000&&file.size<3134000,'Incorrect file size.');
  const a=new DataView(await file.arrayBuffer()),base=a.byteLength-12*181*360*4,origin=base-4*(360+181+12+1),F=k=>a.getFloat32(k,false);
  check(origin>=500&&origin<5000&&a.getUint32(0)===0x43444601,'Unsupported NetCDF grid.');
  const h=new TextDecoder().decode(new Uint8Array(a.buffer,0,origin)),year=Number(id.slice(0,4)),mo=Number(id.slice(-2)),ref=(year-1960)*12+mo-1;
  const unit={prate:'mm/s',tmp2m:'K',tmpsfc:'K',z200:'m'}[v],u=h.indexOf('units',h.indexOf('NMME '+v+' '+id+' ensemble mean anomaly'));
  check(h.includes('NMME '+v+' '+id+' ensemble mean anomaly')&&h.includes('fcst')&&u>0&&h.slice(u+16,u+16+unit.length)===unit&&([unit.length,unit.length+1].includes(a.getUint32(u+12))&&h.charCodeAt(u+16+unit.length)===0),'Unexpected metadata or units.');
  const stamp=h.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (May|Jun|Jul|Aug|Dec) +(\d{1,2}) \d\d:\d\d:\d\d (20\d\d)/);
  check(stamp&&stamp[3]==year&&({5:'May',6:'Jun',7:'Jul',8:'Aug',12:'Dec'})[mo]===stamp[1]&&+stamp[2]>=1&&+stamp[2]<=new Date(Date.UTC(year,mo,0)).getUTCDate(),'Creation date does not match issue.');
  dates.push(id.slice(0,4)+'-'+id.slice(4)+'-'+stamp[2].padStart(2,'0'));
  for(let i=0;i<360;i++)check(F(origin+4*i)===i,'Unexpected longitudes.');
  for(let i=0;i<181;i++)check(F(origin+4*(360+i))===90-i,'Unexpected latitudes.');
  for(let j=0;j<12;j++)check(F(base-52+4*j)===ref+j,'Unexpected lead month.');
  check(F(base-4)===ref,'Unexpected issue month.');
  fields[v]=(j,i)=>F(base+4*(j*181*360+i));
 }
 check(key&&fields.prate&&fields.tmp2m&&fields.tmpsfc,'Choose prate, tmp2m and tmpsfc together.');
 const y=+key.slice(0,4),m=+key.slice(4),dec=m===12,year=y+Number(dec);
 check(year>=2021,'Supported target years start in 2021.');
 const issue={date:dates.sort().at(-1),fc:{}}, round=v=>Math.round(v*1e7)/1e7;
 function area(fn){
  return D.regions.map(r=>round(r.weights.reduce((s,[k,w])=>{
   const v=fn(k);check(Number.isFinite(v)&&Math.abs(v)<1000,'Invalid regional value.');return s+w*v;
  },0)));
 }
 function box(k,fn,sea=false){
  const mask=sea?new Set(D.ocean[k]):null;
  const [s,n,w,e]=D.boxes[k];let a=0,b=0,count=0;
  for(let lat=n;lat>=s;lat--)for(let lon=w;lon<=e;lon++){
   const v=fn((90-lat)*360+lon),t=Math.cos(lat*Math.PI/180);
   if(Number.isFinite(v)&&Math.abs(v)<(sea?20:1e4)&&(!sea||mask.has((90-lat)*360+lon))){a+=t*v;b+=t;count++}
  }
  check(count/(sea?mask.size:((n-s+1)*(e-w+1)))>(sea?.90:.85),'Insufficient data in '+k);
  return round(a/b);
 }
 if(dec)issue.spring=area(i=>(fields.tmp2m(3,i)+fields.tmp2m(4,i)+fields.tmp2m(5,i))/3);
 for(const mo of dec?[6,7,8]:m===5?[6,7,8,9]:[m+1]){
  const j=dec?mo:mo-m,days=new Date(Date.UTC(year,mo,0)).getUTCDate(),rate=i=>fields.prate(j,i)*86400*days;
  let max=0;for(let y=52;y<82;y++)for(let x=55;x<96;x++)max=Math.max(max,Math.abs(rate(y*360+x)));
  check(max>.001&&max<2000,'Missing or invalid rainfall lead.');
  const r=area(rate),t=area(i=>fields.tmp2m(j,i)),b={},s={};
  for(const k of ['Arabian','Bay','Gujarat','Rajasthan','Plains','West'])b[k]=box(k,rate);
  for(const k of ['Arabian','Bay','Nino','WIO','EIO'])s[k]=box(k,i=>fields.tmpsfc(j,i),true);
  check(t.every(v=>Math.abs(v)<20)&&Object.values(s).every(v=>Math.abs(v)<20)&&t.some(v=>v!==0)&&Object.values(s).some(v=>v!==0),'Missing temperature data.');
  issue.fc[mo]={r,t,b,s};
  if(fields.z200){
   const z=['Zwest','Zeast'].map(k=>box(k,i=>fields.z200(j,i)));
   if(z.some(v=>v!==0))issue.fc[mo].z=z;
  }
 }
 return {year,key,issue,modes:dec?['dec','early']:m===5?['may','roll']:['roll'],month:dec?6:m+1};
};
if(typeof module!=='undefined')module.exports=RegionalImport;
// Parse individual model means for the group route. Exclude the NOAA aggregate.
const RegionalFamilies=async(files,D)=>{
 const check=(v,m)=>{if(!v)throw Error(m)},models={},dates=[];
 let key=null;
 for(const file of files){
  const found=/^([\w.]+)\.prate\.(20\d\d0[5-8])\.ENSMEAN\.anom\.nc$/.exec(file.name);
  check(found,'Choose May–August individual prate anomaly files.');
  const [,id,ym]=found,group=D.groupfit.groups[id];check(Object.hasOwn(D.groupfit.groups,id)&&group!=='aggregate'&&(!key||key===ym)&&!Object.hasOwn(models,id),'Unknown family, duplicate model, NMME aggregate or mixed dates.');
  key=ym;const year=+ym.slice(0,4),mo=+ym.slice(-2),ref=(year-1960)*12+mo-1;
  check(year>=2021&&file.size>2347000&&file.size<2353000,'Unsupported file year or size.');
  const a=new DataView(await file.arrayBuffer()),F=k=>a.getFloat32(k,false);
  const base=a.byteLength-9*181*360*4,origin=base-4*(360+181+9+1);
  check(origin>=500&&origin<5000&&a.getUint32(0)===0x43444601,'Unexpected NetCDF header or lead count.');
  const h=new TextDecoder().decode(new Uint8Array(a.buffer,0,origin));
  check(h.includes(id+' prate '+ym+' ensemble mean anomaly')&&h.includes('mm/s')&&h.includes('fcst'),'Unexpected model, units or issue.');
  const date=h.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (May|Jun|Jul|Aug) +(\d{1,2}) \d\d:\d\d:\d\d (20\d\d)/);
  check(date&&date[3]==year&&['May','Jun','Jul','Aug'][mo-5]===date[1]&&+date[2]>=1&&+date[2]<=new Date(Date.UTC(year,mo,0)).getUTCDate(),'Creation date mismatch.');
  for(let i=0;i<360;i++)check(F(origin+4*i)===i,'Unexpected longitudes.');
  for(let i=0;i<181;i++)check(F(origin+4*(360+i))===90-i,'Unexpected latitudes.');
  for(let j=0;j<9;j++)check(F(base-40+4*j)===ref+j,'Unexpected lead.');
  check(F(base-4)===ref,'Unexpected issue month.');
  const days=new Date(Date.UTC(year,mo+1,0)).getUTCDate(),at=i=>F(base+4*(181*360+i))*86400*days;
  let max=0;for(let y=52;y<82;y++)for(let x=55;x<96;x++)max=Math.max(max,Math.abs(at(y*360+x)));
  check(max>.001&&max<2200,'Unusable model grid.');
  const point={},area={};
  for(const r of D.regions)point[r.id]=Math.round(1e6*r.weights.reduce((s,[i,w])=>s+w*at(i),0))/1e6;
  for(const [k,[s,n,w,e]]of Object.entries(D.groupfit.boxes)){
   let v=0;for(let y=n;y>=s;y--)for(let x=w;x<=e;x++)v+=at((90-y)*360+x);
   area[k]=v/((e-w+1)*(n-s+1));
  }
  const iso=ym.slice(0,4)+'-'+ym.slice(4)+'-'+date[2].padStart(2,'0');dates.push(iso);
  models[id]={group,point,area,date:iso};
 }
 check(new Set(Object.values(models).map(q=>q.group)).size>=4,'At least four different model families are required.');
 return {key,year:+key.slice(0,4),month:+key.slice(4)+1,modes:['multi'],issue:{models,date:dates.sort().at(-1)}};
};
if(typeof module!=='undefined')module.exports.families=RegionalFamilies;
