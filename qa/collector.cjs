'use strict';
// Exercise the real CLI in a private, disposable copy. Nothing uses the live feed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '..');
const assets = 'android/app/assets/';
const fixture = 'android/region/checks/NMME.prate.202612.ENSMEAN.anom.nc';
const sha = b => createHash('sha256').update(b).digest('hex');
const read = name => JSON.parse(fs.readFileSync(name));
const bundled = read(path.join(root, assets, 'issued.json')).records[0];
const grid = fs.readFileSync(path.join(root, fixture));
const I = require(path.join(root, assets, 'issues.js'));

// Shift the supplied NetCDF clock and lead indices, retaining the original grid
// geometry. These are test values. Only the unmodified December file is real.
function synthetic(key, day = 7, hour = 9) {
  const data = Buffer.from(grid);
  const date = new Date(Date.UTC(+key.slice(0,4), +key.slice(4)-1, day, hour));
  const stamp = date.toUTCString().split(' ');
  const creation = [stamp[0].slice(0,3),stamp[2],String(day).padStart(2),stamp[4],stamp[3]].join(' ');
  assert.equal(creation.length, 24);
  data.write(creation, data.indexOf('Mon Dec  7 19:18:06 2026'), 'ascii');
  data.write(key, data.indexOf('NMME prate 202612') + 'NMME prate '.length, 'ascii');
  const start = data.length - 4*360*181*12;
  const ref = 12*(date.getUTCFullYear()-1960)+date.getUTCMonth();
  for (let n=0; n<12; n++) data.writeFloatBE(ref+n, start-4*(13-n));
  data.writeFloatBE(ref, start-4);
  return data;
}

function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swd-collector-'));
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  const file = name => path.join(dir, name);
  for (const name of ['ops/collect.cjs', fixture, 'ops/archive/2027/initial.json', 'ops/archive/2027/'+I.uid(bundled)+'.json',
    ...['region.js','issues.js','frozen.js','annual.json','zones.json','sindh.json','frozen.json','issued.json'].map(x=>assets+x)]) {
    fs.mkdirSync(path.dirname(file(name)), {recursive:true});
    fs.copyFileSync(path.join(root,name), file(name));
  }
  // Keep a fixed starting point even as the operational archive grows.
  fs.mkdirSync(file('web/public'),{recursive:true});
  fs.writeFileSync(file('web/public/bulletin.json'),JSON.stringify({schema:1,records:[bundled]})+'\n');
  fs.writeFileSync(file('fixture.cjs'),`
    const fs=require('node:fs');
    Date.now=()=>Date.parse(process.env.CLOCK);
    global.fetch=async(url, options)=>{
      const key=url.split('/').at(-1).split('.')[2];
      if(!/^20[0-9]{4}$/.test(key)||url!=='https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+key+'0800/NMME.prate.'+key+'.ENSMEAN.anom.nc'||options.redirect!=='error')
        throw Error('Unexpected request');
      fs.appendFileSync('requests',key+'\\n');
      return fs.existsSync(key)?new Response(fs.readFileSync(key)):new Response(null,{status:404});
    };
  `);
  function run(day, cmd='daily', input, code=0) {
    fs.writeFileSync(file('requests'),'');
    const args = ['--require','./fixture.cjs','ops/collect.cjs',cmd];
    if (input) {
      fs.writeFileSync(file('review.json'),JSON.stringify(input));
      args.push('review.json');
    }
    const result = spawnSync(process.execPath,args,{cwd:dir,encoding:'utf8',timeout:20000,
      env:{...process.env,TZ:'UTC',CLOCK:day.length===10?day+'T07:00:00+05:00':day}});
    if(result.error) throw result.error;
    assert.equal(result.status,code,day+' '+cmd+'\n'+result.stdout+result.stderr);
    return {out:result.stdout+result.stderr,requests:fs.readFileSync(file('requests'),'utf8').trim().split('\n').filter(Boolean)};
  }
  function supply(key,data=synthetic(key)){fs.writeFileSync(file(key),data)}
  const feed = () => read(file('web/public/bulletin.json')).records;
  const archive = name => file('ops/archive/2027/'+name);
  const snapshot = () => Object.fromEntries(fs.readdirSync(archive('')).sort().map(n=>[n,sha(fs.readFileSync(archive(n)))]));
  return {file,run,supply,feed,archive,snapshot};
}

test('Bundled grid, daily refresh and retry leave the January issue unchanged',t=>{
  const {run,feed,snapshot,supply}=sandbox(t);
  const before=snapshot();
  assert.equal(sha(grid),bundled.sha256);
  supply('202612',grid);
  run('2026-12-29','bootstrap');
  assert.deepEqual(run('2026-12-29').requests,['202612']);
  run('2026-12-30');
  assert.deepEqual(feed(),[bundled]);
  assert.deepEqual(snapshot(),before);
});

test('Missing, corrupt, mismatched or future inputs retain the last feed',t=>{
  const {run,supply,snapshot,feed}=sandbox(t);
  const before=snapshot();
  for(const data of [null,grid.subarray(0,400),grid,synthetic('202701',20)]) {
    if(data) supply('202701',data);
    const r=run('2027-01-10','daily',null,2);
    assert.deepEqual(r.requests,['202701']);
    assert.match(r.out,/Missing verified NMME cycle 202701/);
    assert.deepEqual(snapshot(),before);
    assert.deepEqual(feed(),[bundled]);
  }
});

