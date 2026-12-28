'use strict';
const fs=require('fs'),D=Object.fromEntries(['regions','observed','guidance','boxes','fits'].map(k=>[k,JSON.parse(fs.readFileSync('data/'+k+'.json'))]));
D.members=JSON.parse(fs.readFileSync("data/member-monthly.json"));D.groupfit=JSON.parse(fs.readFileSync("data/groupfit.json"));
const E=require('./engine.js')(D),{mean,sum,classes}=E;
const cases=[],future=[],scores=[];
function csv(name,rows){
 const cols=[...new Set(rows.flatMap(r=>Object.keys(r)))],v=x=>typeof x==='number'?String(+x.toFixed(7)):'"'+String(x??'').replaceAll('"','""')+'"';
 fs.writeFileSync('results/'+name+'.csv',[cols.join(','),...rows.map(r=>cols.map(c=>v(r[c])).join(','))].join('\n')+'\n');
}
for(let y=2021;y<=2027;y++)for(const [mode,ms]of Object.entries(E.options))for(const m of ms)for(const r of D.regions){
 if(y===2027&&['roll','may','multi'].includes(mode))continue;
 const p=E.predict(mode,y,m,r.id);
 const row={year:y,mode,month:m||p.ms.join('+'),level:r.level,province:r.province,region:r.name,date:p.issue.date,training_end:p.through,
 call:classes[p.k],below:p.prob[0],near:p.prob[1],above:p.prob[2],weighted_mean_mm:p.mm,normal_mm:p.cm.n,low_mm:p.cm.l,high_mm:p.cm.h,
 local_anomaly_mm:p.r,province_anomaly_mm:p.parent,route:p.route.join(' / '),route1_mm:p.b[p.route[0]],route2_mm:p.b[p.route[1]],air_C:p.t,arabian_C:p.s.Arabian,bay_C:p.s.Bay,
 pacific_proxy_C:p.s.Nino,IO_proxy_C:p.s.WIO-p.s.EIO,z200_west_m:p.z?.[0],z200_east_m:p.z?.[1],runner_up:classes[p.second],
 ...Object.fromEntries(p.factors.slice().sort((a,b)=>a.j-b.j).map(u=>['margin_'+u.name.replaceAll(' ','_'),u.val]))};
 if(y===2027){future.push(row);continue}
 for(const key of E.refNames){
  const a=E.truth(key,r.id,p.ms,y);row[key+'_mm']=a.mm;row[key+'_low']=a.l;row[key+'_high']=a.h;
  row[key]=classes[a.k];row[key+'_hit']=+(a.k===p.k);row[key+'_Brier']=sum(p.prob.map((v,i)=>(v-Number(a.k===i))**2));
  row[key+'_near']=+(a.k===1);row[key+'_freq']=+(E.top(p.cm.p)===a.k);
 }
 cases.push(row);
}
for(const mode of Object.keys(E.options))for(const level of ['zone','province'])for(const range of [[2021,2026],[2021,2024],[2025,2026],...[2021,2022,2023,2024,2025,2026].map(x=>[x,x])])for(const area of ['All','Sindh','Punjab','KPK','Balochistan'])for(const ref of E.refNames){
 const a=cases.filter(q=>q.mode===mode&&q.year>=range[0]&&q.year<=range[1]&&q.level===level&&(area==='All'||q.province===area));
 const hits=sum(a.map(q=>q[ref+'_hit'])),row={mode,level,area,range:range.join('-'),ref,total:a.length,hits,percent:100*hits/a.length,need90:Math.ceil(.90*a.length),
 brier:mean(a.map(q=>q[ref+'_Brier'])),constant_near:sum(a.map(q=>q[ref+'_near'])),base_freq_first_tie:sum(a.map(q=>q[ref+'_freq'])),always_below:a.filter(q=>q[ref]===classes[0]).length,always_above:a.filter(q=>q[ref]===classes[2]).length,
 reference_agrees_GPCC:a.filter(q=>q[ref]===q.GPCC).length};
 scores.push(row);
 if((range[0]===2021||range[0]===2025)&&range[1]===2026&&(area==='All'&&ref==='GPCC'||['multi','roll'].includes(mode)&&(area==='All'||ref==='GPCC')))console.log(mode,level,area,range[0],ref,hits+'/'+a.length,row.percent.toFixed(1),row.brier.toFixed(3),'B/N/A actual',row.always_below,row.constant_near,row.always_above);
}
for(const row of future.filter(q=>q.mode==='dec'))console.log(row.region,row.call,Math.max(row.below,row.near,row.above).toFixed(2),row.local_anomaly_mm.toFixed(1),row.weighted_mean_mm.toFixed(1),row.low_mm.toFixed(1),row.high_mm.toFixed(1),future.filter(q=>q.region===row.region&&q.mode==='early').map(q=>q.call[0]).join(''));
csv('Backtest',cases);csv('Outlook-2027',future);csv('Scores',scores);
