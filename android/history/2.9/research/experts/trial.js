// Offline calculator for monthly NOAA CPC files and first-issue TMD 2.9 exports.
// No verification record enters the current forecast.
const Trial291=(()=>{
'use strict';
const assert=(a,msg)=>{if(!a)throw Error(msg)};
const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>sum(a)/a.length;
const median=a=>{const b=a.slice().sort((x,y)=>x-y),n=b.length;return (b[n>>1]+b[(n-1)>>1])/2};
const stdev=a=>Math.sqrt(mean(a.map(x=>(x-mean(a))**2))),top=a=>a.indexOf(Math.max(...a));
const norm=a=>a.map(x=>x/sum(a)),dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
const clock=()=>new Date(Date.now()+18000000).toISOString().slice(0,10);
function parse(buffer,name,ym,meta){
 const suffix='.prate.'+ym+'.ENSMEAN.anom.nc';
 assert(name.endsWith(suffix)&&/^20\d\d0[5-8]$/.test(ym),'Select monthly anomaly files for a single May–August issue.');
 const id=name.slice(0,-suffix.length);
 assert(Object.hasOwn(meta.groups,id)&&meta.groups[id]!=='aggregate','Use individual model means. Unrecognized file or NMME aggregate.');
 const a=new DataView(buffer);
 const F=k=>a.getFloat32(k,false);
 const base=a.byteLength-9*181*360*4, origin=base-4*(360+181+9+1);
 assert(origin>=500&&origin<5000&&a.getUint32(0)===0x43444601,'Unexpected NetCDF header, length or lead count.');
 const h=new TextDecoder().decode(new Uint8Array(buffer,0,origin));
 assert(h.includes(id+' prate '+ym+' ensemble mean anomaly')&&h.includes('mm/s')&&h.includes('fcst'),'Check model, units and issue.');
 const date=h.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (May|Jun|Jul|Aug) +(\d{1,2}) \d\d:\d\d:\d\d (20\d\d)/);
 const year=Number(ym.slice(0,4)),month=Number(ym.slice(-2)),ref=(year-1960)*12+month-1;
 assert(date&&date[3]==year&&['May','Jun','Jul','Aug'][month-5]===date[1]&&+date[2]>=1&&+date[2]<=new Date(Date.UTC(year,month,0)).getUTCDate(),'Creation date mismatch.');
 for(let i=0;i<360;i++)assert(F(origin+4*i)===i,'Unexpected longitudes.');
 for(let i=0;i<181;i++)assert(F(origin+4*(360+i))===90-i,'Unexpected latitudes.');
 for(let j=0;j<9;j++)assert(F(base-40+4*j)===ref+j,'Wrong target date.');
 assert(F(base-4)===ref,'Wrong initial date.');
 const days=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 const at=(y,x)=>F(base+4*(181*360+y*360+x))*86400*days;
 let max=0;
 for(let y=52;y<82;y++)for(let x=55;x<96;x++)max=Math.max(max,Math.abs(at(y,x)));
 assert(max>.003&&max<86400*days*.001,'Unusable grid or missing data.');
 const point={};
 for(const {site,lat,lon}of meta.sites){
   const i=Math.floor(90-lat),j=Math.floor(lon),u=lon-j,v=90-lat-i;
   point[site]=(1-v)*((1-u)*at(i,j)+u*at(i,j+1))+v*((1-u)*at(i+1,j)+u*at(i+1,j+1));
 }
 const area={};
 for(const [k,[s,n,w,e]]of Object.entries(meta.boxes)){
   const vals=[];
   for(let y=n;y>=s;y--)for(let x=w;x<=e;x++)vals.push(at(90-y,x));
   area[k]=mean(vals);
 }
 return {id,group:meta.groups[id],point,area,day:Number(date[2])};
}
function batch(csv,ym,meta){
 const lines=csv.replace(/^\uFEFF/,'').replace(/\r/g,'').trimEnd().split('\n');
 const header='issued_pkt,target,site,low,high,main_below,main_near,main_above,main_mm,trial_below,trial_near,trial_above,trial_mm,v29_below,v29_near,v29_above,v29_mm,era5_mm';
 assert(lines.shift()===header&&lines.length===18,'Use the original 18-site TMD 2.9 CSV.');
 const rows={},mo=+ym.slice(-2)+1,target=ym.slice(0,4)+'-0'+mo;
 let date=null;
 for(const line of lines){
   const cells=line.split(','),day=cells[0],site=Number(cells[2]),s=meta.sites.find(v=>v.site===site);
   assert(cells.length===18&&cells[17]===''&&cells[1]===target,'Use an unverified forecast for the matching target.');
   assert(s&&!Object.hasOwn(rows,site)&&cells[2]===String(site),'Unknown or duplicate station.');
   assert(/^20\d\d-0[5-8]-\d\d$/.test(day)&&day.replaceAll('-','').slice(0,6)===ym&&new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day&&(!date||day===date),'Issue dates must match.');
   date=day;
   const v=cells.map(Number);
   assert(cells.slice(3,17).every(x=>x.trim()&&Number.isFinite(Number(x))),'Blank or invalid number.');
   assert(s.month[mo].cuts.every((q,k)=>Math.abs(q-v[k+3])<1e-7),'Station cutoffs changed.');
   for(const j of [5,9,13]){
    const p=v.slice(j,j+3);
    assert(p.every(x=>x>=0&&x<=1)&&Math.abs(sum(p)-1)<1e-7&&v[j+3]>=0&&v[j+3]<1e5,'Invalid probability or rainfall.');
   }
   rows[site]={p:norm(v.slice(5,8)),q:norm(v.slice(13,16)),mm:v[8]};
 }
 return {date,rows};
}
function predict(grids,meta,mo,prior){
 const grp=[...new Set(grids.map(g=>g.group))].sort();
 assert(grp.length>=4&&new Set(grids.map(g=>g.id)).size===grids.length,'Use at least four model groups with no duplicate files.');
 const clip=x=>Math.max(-2,Math.min(2,x));
 const by=grp.map(group=>grids.filter(x=>x.group===group));
 return meta.sites.map(s=>{
   const ref=s.month[mo],p0=ref.prior;
   const keys=[s.region,'south','north','sea','bay','gujarat','rajasthan'];
   const [point,prov,sou,nor,sea,bay,guj,raj]=[12+.22*ref.norm,18,16,16,20,30,24,22].map((scale,k)=>by.map(g=>clip(mean(g.map(r=>k?r.area[keys[k-1]]:r.point[s.site]))/scale)));
   const z=Math.min(1,Math.max(0,(34-s.lat)/8)),a=point.map((v,i)=>(v+prov[i])/2),
    zone=sou.map((v,i)=>z*v+(1-z)*nor[i]),route=sea.map((v,i)=>(1-z)*(.5*nor[i]+.5*raj[i])+z*(v+guj[i]+raj[i])/3),
    c=median(sou.map((v,i)=>(v-nor[i])*(z-.5))),mag=median(a),q=median(zone),r=median(route),b=median(bay);
   const share=fn=>a.filter(fn).length/a.length, w=share(v=>v>0),d=share(v=>v<0);
   const x=[
    [1,-mag,-q,-r,-c,d-w,share((v,i)=>v<0&&zone[i]<0),Math.max(0,-q)*Math.max(0,-mag),-median(sea)],
    [1,Math.abs(mag),Math.abs(q),Math.abs(r),stdev(a),stdev(route),Math.abs(w-d),Math.abs(q-mag),Math.abs(median(sou)-median(nor)),Math.max(0,-mag*q)],
    [1,mag,q,r,c,w-d,share((v,i)=>v>0&&route[i]>0),Math.max(0,r)*Math.max(0,b),b,median(sea)]
   ];
   const raw=norm(p0.map((h,i)=>{const v=h*Math.exp(dot(x[i],meta.fit.coef[i]));return v/(1-h+v)}));
   assert(raw.every(Number.isFinite),'Model input invalid.');
   let o={site:s.site,place:s.place,raw,rawMM:dot(raw,ref.means)};
   if(prior){
    const v=prior.rows[s.site],mix=raw.map((t,i)=>.50*v.p[i]+.25*v.q[i]+.25*t),k=top(mix);
    const keep=k!==top(v.p)&&!(k===top(v.q)&&k===top(raw));
    Object.assign(o,{main:v.p,v29:v.q,prob:keep?v.p:mix,mm:keep?v.mm:dot(mix,ref.means)});
   }
   return o;
 });
}
return {clock,parse,batch,predict,top};
})();
if(typeof module!=='undefined')module.exports=Trial291;
