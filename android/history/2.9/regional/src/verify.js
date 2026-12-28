'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const load=name=>JSON.parse(fs.readFileSync('data/'+name+'.json'));
const D={...Object.fromEntries(['ocean','boxes','regions','observed','fits','groupfit','guidance','spread'].map(k=>[k,load(k)])),members:load('member-monthly')};
const E=require('./engine.js')(D),I=require('./issue.js');
const close=(a,b,tol=0.000001)=>assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<tol,a+' versus '+b);
const bridge=fs.readFileSync('results/Area-291.csv','utf8').trim().split(/\r?\n/).slice(1).map(r=>r.split(','));
let n=0,g=0;
for(const mode in E.options)for(let y=2021;y<=2027;y++)if(y<2027||['dec','early'].includes(mode))for(const m of E.options[mode])for(let i=0;i<24;i++){
 const p=E.predict(mode,y,m,i);n++;
 assert(p.through<=2024&&p.through<y);close(E.sum(p.prob),1);assert(p.cm.h>=p.cm.l&&p.k===E.top(p.prob));
 close(E.sum(p.factors.map(q=>q.val)),p.logits[p.k]-p.logits[p.second]);
 if(mode==='multi'){
  const a=bridge[g++];assert(a[3]===D.regions[i].name&&+a[8]===p.k&&Number(a[0])===y&&m===+a[1]);
  p.prob.forEach((v,j)=>close(v,+a[5+j],1e-10));
 }
 if(y<2027)for(const k of E.refNames){const a=E.truth(k,i,p.ms,y);assert(Number.isFinite(a.mm)&&a.k>=0&&a.k<=2)}
 else assert(!E.truth('GPCC',i,p.ms,y));
}
assert(n===1968&&g===576);
console.log(n,'complete cases including 96 forecasts for 2027. Reconciled every factor margin.',g,'monthly group predictions agree with Python 2.9.1 to 1e-10.');
const orig=E.predict('dec',2027,0,0).prob;
for(const k of E.refNames)for(let i=160;i<D.observed[k].length;i++)D.observed[k][i].fill(987654);
assert.deepStrictEqual(orig,require('./engine.js')(D).predict('dec',2027,0,0).prob);
console.log('Post-2020 reference replacement leaves forecast unchanged with locked weights.');
async function test(){
 const dirs=process.argv.slice(2);if(!dirs.length)return;
 const f=name=>{let p=dirs.map(d=>path.join(d,name)).find(f=>fs.existsSync(f));assert(p,name);return new File([fs.readFileSync(p)],name)};
 let a=0,b=0;
 for(const [k,iss]of Object.entries(D.guidance)){
  if(+k.slice(0,4)+Number(k.endsWith('12'))<2021)continue;
  let names=['prate','tmp2m','tmpsfc'];if(Object.values(iss.fc)[0].z)names.push('z200');
  const files=names.map(x=>f('NMME.'+x+'.'+k+'.ENSMEAN.anom.nc'));
  const x=await I(files,D);assert(x.key===k&&x.issue.date===iss.date,k);
  for(const mode of x.modes)for(const m of (mode==='early'?[6,7,8]:mode==='roll'?[x.month]:[0]))for(const r of D.regions){
   const exp=E.features(iss,mode,m,r.id),out=E.features(x.issue,mode,m,r.id);
   close(exp.r,out.r);close(exp.t,out.t);
   for(const j of Object.keys(exp.s))close(exp.s[j],out.s[j]);
   if(iss.spring)close(exp.spring,out.spring);
   if(exp.z)exp.z.forEach((v,j)=>close(v,out.z[j]));
   if(x.year>2020){
    const p=E.predict(mode,x.year,m,r.id,x.issue),u=E.predict(mode,x.year,m,r.id);
    assert(p.k===u.k);p.prob.forEach((v,j)=>close(v,u.prob[j]));a++;
   }
  }
  if(k==='202612'){
   await assert.rejects(I(files.slice(0,2),D));await assert.rejects(I([...files,files[0]],D));
   const blank=new Uint8Array(await files[0].arrayBuffer());blank.fill(0,blank.length-12*181*360*4);
   await assert.rejects(I([new File([blank],files[0].name),...files.slice(1)],D));
   await assert.rejects(I([...files.slice(1),f('NMME.prate.202512.ENSMEAN.anom.nc')],D));
  }
 }
 for(const [k,iss]of Object.entries(D.members)){
  if(k.slice(0,4)<'2021')continue;
  const ym=k.slice(0,4)+'0'+(+k.slice(-1)-1),files=Object.keys(iss).map(id=>f(id+'.prate.'+ym+'.ENSMEAN.anom.nc'));
  const x=await I.families(files,D);
  for(const r of D.regions){
   const p=E.predict('multi',x.year,x.month,r.id,x.issue),u=E.predict('multi',x.year,x.month,r.id);
   assert(p.k===u.k);p.prob.forEach((v,j)=>close(v,u.prob[j]));b++;
  }
  await assert.rejects(I.families(files.slice(0,2),D));
 }
 console.log('Browser parsers vs archived outputs',a,'aggregate,',b,'model-group. Missing fields, duplicate, mixed dates, blank rain and too few families rejected.');
}
test().catch(e=>{console.error(e);process.exitCode=1});
