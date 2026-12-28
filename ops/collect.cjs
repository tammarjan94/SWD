// Run daily in a private checkout. No credentials, publication or remote writes.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),A=root+'/android/app/assets',P=root+'/web/public';
const R=require(A+'/region.js'),I=require(A+'/issues.js'),s=require(A+'/sindh.json');
const {areas}=I.geometry(require(A+'/annual.json'),require(A+'/zones.json'),s);
const day=I.today(),archive=path.join(__dirname,'archive','2027');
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
function records(){return fs.readdirSync(archive).filter(n=>n.endsWith('.json')&&n!=='initial.json').sort().map(n=>{
 const r=I.validate(read(path.join(archive,n)),s.province);
 if(n!==I.uid(r)+'.json')throw Error('Record identity mismatch');
 return r;
}).sort((a,b)=>a.issued.localeCompare(b.issued))}
function emit(){
 const all=records();
 const target=P+'/bulletin.json';
 if(fs.existsSync(target))for(const old of read(target).records){
  if(!all.some(row=>JSON.stringify(old)===JSON.stringify(row)))throw Error('Missing archived issue');
 }
 const file=target+'.tmp';
 fs.writeFileSync(file,JSON.stringify({schema:1,records:all})+'\n');fs.renameSync(file,target);
 console.log('Checked',day,'PKT. Updates:',all.length);
}
async function accept(buf,m,allowApril){
 const q=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length);
 const r=await I.fromGrid(q,m,areas,R.grid);
 add(r);
 if(m===4&&day<'2027-04-01'){const name=path.join(archive,r.sha256+'.march');if(!fs.existsSync(name))fs.writeFileSync(name,buf,{flag:'wx'});if(digest(fs.readFileSync(name))!==r.sha256)throw Error('March grid mismatch')}
 if(allowApril&&m===4&&day>='2027-04-01'){
  if(day==='2027-04-01'||records().some(t=>t.kind==='april'&&t.sha256===r.sha256))
   add(await I.fromGrid(q,m,areas,R.grid,true));
  else console.log('No dated March intake for the 1 April issue. No backdating.');
 }
}
async function main(){
 const [cmd='check',arg]=process.argv.slice(2);
 // Store an independent snapshot of the original and both derived calendars.
 const start={kind:'initial',year:2027,issued:'2026-12-07',cutoff:'2026-12-07',method:'December calendar',areas:I.ids.map(i=>areas[i])};
 keep('initial.json',JSON.stringify(start)+'\n');
 if(cmd==='bootstrap'){
  await accept(fs.readFileSync(root+'/android/region/checks/NMME.prate.202612.ENSMEAN.anom.nc'),1,false);
  const bundled=JSON.stringify({schema:1,records:records().filter(r=>r.m===1)})+'\n';
  for(const target of [A,P]){
   const filename=target+'/issued.json';
   if(!fs.existsSync(filename))fs.writeFileSync(filename,bundled,{flag:'wx'});
   else if(fs.readFileSync(filename,'utf8')!==bundled)throw Error('Bundled issue conflict');
  }
 }else if(cmd==='daily'){
  for(let m=1;m<=12;m++){
   const key=I.cycle(m),now=day.replaceAll('-','').slice(0,6);
   if(key>now)continue;
   // Recheck the open cycle for corrected files. Preserve every distinct vintage.
   if(key<now&&records().some(r=>r.m===m))continue;
   try{
    const url='https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+key+'0800/NMME.prate.'+key+'.ENSMEAN.anom.nc';
    const res=await fetch(url,{signal:AbortSignal.timeout(45000),redirect:'error'});
    if(!res.ok)throw Error('NOAA '+res.status);
    const buf=Buffer.from(await res.arrayBuffer());
    await accept(buf,m,false);
   }catch(e){console.warn('Missing verified NMME cycle',key,e.message);process.exitCode=2}
  }
  if(day==='2027-04-01'&&!records().some(r=>r.kind==='april')){
   // The lead fields must match a run actually ingested by the March cutoff.
   const previous=records().filter(r=>r.m===4).at(-1);
   if(previous&&fs.existsSync(archive+'/'+previous.sha256+'.march')){
    await accept(fs.readFileSync(archive+'/'+previous.sha256+'.march'),4,true);
   }else{console.warn('Missing archived March grid. Initial issue retained.');process.exitCode=2}
  }
  if(day>='2027-05-01'&&!records().some(r=>r.kind==='may')){
   if(day==='2027-05-01'&&arg)final(arg);
   else{console.warn('Missing reviewed April R5.3 packet. No final issued.');process.exitCode=2}
  }
 }else if(cmd==='may')final(arg);
 else if(cmd!=='check')throw Error('Use check, bootstrap, daily [April.json] or may April.json');
 emit();
}
function final(file){
 if(day!=='2027-05-01')throw Error('May release is restricted to 1 May 2027 PKT');
 const data=fs.readFileSync(file),q=JSON.parse(data);
 if(q.year!==2027||q.method!=='R5.3'||q.reviewed!==true)throw Error('Reviewed R5.3 packet required');
 const entry={year:q.year,method:q.method,lastTrainingYear:q.lastTrainingYear,inputs:q.inputs,cutoff:q.cutoff,packet:q.packet,
  sha256:digest(data),kind:'may',issued:day};
 if(records().some(t=>t.kind==='may'&&I.uid(t)!==I.uid(entry)))throw Error('Final already recorded');
 add(entry);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
