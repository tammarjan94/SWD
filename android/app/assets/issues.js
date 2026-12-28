'use strict';
// Data only. A bulletin never supplies executable code or verification observations.
const SWDIssues=(()=>{
 const ids=[0,2,1,24,4,25,5,26],six=[1,2,24,4,5,25],months=[6,7,8,9];
 const sum=a=>a.reduce((s,v)=>s+v,0);
 const model=()=>typeof Monsoon53!=='undefined'?Monsoon53:require('./frozen.js');
 const check=(ok,msg='Invalid issue')=>{if(!ok)throw Error(msg)};
 const today=()=>new Date(Date.now()+18000000).toISOString().slice(0,10);
 const pad=n=>String(n).padStart(2,'0');
 const cycle=(m,y=2027)=>m===1?(y-1)+'12':y+pad(m-1);
 const vector=(v,n,fn=Number.isFinite)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&fn(x));
 function geometry(base,zones,patch){
  const areas=base.concat(zones.extra),temperature=zones.temperature.slice();
  for(const row of patch.areas){areas[row.id]=row;temperature[row.id]=row.temperature}
  const districts=six.concat(26).flatMap(id=>areas[id].districts);
  check(districts.length===29&&new Set(districts).size===29,'District overlap');
  check(ids.every(i=>areas[i].id===i&&areas[i].periods.length===17&&vector(temperature[i],8)));
  check(Math.abs(sum(six.map(i=>patch.province.weights[i]))-1)<1e-10);
  return {areas,temperature};
 }
 function overall(book,y,province,shared){
  const pieces=six.map(i=>model().forecast(book,y,i,'gpcc',shared));
  check(pieces.every(Boolean),'Six original regions required');
  const values=[0,1,2,3,4].map(j=>sum(pieces.map((q,k)=>province.weights[six[k]]*q.values[j])));
  const v=province.history[y];
  return {values,phase:pieces[0].phase,lo:v?.lo,hi:v?.hi};
 }
 // Calendar method from Sindh-Backtest-2012-2026/src/issue.py, fixed Pacific prior.
 // The March cycle provides the four April-outlook leads, with separate total and monthly heads.
 function early(areas,id,p,fields,cycleMonth=3){
  const r=areas[id].periods[p],parent=areas[0].periods[p];
  const targets=({0:[1,2,3,4,5,6,7,8,9,10,11,12],13:[1,2],14:[3,4,5],15:months,16:[10,11]})[p]||[p];
  const known=targets.filter(m=>fields[m]);
  const depart=i=>sum(known.map(m=>fields[m][i]));
  const clip=(x,sd)=>Math.max(-2.5,Math.min(2.5,x/Math.max(5,sd)));
  const a=clip(depart(id),r.sd),b=clip(depart(0),parent.sd),x=.8*a+.2*b;
  const lead=sum(known.map(m=>(m-cycleMonth+12)%12))/known.length;
  const scale=known.length?known.length/targets.length/(1+.1*(lead-1)):0;
  const dry=Math.max(-x,0),wet=Math.max(x,0);
  const tilt=[.6*dry-.32*wet,.1-.32*Math.abs(x)-.1*Math.abs(a-b),.55*wet-.38*dry];
  const odds=r.base.map((v,i)=>{
   const prior=(r.counts[i]+10*v)/20,u=prior*Math.exp(tilt[i]*scale);
   return u/(1-prior+u);
  });
  const prob=odds.map(v=>v/sum(odds)),order=[1,0,2].sort((a,b)=>prob[b]-prob[a]);
  return {...r,known,k:order[0],p:prob,gap:prob[order[0]]-prob[order[1]],mm:sum(prob.map((q,i)=>q*r.amount[i])),
   raw:depart(id),broad:depart(0),models:[],data:'March NMME · rainfall only',early:true};
 }
 function validateMay(packet,year,province){
  const {regions,season,month}=packet;
  check(regions&&Object.keys(regions).length===6,'Original six-region packet required');
  for(const [fit,n] of [[season,1],[month,4]]){
   check(fit?.mu?.length===n&&fit.sd?.length===n&&fit.w?.length===(n===1?4:8));
   check(fit.mu.every(v=>vector(v,26))&&fit.sd.every(v=>vector(v,26,x=>x>0))&&fit.w.every(v=>vector(v,n===1?27:53)));
  }
  for(const i of six){
   const z=regions[i];
   check(z&&['El Niño','La Niña','Neutral'][z.idx]===z.phase&&Number.isInteger(z.idx)&&z.idx>=0&&z.idx<3);
   check(z.X?.length===4&&z.X.every(v=>vector(v,26))&&z.phase===regions[1].phase);
   for(const key of ['era','gpcc','chirps','chirp']){
    const s=z.sources[key];
    check(s&&[s.base,s.one].every(v=>Number.isFinite(v)&&v>=0));
    check(['Parent','Half','Full'].includes(s.totalRule)&&['Timing','PeakMix','Half','Full'].includes(s.monthRule));
    check(vector(s.lo,5)&&vector(s.hi,5)&&s.lo.every((l,k)=>l>=0&&l<=s.hi[k]));
    check([s.timing,s.peak].every(v=>vector(v,4,x=>x>=0)&&sum(v)>0));
   }
   for(const common of [true,false]){
    const v=model().forecast({[year]:packet},year,i,'gpcc',common).values;
    check(vector(v,5,x=>x>=0&&x<10000)&&Math.abs(sum(v.slice(1))-v[0])<1e-6);
   }
  }
  return overall({[year]:packet},year,province,true);
 }
 const dateOK=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const validField=v=>vector(v,27,x=>Math.abs(x)<2500)&&ids.some(i=>Math.abs(v[i])>.001);
 function validate(rec,province,day=today()){
  const {kind,issued,cutoff,year,sha256}=rec;
  check(Number.isInteger(year)&&year>=2027&&year<=2099&&dateOK(issued)&&dateOK(cutoff)&&cutoff<=issued&&issued<=day,'Issue date or cutoff');
  check(typeof sha256==='string'&&/^[0-9a-f]{64}$/.test(sha256),'Source fingerprint');
  if(kind==='december'){
   check(year>2027&&issued.startsWith((year-1)+'-12-')&&cutoff.startsWith((year-1)+'-12-'));
   check(rec.cycle===cycle(1,year)&&rec.method==='December calendar');
   check(vector(rec.years,10,x=>Number.isInteger(x)&&x>=1981&&x<=year-2)&&new Set(rec.years).size===10);
   for(const i of ids){
    const counts=rec.counts[i];
    check(Array.isArray(counts)&&counts.length===17&&counts.every(c=>vector(c,3,v=>Number.isInteger(v)&&v>=0)&&sum(c)===10));
   }
   check(Object.keys(rec.fields).length===8&&Array.from({length:8},(_,j)=>validField(rec.fields[j+1])).every(Boolean));
  }else if(kind==='month'){
   check(Number.isInteger(rec.m)&&rec.m>=1&&rec.m<=12&&rec.cycle===cycle(rec.m,year));
   check(cutoff.replaceAll('-','').startsWith(rec.cycle)&&issued===cutoff&&validField(rec.values));
  }else if(kind==='april'){
   check(issued===year+'-04-01'&&cutoff.startsWith(year+'-03-')&&rec.cycle===year+'03');
   check(months.every(m=>validField(rec.fields[m])),'Missing March NMME lead');
  }else if(kind==='may'){
   check(issued===year+'-05-01'&&cutoff.startsWith(year+'-04-')&&rec.method==='R5.3'&&rec.lastTrainingYear===year-1);
   check(['ocean','rain','land','parent'].every(k=>dateOK(rec.inputs[k])&&rec.inputs[k]<=cutoff&&rec.inputs[k].startsWith(year+'-04-')),'April R5.3 inputs missing');
   validateMay(rec.packet,year,province);
  }else throw Error('Unknown issue');
  return rec;
 }
 const uid=r=>[r.year,r.kind,r.m||0,r.issued,r.sha256].join('.');
 function vintage(buffer,key){
  const h=new TextDecoder('latin1').decode(new Uint8Array(buffer,0,Math.min(2048,buffer.byteLength)));
  const match=h.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) ([A-Z][a-z]{2}) +([0-9]{1,2}) \d\d:\d\d:\d\d (20\d\d)/);
  check(h.includes('creation_date')&&match,'Missing cycle date');
  const date=match[3]+'-'+pad(1+'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').indexOf(match[1]))+'-'+pad(match[2]);
  check(dateOK(date)&&date.replaceAll('-','').startsWith(key),'Wrong creation date');
  return date;
 }
 async function fromGrid(buffer,m,areas,grid,april=false,year=2027){
  const key=cycle(m,year),cutoff=vintage(buffer,key);
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('');
  const base={year,cycle:key,cutoff,sha256};
  if(april){
   check(m===4);
   return {...base,kind:'april',issued:year+'-04-01',fields:Object.fromEntries(months.map(t=>[t,grid(buffer,m,areas,t,year)]))};
  }
  return {...base,kind:'month',issued:cutoff,m,values:grid(buffer,m,areas,m,year)};
 }
 function annual(base,rec){
  const areas=base.slice();
  for(const id of ids){
   const periods=base[id].periods.map((f,k)=>({...f,counts:rec.counts[id][k]}));
   areas[id]={...base[id],periods};
  }
  for(const id of ids){
   areas[id].periods=areas[id].periods.map((v,p)=>{
    const f=early(areas,id,p,rec.fields,12);
    return {...f,issue:rec.issued,early:false,annualUpdate:true,cutoff:rec.cutoff,years:rec.years,
     data:'NMME rainfall',source:'December calendar',brief:'Rainfall-only calendar.',context:'',evidence:''};
   });
  }
  return areas;
 }
 return {ids,six,months,annual,geometry,overall,early,validateMay,validate,uid,cycle,vintage,fromGrid,today};
})();
if(typeof module!=='undefined')module.exports=SWDIssues;
