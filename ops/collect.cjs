// Run daily in a private checkout. No credentials, publication or remote writes.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),A=root+'/android/app/assets',P=root+'/web/public';
const R=require(A+'/region.js'),I=require(A+'/issues.js'),s=require(A+'/sindh.json');
const {areas}=I.geometry(require(A+'/annual.json'),require(A+'/zones.json'),s);
const day=I.today(),base=path.join(__dirname,'archive');
const year=Math.max(2027,Number(day.slice(0,4))+(day.slice(5,7)==='12'?1:0));
const archive=path.join(base,String(year));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
fs.mkdirSync(archive,{recursive:true});
function keep(name,text){
 const file=path.join(archive,name);
 if(fs.existsSync(file)){
  if(fs.readFileSync(file,'utf8')!==text)throw Error('Immutable record conflict: '+name);
  return;
 }
 fs.writeFileSync(file,text,{flag:'wx'});console.log('Archived',name);
}
function add(entry){
 I.validate(entry,s.province);
 keep(I.uid(entry)+'.json',JSON.stringify(entry)+'\n');
}
const read=name=>JSON.parse(fs.readFileSync(name,'utf8'));
function records(archivePath=archive){return fs.readdirSync(archivePath).filter(n=>n.endsWith('.json')&&n!=='initial.json').sort().map(n=>{
 const r=I.validate(read(path.join(archivePath,n)),s.province);
 if(String(r.year)!==path.basename(archivePath)||n!==I.uid(r)+'.json')throw Error('Record identity mismatch');
 return r;
}).sort((a,b)=>a.issued.localeCompare(b.issued))}
function emit(){
 const all=fs.readdirSync(base).filter(n=>/^20[0-9]{2}$/.test(n)).sort().flatMap(y=>records(path.join(base,y)));
 if(all.length>200)throw Error('Review feed retention before adding more issues');
 const target=P+'/bulletin.json';
 if(fs.existsSync(target))for(const old of read(target).records){
  if(!all.some(row=>JSON.stringify(old)===JSON.stringify(row)))throw Error('Missing archived issue');
 }
 const file=target+'.tmp';
 fs.writeFileSync(file,JSON.stringify({schema:1,records:all})+'\n');fs.renameSync(file,target);
 console.log('Checked',day,'PKT. Updates:',all.length);
}
async function accept(buf,m){
 const q=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length);
 const r=await I.fromGrid(q,m,areas,R.grid,false,year);
 add(r);
 if(m===4&&day<year+'-04-01'){
  const name=path.join(archive,r.sha256+'.march');
  if(!fs.existsSync(name))fs.writeFileSync(name,buf,{flag:'wx'});
  if(digest(fs.readFileSync(name))!==r.sha256)throw Error('March grid mismatch');
 }
}
async function april(){
 // Only the bytes accepted before the cutoff can supply the four monsoon leads.
 const previous=records().filter(r=>r.kind==='month'&&r.m===4).at(-1);
 const file=previous&&path.join(archive,previous.sha256+'.march');
 if(!file||!fs.existsSync(file))throw Error('Missing archived March grid');
 const buf=fs.readFileSync(file);
 if(digest(buf)!==previous.sha256)throw Error('Archived March grid checksum mismatch');
 const q=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length);
 const revision=await I.fromGrid(q,4,areas,R.grid,true,year);
 if(revision.cutoff!==previous.cutoff)throw Error('Archived March cutoff mismatch');
 add(revision);
}
async function retrieve(key){
    const url='https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+key+'0800/NMME.prate.'+key+'.ENSMEAN.anom.nc';
    const res=await fetch(url,{signal:AbortSignal.timeout(45000),redirect:'error'});
    if(!res.ok)throw Error('NOAA '+res.status);
    return Buffer.from(await res.arrayBuffer());
}
async function main(){
 const [cmd='check',arg]=process.argv.slice(2);
 // Store an independent snapshot of the original and both derived calendars.
 const start={kind:'initial',year:2027,issued:'2026-12-07',cutoff:'2026-12-07',method:'December calendar',areas:I.ids.map(i=>areas[i])};
 if(year===2027)keep('initial.json',JSON.stringify(start)+'\n');
 if(cmd==='bootstrap'&&year===2027){
  await accept(fs.readFileSync(root+'/android/region/checks/NMME.prate.202612.ENSMEAN.anom.nc'),1);
  const bundled=JSON.stringify({schema:1,records:records().filter(r=>r.m===1)})+'\n';
  for(const target of [A,P]){
   const filename=target+'/issued.json';
   if(!fs.existsSync(filename))fs.writeFileSync(filename,bundled,{flag:'wx'});
   else if(fs.readFileSync(filename,'utf8')!==bundled)throw Error('Bundled issue conflict');
  }
 }else if(cmd==='daily'){
  if(year>2027&&!records().some(r=>r.kind==='december')){
   if(!day.startsWith((year-1)+'-12-')||!arg)throw Error('Reviewed December analogue counts required. Previous issues remain available.');
   const review=fs.readFileSync(arg),baseline=JSON.parse(review);
   if(baseline.year!==year||baseline.reviewed!==true)throw Error('Missing December input review');
   const buf=await retrieve(I.cycle(1,year)),q=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length);
   const jan=await I.fromGrid(q,1,areas,R.grid,false,year);
   const fields=Object.fromEntries(Array.from({length:8},(_,j)=>[j+1,R.grid(q,1,areas,j+1,year)]));
   const dec={year,kind:'december',method:'December calendar',issued:day,cutoff:jan.cutoff,cycle:jan.cycle,
    counts:baseline.counts,years:baseline.years,fields,sha256:digest(Buffer.concat([buf,review]))};
   I.validate(dec,s.province);I.annual(areas,dec);add(dec);add(jan);
   // January is the only eligible month in December. Reuse this exact vintage.
   return emit();
  }
  for(let m=1;m<=12;m++){
   const key=I.cycle(m,year),now=day.replaceAll('-','').slice(0,6);
   if(key>now)continue;
   // Recheck the open cycle for corrected files. Preserve every distinct vintage.
   if(key<now&&records().some(r=>r.kind==='month'&&r.m===m))continue;
   try{
    const buf=await retrieve(key);
    await accept(buf,m);
   }catch(e){console.warn('Missing verified NMME cycle',key,e.message);process.exitCode=2}
  }
  if(day===year+'-04-01'&&!records().some(r=>r.kind==='april')){
   try{await april()}
   catch(e){console.warn(e.message+'. No April revision issued.');process.exitCode=2}
  }
  if(day>=year+'-05-01'&&!records().some(r=>r.kind==='may')){
   if(day===year+'-05-01'&&arg)final(arg);
   else{console.warn('Missing reviewed April R5.3 packet. No final issued.');process.exitCode=2}
  }
 }else if(cmd==='may')final(arg);
 else if(cmd!=='check')throw Error('Use check, bootstrap, daily [April.json] or may April.json');
 emit();
}
function final(file){
 if(day!==year+'-05-01')throw Error('May release is restricted to 1 May of the target year (PKT)');
 const data=fs.readFileSync(file),q=JSON.parse(data);
 if(q.year!==year||q.method!=='R5.3'||q.reviewed!==true)throw Error('Reviewed R5.3 packet required');
 const entry={year:q.year,method:q.method,lastTrainingYear:q.lastTrainingYear,inputs:q.inputs,cutoff:q.cutoff,packet:q.packet,
  sha256:digest(data),kind:'may',issued:day};
 if(Object.values(require(A+'/frozen.json')).some(prev=>I.six.every(i=>JSON.stringify(prev.regions[i].X)===JSON.stringify(q.packet.regions[i].X))))throw Error('Historical packet reused');
 if(records().some(t=>t.kind==='may'&&I.uid(t)!==I.uid(entry)))throw Error('Final already recorded');
 add(entry);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
