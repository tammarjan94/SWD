'use strict';
// Read-only release check. No archive writes, model fitting, credentials or publishing.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const assets = root+'/android/app/assets/';
const I = require(assets+'issues.js');
const R = require(assets+'region.js');
const sindh = require(assets+'sindh.json');
const {areas} = I.geometry(require(assets+'annual.json'),require(assets+'zones.json'),sindh);
const bulletin = require(root+'/web/public/bulletin.json');
const site = 'https://tammarjan94.github.io/SWD/';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const check = (ok,why) => { if(!ok) throw Error(why); };

async function download(url,max) {
  const response = await fetch(url,{signal:AbortSignal.timeout(45000),redirect:'manual',cache:'no-store'});
  const type = (response.headers.get('content-type')||'').split(';')[0].toLowerCase();
  if(response.status!==200) {
    await response.body?.cancel();
    throw Error('HTTP '+response.status);
  }
  const chunks=[];
  let size=0;
  for await (const chunk of response.body) {
    size+=chunk.length;
    check(size<=max,'Response exceeds the client size limit');
    chunks.push(chunk);
  }
  return {bytes:Buffer.concat(chunks),type};
}

async function provider() {
  const latest = bulletin.records.filter(x=>x.kind==='month').sort((a,b)=>a.issued.localeCompare(b.issued)).at(-1);
  check(latest,'No archived monthly issue');
  I.validate(latest,sindh.province);
  const {cycle,year,m}=latest;
  const name='NMME.prate.'+cycle+'.ENSMEAN.anom.nc';
  const {bytes}=await download('https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+cycle+'0800/'+name,4400000);
  const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length);
  const record=await I.fromGrid(buffer,m,areas,R.grid,false,year);
  I.validate(record,sindh.province);
  console.log('NOAA',cycle,bytes.length,'bytes, source date',record.cutoff,'SHA-256',sha(bytes));
  check(record.sha256===latest.sha256,'Provider revision differs from the archived source. Review before use.');
  check(record.values.length===27&&record.values.every((v,i)=>v===latest.values[i]),'Regional values differ');
  check(I.uid(record)===I.uid(latest),'Issue identifiers differ');
  return 'All 27 grid values and the archived source match, including the eight Sindh selections.';
}

async function homepage() {
  const {bytes,type}=await download(site,1500000);
  const html=bytes.toString('utf8');
  check(type==='text/html','Expected HTML');
  const brand=html.match(/<title>\s*(SWD|TMD)\b/i)?.[1];
  check(brand,'No recognised app title');
  const issues=/src=["']\/?issues\.js/.test(html);
  console.log('GitHub Pages HTTP 200, brand',brand,'issue script present',issues);
  check(brand==='SWD'&&issues,'Current SWD issue client was not detected');
  return 'SWD issue client detected.';
}

async function feed() {
  const climate=readFileSync(root+'/android/app/Climate.java','utf8');
  check(climate.includes('SITE="'+site+'"')&&climate.includes('SITE+"bulletin.json"'),'Android destination differs');
  const {bytes,type}=await download(site+'bulletin.json',4400000);
  console.log('Bulletin HTTP 200, type',type,'bytes',bytes.length);
  let received;
  try {received=JSON.parse(bytes.toString('utf8'))}catch{throw Error('Response is not JSON')}
  check(received?.schema===1&&Array.isArray(received.records)&&received.records.length<=200,'Invalid feed format');
  for (const row of received.records) I.validate(row,sindh.province);
  check(new Set(received.records.map(I.uid)).size===received.records.length,'Duplicate issue');
  for (const expected of bulletin.records){
    assert.deepEqual(received.records.find(r=>I.uid(r)===I.uid(expected)),expected,'An original issue changed or disappeared');
  }
  const qr=await download(site+'TMD-QR.png',100000);
  assert.deepEqual(qr.bytes,readFileSync(assets+'qr.png'),'QR differs between Android and Pages');
  check(readFileSync(assets+'main.js','utf8').includes(site),'Android sharing text differs');
  return received.records.length+' hosted issues checked. Android feed and QR match the public site.';
}

async function main(){
  console.log('SWD live check',I.today(),'PKT. Read only.');
  const checks=[['Provider',provider],['Website',homepage],['Bulletin',feed]];
  await Promise.all(checks.map(async ([name,task])=>{
    try {console.log('PASS',name,await task())}
    catch(e){console.log('NOT READY',name,e.cause?.code||e.message);process.exitCode=1}
  }));
}
if(require.main===module)main();
module.exports={provider,homepage,feed};
