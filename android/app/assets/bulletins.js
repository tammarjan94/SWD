'use strict';
// Never assign a tropical category from a model's instantaneous wind.
const Bulletins=(()=>{
 const H=3600000,F=Number.isFinite;
 const stages={L:'Low pressure area',LPA:'Low pressure area',LOW:'Low pressure area',WML:'Well-marked low',WMLP:'Well-marked low',WMLPA:'Well-marked low',
  D:'Depression',DD:'Deep depression',CS:'Cyclonic storm',SCS:'Severe cyclonic storm',VSCS:'Very severe cyclonic storm',
  ESCS:'Extremely severe cyclonic storm',SUCS:'Super cyclonic storm',SUPERCYCLONICSTORM:'Super cyclonic storm'};
 const short=c=>String(c||'').replace(/[^A-Za-z]/g,'').toUpperCase();
 function kind(s){
  const c=short(s);
  return stages[c]||Object.values(stages).find(v=>short(v)===c)||'Unclassified';
 }
 const number=x=>x!=null&&String(x).trim()!==''&&F(+x)?+x:null;
 const date=(y,m,d,h,n)=>{
  const t=Date.UTC(y,m-1,d,h,n),v=new Date(t);
  return v.getUTCFullYear()===y&&v.getUTCMonth()===m-1&&v.getUTCDate()===d&&v.getUTCHours()===h&&v.getUTCMinutes()===n?t:NaN;
 };
 function parsed(s){
  const m=String(s||'').match(/^(\d\d?)[./-](\d\d?)[./-](\d{2}|\d{4})[\/\s]+(\d\d):?(\d\d)(?:\s*(?:UTC|Z))?$/i);
  return m?date(+m[3]+(m[3].length===2?2000:0),+m[2],+m[1],+m[4],+m[5]):NaN;
 }
 const fresh=(now,at,age)=>F(at)&&at<=now+10*60000&&now-at<=age*H;
 function track(office,name,points,now,final=false){
  if(!points.length||!fresh(now,points[0].at,15))return null;
  const ok=[];
  for(const p of points){
   if(!F(p.lat)||!F(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180||!F(p.at)||p.at-points[0].at>120*H)break;
   if(ok.length){
    const a=ok[ok.length-1],movement=Synoptic.movement(a,p);
    if(!movement||movement.speed>145||p.at-a.at>24*H)break;
   }
   ok.push({...p,office,kt:F(p.kt)&&p.kt>0&&p.kt<=250?p.kt:null});
  }
  if(!ok.length)return null;
  return {office,name:String(name||'').slice(0,38),path:ok,final,at:ok[0].at};
 }
 function india(raw,file,now){
  const suffix=file.match(/_(\d{2})_(\d{2})_(\d{2})_(\d{2})(\d{2})_/);
  const base=suffix?date(2000+ +suffix[3],+suffix[2],+suffix[1],+suffix[4],+suffix[5]):NaN;
  if(!Array.isArray(raw?.features))return [];
  const groups=new Map();
  for(const f of raw.features){
   const p=f?.properties,c=f?.geometry?.coordinates;
   if(!p||f.geometry?.type!=='Point'||!Array.isArray(c))continue;
   const hour=number(p.Hour),stamp=parsed(p['Date/Time']);
   if(!F(hour)||hour<0||hour>120||!Number.isInteger(hour))continue;
   const at=F(base)?base+hour*H:stamp;
   if(!F(at)||F(stamp)&&Math.abs(at-stamp)>60000)continue;
   const stage=kind(p.Category);
   const init=at-hour*H;
   if(!groups.has(init))groups.set(init,{points:[],name:''});
   const group=groups.get(init);
   const rawName=String(p.CYCLONE_NAME||'').trim();
   if(!hour&&rawName&&!stages[short(rawName)]&&short(rawName)!==short(stage))group.name=rawName;
   group.points.push({hour,at,stage,lon:number(c[0]),lat:number(c[1]),kt:number(p['MSW (kt)'])});
  }
  let out=[];
  for(const group of groups.values()){
   const points=group.points.sort((a,b)=>a.hour-b.hour);
   if(!points.length||points[0].hour!==0||points.filter(p=>!p.hour).length!==1)continue;
   const item=track('IMD',group.name,points,now);
   if(item)out.push(item);
  }
  return out;
 }
 function warning(raw,now){
  const header=raw.match(/^(\d{4})(\d{2})(\d{2})(\d{2})\s+(\d{2}[A-Z])\s+(\S+)/m);
  if(!header)return null;
  const at=date(+header[1],+header[2],+header[3],+header[4],0);
  const title=raw.match(/SUBJ:\s*(?:(?:SUPER )?TYPHOON|TROPICAL (?:CYCLONE|STORM|DEPRESSION)|HURRICANE)/i);
  const stage=title?title[0].replace(/^SUBJ:\s*/i,'').toLowerCase().replace(/^./,v=>v.toUpperCase()):'Tropical system';
  const name=header[5].toUpperCase(),id=header[6].toUpperCase();
  const points=[];
  for(const m of raw.matchAll(/^T(\d{3})\s+(\d{1,3})([NS])\s+(\d{1,4})([EW])\s+(\d{2,3})\b/gm)){
   const h=+m[1];
   const note=raw.match(new RegExp('(?:^|\\s)'+m[1]+'HR\\s+(DISSIPATED|DISSIPATING|BECOMING EXTRATROPICAL|EXTRATROPICAL)','im'));
   points.push({at:at+h*H,lat:(m[3]==='S'?-1:1)*m[2]/10,lon:(m[5]==='W'?-1:1)*m[4]/10,kt:+m[6],
    stage:h?'Forecast intensity':stage,note:note?note[1].toLowerCase():''});
  }
  if(points[0]?.at!==at)return null;
  return track('JTWC',name+(id===name?'':' · '+id),points,now,/FINAL WARNING/i.test(raw));
 }
 function bulletinFiles(text,now){
  const t=Date.parse(text.match(/<pubDate>([^<]+)<\/pubDate>/i)?.[1]);
  if(!fresh(now,t,12))throw Error('Feed date unavailable');
  return [...new Set(Array.from(text.matchAll(/\/products\/((?:io|wp|sh|ep|cp)\d{4})\.tcw\b/ig),m=>m[1].toLowerCase()))].slice(0,10);
 }
 async function readIndia(signal){
  let file='';
  try{
   const idx=await Weather.net('india',{view:'list'},signal);
   if(Array.isArray(idx)&&idx.length===0)return [];
   file=String(idx.fpoint||'').replace(/^(?:https:\/\/dss\.imd\.gov\.in)?\/?dwr_img\/GIS\//i,'').replace(/^\.\//,'');
   if(!file&&Object.keys(idx).length===0)return [];
  }catch(e){if(signal.aborted)throw e}
  if(!/^Cyclone\/[A-Za-z0-9_ /.-]+\.geojson$/i.test(file)||file.includes('..'))file='Cyclone/bcyclone_point.geojson';
  const reply=await Weather.net('india',{file},signal);
  const tracks=india(reply,file,Date.now());
  if(!tracks.length&&reply?.features?.length)throw Error('Outdated track');
  return tracks;
 }
 async function readJTWC(signal){
  const xml=await Weather.net('jtwc',{view:'list'},signal,'xml');
  const files=bulletinFiles(xml,Date.now());
  const items=await Promise.all(files.map(async file=>{
   try{return warning(await Weather.net('jtwc',{file},signal,'xml'),Date.now())}catch(e){return null}
  }));
  if(files.length&&!items.some(Boolean))throw Error('No recent bulletins');
  return items.filter(Boolean);
 }
 // Only display timed agency points. A line between them never creates a new warning position.
 function current(t,at,isInitial){
  if(isInitial)return t.path[0];
  return t.path.reduce((near,p)=>Math.abs(p.at-at)<=3*H&&(!near||Math.abs(near.at-at)>Math.abs(p.at-at))?p:near,null);
 }
 async function load(signal){
  const both=await Promise.all([readIndia(signal).catch(()=>null),readJTWC(signal).catch(()=>null)]);
  return {imd:both[0],jtwc:both[1],all:both.flatMap(v=>v||[])};
 }
 return {kind,india,warning,bulletinFiles,load,current};
})();