test('New monthly grids and corrections are retained without rewriting previous issues',t=>{
  const {run,supply,feed,snapshot}=sandbox(t);
  const before=snapshot();
  for(const day of [7,8,8]) {
    supply('202701',synthetic('202701',day));
    run('2027-01-09');
  }
  assert.deepEqual(feed().map(r=>r.issued),['2026-12-07','2027-01-07','2027-01-08']);
  assert.equal(feed()[1].m,2);
  assert.equal(feed()[1].values.length,27);
  for(const [k,h] of Object.entries(before))assert.equal(snapshot()[k],h);
});

function throughMarch(t) {
  const ctx=sandbox(t);
  for(const key of ['202701','202702','202703']) ctx.supply(key);
  ctx.run('2027-03-31');
  const march=ctx.feed().find(r=>r.m===4);
  const raw=ctx.archive(march.sha256+'.march');
  assert.equal(sha(fs.readFileSync(raw)),march.sha256);
  return {...ctx,march,raw};
}

test('1 April starts at midnight PKT and uses only the archived March leads',t=>{
  const {run,feed,march}=throughMarch(t);
  run('2027-03-31T18:59:59Z');
  assert.ok(!feed().some(r=>r.kind==='april'));
  // No new April NOAA file yet. This must not prevent a valid named issue.
  run('2027-03-31T19:00:00Z','daily',null,2);
  run('2027-04-01','daily',null,2);
  const rows=feed().filter(r=>r.kind==='april');
  assert.equal(rows.length,1);
  assert.equal(rows[0].issued,'2027-04-01');
  assert.equal(rows[0].sha256,march.sha256);
  assert.deepEqual(Object.keys(rows[0].fields),['6','7','8','9']);
});

test('A March file first seen in April cannot be backdated',t=>{
  const {run,supply,feed}=sandbox(t);
  for(const key of ['202701','202702','202703','202704'])supply(key);
  run('2027-04-01','daily',null,2);
  run('2027-04-08');
  assert.ok(feed().some(r=>r.m===4));
  assert.ok(!feed().some(r=>r.kind==='april'));
});

test('A changed March file cannot substitute for the archived source on 1 April',t=>{
  const {run,raw,feed}=throughMarch(t);
  const before=feed();
  fs.writeFileSync(raw,synthetic('202703',9));
  const result=run('2027-04-01','daily',null,2);
  assert.match(result.out,/Archived March grid checksum mismatch/);
  assert.deepEqual(feed(),before);
  assert.ok(!feed().some(r=>r.kind==='april'));
});

test('Missing and historical May packets never produce a final or a late issue',t=>{
  const {run,feed,supply}=throughMarch(t);
  run('2027-04-01','daily',null,2);
  supply('202704');
  run('2027-04-09');
  const packet=read(path.join(root,assets,'frozen.json'))['2026'];
  const review={packet,year:2027,lastTrainingYear:2026,reviewed:true,method:'R5.3',cutoff:'2027-04-30',
    inputs:{ocean:'2027-04-20',rain:'2027-04-22',land:'2027-04-24',parent:'2027-04-21'}};
  assert.match(run('2027-05-01','daily',null,2).out,/Missing reviewed April/);
  assert.match(run('2027-05-01','may',review,1).out,/Historical packet reused/);
  review.packet.regions[1].X[0][0]+=.02;
  run('2027-05-01','may',{...review,reviewed:false},1);
  run('2027-05-01','may',{...review,inputs:{...review.inputs,rain:'2027-05-01'}},1);
  assert.ok(!feed().some(r=>r.kind==='may'));
  assert.equal(feed().filter(r=>r.kind==='april').length,1);
  run('2027-05-01','daily',review,2);
  run('2027-05-01','may',review);
  assert.equal(feed().filter(r=>r.kind==='may').length,1);
  assert.match(run('2027-05-01','may',{...review,cutoff:'2027-04-29'},1).out,/Final already recorded/);
});

test('A missing final cannot be issued a day late',t=>{
  const {run,feed}=sandbox(t);
  assert.match(run('2027-05-02','may',{},1).out,/May release is restricted/);
  assert.ok(!feed().some(r=>r.kind==='may'));
});

test('A record copied into another year cannot duplicate a forecast',t=>{
  const {file,run,feed}=sandbox(t);
  fs.cpSync(file('ops/archive/2027'),file('ops/archive/2028'),{recursive:true});
  assert.match(run('2026-12-29','check',null,1).out,/Record identity mismatch/);
  assert.deepEqual(feed(),[bundled]);
});

test('December rollover requires review and reads the new grid once',t=>{
  const {run,feed,supply}=sandbox(t);
  const readAsset=name=>read(path.join(root,assets,name+'.json'));
  const {areas}=I.geometry(readAsset('annual'),readAsset('zones'),readAsset('sindh'));
  const review={year:2028,reviewed:true,years:areas[0].periods[0].years,
    counts:Object.fromEntries(I.ids.map(i=>[i,areas[i].periods.map(r=>r.counts)]))};
  supply('202712');
  run('2027-12-08','daily',null,1);
  assert.deepEqual(feed(),[bundled]);
  const first=run('2027-12-08','daily',review);
  assert.equal(feed().filter(r=>r.kind==='december').length,1);
  assert.equal(feed().filter(r=>r.year===2028&&r.m===1).length,1);
  assert.deepEqual(first.requests,['202712']);
  run('2027-12-09');
  assert.equal(feed().length,3);
});

test('Removing a previously published record cannot truncate the bulletin',t=>{
  const {run,archive,feed}=sandbox(t);
  fs.unlinkSync(archive(I.uid(bundled)+'.json'));
  assert.match(run('2026-12-30','check',null,1).out,/Missing archived issue/);
  assert.deepEqual(feed(),[bundled]);
});
