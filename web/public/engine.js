const $=s=>document.querySelector(s),now=()=>new Date(Date.now()+18000000).toISOString().slice(0,16),clock=h=>(h%12||12)+(h%24<12?' AM':' PM'),hour=s=>clock(+s.slice(11,13)),date=s=>s.slice(8,10)+' '+('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[+s.slice(5,7)-1]),stamp=s=>date(s)+' · '+hour(s).replace(' ',s.slice(13,16)+' '),fmt=v=>Number.isFinite(v)?v.toFixed(1):'—',pct=v=>Number.isFinite(v)?v+'%':'—',sum=a=>Math.round(a.reduce((x,y)=>x+y,0)*1e6)/1e6,max=a=>a.some(Number.isFinite)?Math.max(...a.filter(Number.isFinite)):null;
// Local profile screening only. No track or cyclone identification.
function westernProfile(h,k){
 const fields=['geopotential_height_500hPa','temperature_500hPa','wind_speed_500hPa','wind_direction_500hPa','wind_speed_250hPa','wind_direction_250hPa','relative_humidity_925hPa','relative_humidity_850hPa','relative_humidity_700hPa','temperature_2m','dew_point_2m'];
 const a=fields.map(x=>h[x]?.[k]);
 if(!a.every(ok))return null;
 const [z,temp,v,d,jet,jd,r,l,m,t,td]=a;
 const gap=t-td;
 const drop=h.geopotential_height_500hPa.slice(Math.max(0,k-9),k+1).filter(ok).some(x=>x-z>=25);
 const flow=d>=205&&d<=310&&v>=32&&jd>=205&&jd<=315;
 const wave=flow&&temp<=-12&&z<=5780&&(jet>=100||drop||z<=5740)&&(drop||z<=5740||d<=250&&z<=5760);
 const damp=wave&&r>=60&&l>=55&&m>=55&&gap<=6;
 const dry=wave&&(r<45||gap>9);
 const watch=damp&&r>=70&&l>=60&&m>=65&&gap<=4&&temp<=-12&&(h.cape?.[k]>=50||r>=80&&l>=80&&m>=75);
 return {wave,damp,dry,watch,z,temp,jet,r,l,m,gap};
}
function westernBlock(profiles,i,vs){
 const a=profiles.slice(i,i+3).filter(Boolean);
 if(a.length<2)return null;
 const wave=a.filter(x=>x.wave);
 if(wave.length<2)return {active:false};
 const damp=wave.filter(x=>x.damp).length>=2;
 const watch=wave.filter(x=>x.watch).length>=2;
 const dry=wave.filter(x=>x.dry).length>=2;
 const wet=max(vs);
 const label=watch&&wet<1?'Local shower watch':wet>=1?'Rain signal':damp&&wet>0?'Drizzle or light rain possible':dry?'Dry lower air':damp?'Moist lower air':'Limited support';
 return {active:true,watch,damp,dry,label};
}
const ok=Number.isFinite, seq=n=>Array.from({length:n},(_,i)=>i), dirs=['North','Northeast','East','Southeast','South','Southwest','West','Northwest'];
function forecast(data){
 const h=data.url?.hourly,t=h?.time;
 if(!Array.isArray(t)||t.length!==25||!t.every((s,i)=>/^\d{4}-\d\d-\d\dT\d\d:00$/.test(s)&&Date.parse(s+'Z')===Date.parse(t[0]+'Z')+3600000*i))return null;
 function series(o,key='precipitation'){
  let a=o?.hourly,from=a?.time?.indexOf(t[0]);if(!(from>=0)||!a[key]||!t.every((s,i)=>a.time[from+i]===s))return null;
  const v=a[key].slice(from+1,from+25);
  return v.length===24&&v.every(x=>ok(x)&&x>=0)?v:null
 }
 const rain=series(data.url);if(!rain&&!data.archive)return null;
 const total=rain?sum(rain):null,members=Object.keys(data.ens?.hourly||{}).filter(k=>/^precipitation(_member\d+)?$/.test(k)).map(k=>series(data.ens,k)).filter(Boolean);
 const names=data.modelLabels||['GFS','ECMWF','ICON'],keys=['gfs_seamless','ecmwf_ifs','icon_global'].map(k=>'precipitation_'+k);
 const amount=r=>r?Math.round(sum(r)*1e5)/1e5:null;
 const current=keys.map((k,m)=>m===0?rain:series(data.near?.[0],k));
 const totals=current.map(amount),present=totals.filter(ok),yes=present.filter(v=>v>=1).length;
 if(!present.length)return null;
 const runs=['earlier','older','newer'].map(k=>{
  const rows=keys.map(key=>series(data[k],key));
  return {at:data[k+'At'],rows,values:rows.map(amount)}
 });
 const changes=[],history=[];
 names.forEach((name,m)=>{
  const complete=runs.filter(r=>ok(r.values[m]));
  if(complete.length<2)return;
  const lastRun=complete[complete.length-1],latest=lastRun.values[m];
  const prev=complete.slice(0,-1).sort((a,b)=>b.values[m]-a.values[m])[0],high=prev.values[m];
  const diff=latest-complete[complete.length-2].values[m];
  if(high>=20&&latest<=high*.5&&high-latest>=10){
   const row=prev.rows[m],peak=row.indexOf(max(row));
   history.push({name,high,latest,peak,when:prev.at,row});
  }
  if(Math.abs(diff)>=5)changes.push({name,diff});
 });
 const jump=changes.some(c=>c.diff>=5);
 const ring=dirs.map((name,i)=>{
  let values=keys.map(k=>amount(series(data.near?.[i+1],k)));
  return {name,values}
 });
 const coverage=names.map((_,m)=>ok(totals[m])&&ring.every(x=>ok(x.values[m])));
 const validRing=coverage.some(Boolean);
 const neighbors=names.map((name,m)=>{
  if(!coverage[m])return null;
  const x=ring.slice().sort((a,b)=>b.values[m]-a.values[m])[0];
  const top=x.values[m],v=totals[m];
  return {name,dir:x.name,top,gap:top>=2*v&&top-v>=5,moderate:top>=1&&top>1.35*v}
 }).filter(Boolean);
 const gaps=neighbors.filter(x=>x.gap),gap=gaps.length>0;
 const bypass=!validRing?'Unavailable':gaps.length>=2?'High':gap||neighbors.some(x=>x.moderate)?'Moderate':'Low';
 const ens=seq(4).map(j=>{
  let amounts=members.map(r=>sum(r.slice(6*j,6*j+6))).sort((a,b)=>a-b),n=amounts.length;
  let count=amounts.filter(x=>x>=.999999).length;
  return {count,n,f:n?count/n:null,mid:n?amounts[Math.floor(n/2)]:null}
 });
 const col=k=>seq(24).map(i=>ok(h[k]?.[i])?h[k][i]:null);
 const pw=col('total_column_integrated_water_vapour'),cape=col('cape'),cin=col('convective_inhibition'),lo=col('relative_humidity_850hPa'),hi=col('relative_humidity_700hPa'),code=col('weather_code'),cloud=col('cloud_cover');
 const strong=ens.some(e=>e.n>=10&&e.f>=.75);
 const disagreement=present.length>1&&Math.max(...present)-Math.min(...present)>=10;
 const gusts=data.url.hourly_units?.wind_gusts_10m==='km/h'?h.wind_gusts_10m:null;
 const profiles=seq(24).map(k=>westernProfile(h,k));
 const blocks=seq(8).map(j=>{
  const i=j*3,ix=[i,i+1,i+2],slice=r=>r.slice(i,i+3),e=ens[Math.floor(j/2)];
  const values=current.map(r=>r?sum(slice(r)):null),vs=values.filter(ok),mm=values[0];
  const peaks=current.map(r=>r?max(slice(r)):null),wet=vs.filter(x=>x>=.1).length;
  const deep=ix.filter(k=>pw[k]>=65&&lo[k]>=85&&hi[k]>=80).length>=2;
  const humid=ix.some(k=>pw[k]>=55&&hi[k]>=70&&lo[k]>=65);
  const support=e.n>=10&&e.f>=.6,majority=wet>=2;
  const thunder=ix.some(k=>code[k]>=95||(cape[k]>=850&&hi[k]>=70&&ok(cin[k])&&Math.abs(cin[k])<=50&&(max(vs)>=.2||support)));
  const prior=history.some(x=>x.peak>=i&&x.peak<i+3);
  const watch=deep&&(max(vs)>=1||support||prior);
  const heavy=peaks.some(v=>v>=7.5)||max(vs)>=15;
  const elevated=heavy&&(majority||support||humid)||prior&&humid&&(support||max(vs)>=1);
  const wd=westernBlock(profiles,i,vs);
  const possible=wd?.watch===true||wet>0||watch||support||thunder||prior&&humid;
  const level=elevated?'Heavy possible':peaks.filter(v=>v>=2.5).length>=2||peaks[0]>=2.5?'Moderate':majority||mm>=.1?'Light':possible?'Uncertain':'Little or none';
  let title=elevated?'Heavy rain possible':heavy?'Isolated heavy signal':level==='Moderate'?'Moderate rain possible':level==='Light'?'Light rain possible':possible?'Showers possible':max(slice(cloud))>=70?'Mostly cloudy':max(slice(cloud))>=30?'Partly cloudy':'Mostly dry';
  if(thunder)title=wet?title+' · thunder possible':'Thunderstorms possible';
  const secondAmount=vs.slice().sort((a,b)=>b-a)[1]||0;
  // In the archive view, use coherent moist flow only to rank credible spells.
  const flowVotes=data.flowVotes?.[j]||0;
  const score=(flowVotes>=2 ? 0.25 : 0)+.35*(mm??0)+.45*secondAmount+.2*max(vs)+(support?1.2:0)+(watch?1:0)+(elevated?2:0)+(thunder?0.4:0)+(prior&&humid?1:0);
  const agreed=vs.filter(v=>v>=1).length>=2;
  const burst=thunder && (peaks.filter(v=>v>=2.5).length>=2 || heavy);
  const gust=max(ix.map(k=>gusts?.[k+1]));
  const credible=agreed || heavy || elevated || watch&&max(vs)>=1 || vs.length===1&&vs[0]>=1;
  if(possible&&!credible&&!heavy&&!watch&&!elevated){
   title=(max(vs)>=1?'Rain signal · models differ':wet?'Weak rain signal':'Uncertain rain timing')+(thunder?' · thunder possible':'');
  }
  if(wd?.watch&&!credible)title='Local shower possible · low confidence';
  else if(wd?.active&&wd.damp&&wet&&!credible&&max(vs)<1&&!thunder)title='Drizzle or light rain possible';
  return {i,wd,flowVotes,credible,agreed,burst,gust,values,mm,peak:max(peaks),deep,thunder,watch,possible,title,score,heavy,elevated,level,prior,majority}
 });
 const western=blocks.filter(b=>b.wd?.active);
 const watches=western.filter(b=>b.wd.watch&&!b.credible);
 const ranked=blocks.filter(b=>b.possible&&b.credible).sort((a,b)=>b.score-a.score);
 const first=ranked[0],second=ranked.find(b=>Math.abs(b.i-first.i)>=6&&max(b.values)>=.1&&max(first.values)>=.1&&
 seq(24).some(k=>k>=Math.min(first.i,b.i)+3&&k<Math.max(first.i,b.i)&&current.every(r=>!r||r[k]<.1)));
 const sustained=blocks.some(b=>b.watch),thunder=blocks.some(b=>b.thunder);
 const alert=blocks.some(b=>b.heavy||b.elevated)||history.length>0||max(present)>=20;
 const call=yes>=2||total>=1&&strong||present.length===1&&yes===1?'Yes':blocks.some(b=>b.possible)||history.length||max(present)>=.1||jump?'Possible':'Unlikely';
 const intensity=blocks.some(b=>b.elevated)?'Heavy possible':blocks.some(b=>b.credible&&b.level==='Moderate')?'Moderate':blocks.some(b=>b.credible&&b.level==='Light')?'Light':call==='Possible'||call==='Yes'?'Uncertain':'Little or none';
 const full=!data.archive&&neighbors.length===3&&members.length>=25&&runs.every(r=>r.values.every(ok))&&[pw,cin,cape,lo,hi].every(s=>s.every(ok));
 const stable=full&&runs.every(r=>r.values.every(v=>call==='Yes'?v>=1:v<1));
 const united=stable&&!changes.length&&!gap&&!disagreement&&!history.length&&(call==='Unlikely'&&max(present)<.1&&ens.every(e=>e.f<=.1)&&neighbors.every(x=>x.top<1)&&max(pw)<45||call==='Yes'&&yes===3&&blocks.some(b=>b.values.every(v=>v>=.1)&&ens[Math.floor(b.i/6)].f>=.8));
 const confidence=data.archive?(present.length===3&&yes===3&&!disagreement&&!gap&&!watches.length&&!changes.length&&!history.length&&blocks.some(b=>b.values.every(v=>v>=.1))?"Moderate":"Low"):watches.length?'Low':united?'High':!full||gap||disagreement||history.length||changes.length||call==='Possible'||yes>0&&yes<present.length||strong&&total<1||total>=1&&!ens.some(e=>e.f>=.5)?'Low':'Moderate';
 const afternoon=seq(24).filter(i=>+t[i].slice(11,13)>=12&&+t[i].slice(11,13)<18);
 const range=(vs,unit,d=0)=>{let v=vs.filter(ok);if(!v.length)return 'Unavailable';let a=Math.min(...v).toFixed(d),b=Math.max(...v).toFixed(d);return (a===b?a:a+' to '+b)+unit};
 const params=[['Precipitable water',range(pw,' mm',1)],['Afternoon CAPE',range(afternoon.map(i=>cape[i]),' J/kg')],['Afternoon CIN',range(afternoon.map(i=>cin[i]),' J/kg')],['850 hPa humidity',range(lo,'%',1)],['700 hPa humidity',range(hi,'%',1)],['Moisture availability',!ok(max(pw))?'Unavailable':max(pw)>=65?'Very high':max(pw)>=50?'High':max(pw)>=35?'Moderate':'Low'],['Thunderstorm potential',code.some(c=>c>=95)?'High':thunder?'Moderate to high':!ok(max(cape))?'Unavailable':max(cape)>=700?'Possible':'Low'],['Bypass risk',bypass]];
 const span=(i,n)=>hour(t[i])+' – '+hour(t[i+n]);
 const wdStatus=western.length?'WD-like pattern':profiles.every(Boolean)?'No clear WD signal':'Incomplete data';
 const wdRows=[['Upper air',wdStatus],['500 hPa height',range(col('geopotential_height_500hPa'),' m')],['500 hPa temperature',range(col('temperature_500hPa'),' °C',1)],['250 hPa wind',range(col('wind_speed_250hPa'),' km/h')],['925 hPa humidity',range(col('relative_humidity_925hPa'),'%')],['Surface dew point gap',range(profiles.map(x=>x?.gap),' °C',1)]];
 for(const b of western)wdRows.push([span(b.i,3),b.wd.label]);
 const finding=[];
 if(watches.length)finding.push('Cold westerly flow over moist lower air. A local shower could be missed by rainfall grids. Check the WD watch times.');
 else if(western.some(b=>b.wd.dry))finding.push('Dry air below cloud may limit rain reaching the ground during some westerly periods.');
 if(blocks.some(b=>!b.credible&&max(b.values)>=1))finding.push('A rain signal from one model is shown in the timeline. Other models do not confirm its timing.');
 if(blocks.some(b=>b.burst))finding.push('Thunder and concentrated rainfall overlap. A brief downpour is possible. Duration is unresolved.');
 for(const x of history)finding.push(x.name+' dropped from '+fmt(x.high)+' to '+fmt(x.latest)+' mm. Its earlier peak was '+date(t[x.peak])+' · '+span(x.peak,1)+'. The earlier signal adds uncertainty.');
 if(disagreement)finding.push('Current estimates differ by '+fmt(max(present)-Math.min(...present))+' mm. '+names[totals.indexOf(max(present))]+' is wettest.');
 if(!history.length&&changes.length){const c=changes.slice().sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff))[0];finding.push(c.name+' revised the total '+(c.diff>0?'up':'down')+' by '+fmt(Math.abs(c.diff))+' mm.')}
 if(!full&&!data.archive)finding.push('Some inputs are missing. Unavailable values are excluded.');
 if(sustained)finding.push('Deep moisture supports persistent rain even with low surface CAPE.');
 if(gap)finding.push('Stronger nearby totals from '+gaps.map(x=>x.name+' to the '+x.dir.toLowerCase()).join(', ')+'. Heavier rain may pass nearby.');
 if(strong&&total<1)finding.push('GEFS members show a stronger rain signal than GFS.');
 if(!finding.length)finding.push(yes===3?'All three models indicate at least 1 mm.':yes===0?'All three models forecast less than 1 mm.':yes+' of 3 models indicate at least 1 mm. Timing is uncertain.');
 const summary=[['Rain',call],['Intensity',intensity],['Main spell',first?span(first.i,3):call==='Unlikely'?'None indicated':'Timing uncertain'],['Brief downpour',blocks.some(b=>b.burst)?'Possible':'No clear signal'],['GFS peak gust',ok(max(blocks.map(b=>b.gust)))?Math.round(max(blocks.map(b=>b.gust)))+' km/h':'Unavailable'],['Secondary spell',second?span(second.i,3):'None indicated'],['Multiple spells',second?'Possible':sustained?'Prolonged rain possible':'No clear signal'],['Only bypasses',!validRing?'Unavailable':gap&&yes<2?'Possible':gap?'Uncertain':yes>=2?'Unlikely':neighbors.some(x=>x.top>=1)?'Possible':'No clear signal'],['Confidence',confidence]];
 return {wdStatus,wdRows,western,watches,t,rain,total,blocks,ens,runs,params,summary,finding,ring,first,second,span,call,intensity,confidence,sustained,bypass,names,totals,current,history,alert,full};
}
const classic41=(()=>{const sum=a=>a.reduce((x,y)=>x+y,0);
const ok=Number.isFinite, seq=n=>Array.from({length:n},(_,i)=>i), dirs=['North','Northeast','East','Southeast','South','Southwest','West','Northwest'];
function forecast(data){
 const h=data.url?.hourly,t=h?.time;
 if(!Array.isArray(t)||t.length!==25||!t.every((s,i)=>/^\d{4}-\d\d-\d\dT\d\d:00$/.test(s)&&Date.parse(s+'Z')===Date.parse(t[0]+'Z')+3600000*i))return null;
 function series(o,key='precipitation'){
  let a=o?.hourly,from=a?.time?.indexOf(t[0]);if(!(from>=0)||!a[key]||!t.every((s,i)=>a.time[from+i]===s))return null;
  const v=a[key].slice(from+1,from+25);
  return v.length===24&&v.every(x=>ok(x)&&x>=0)?v:null
 }
 const rain=series(data.url);if(!rain)return null;
 const total=sum(rain),members=Object.keys(data.ens?.hourly||{}).filter(k=>/^precipitation(_member\d+)?$/.test(k)).map(k=>series(data.ens,k)).filter(Boolean);
 const names=['GFS','ECMWF','ICON'],keys=['gfs_seamless','ecmwf_ifs','icon_global'].map(k=>'precipitation_'+k);
 const amount=r=>r?sum(r):null;
 const current=keys.map((k,m)=>m===0?rain:series(data.near?.[0],k));
 const totals=current.map(amount),present=totals.filter(ok),yes=present.filter(v=>v>=1).length;
 const runs=['earlier','older','newer'].map(k=>{
  const rows=keys.map(key=>series(data[k],key));
  return {at:data[k+'At'],rows,values:rows.map(amount)}
 });
 const changes=[],history=[];
 names.forEach((name,m)=>{
  const complete=runs.filter(r=>ok(r.values[m]));
  if(complete.length<2)return;
  const lastRun=complete[complete.length-1],latest=lastRun.values[m];
  const prev=complete.slice(0,-1).sort((a,b)=>b.values[m]-a.values[m])[0],high=prev.values[m];
  const diff=latest-complete[complete.length-2].values[m];
  if(high>=20&&latest<=high*.5&&high-latest>=10){
   const row=prev.rows[m],peak=row.indexOf(max(row));
   history.push({name,high,latest,peak,when:prev.at,row});
  }
  if(Math.abs(diff)>=5)changes.push({name,diff});
 });
 const jump=changes.some(c=>c.diff>=5);
 const ring=dirs.map((name,i)=>{
  let values=keys.map(k=>amount(series(data.near?.[i+1],k)));
  return {name,values}
 });
 const coverage=names.map((_,m)=>ok(totals[m])&&ring.every(x=>ok(x.values[m])));
 const validRing=coverage.some(Boolean);
 const neighbors=names.map((name,m)=>{
  if(!coverage[m])return null;
  const x=ring.slice().sort((a,b)=>b.values[m]-a.values[m])[0];
  const top=x.values[m],v=totals[m];
  return {name,dir:x.name,top,gap:top>=2*v&&top-v>=5,moderate:top>=1&&top>1.35*v}
 }).filter(Boolean);
 const gaps=neighbors.filter(x=>x.gap),gap=gaps.length>0;
 const bypass=!validRing?'Unavailable':gaps.length>=2?'High':gap||neighbors.some(x=>x.moderate)?'Moderate':'Low';
 const ens=seq(4).map(j=>{
  let amounts=members.map(r=>sum(r.slice(6*j,6*j+6))).sort((a,b)=>a-b),n=amounts.length;
  let count=amounts.filter(x=>x>=.999999).length;
  return {count,n,f:n?count/n:null,mid:n?amounts[Math.floor(n/2)]:null}
 });
 const col=k=>seq(24).map(i=>ok(h[k]?.[i])?h[k][i]:null);
 const pw=col('total_column_integrated_water_vapour'),cape=col('cape'),cin=col('convective_inhibition'),lo=col('relative_humidity_850hPa'),hi=col('relative_humidity_700hPa'),code=col('weather_code'),cloud=col('cloud_cover');
 const strong=ens.some(e=>e.n>=10&&e.f>=.75);
 const disagreement=present.length>1&&Math.max(...present)-Math.min(...present)>=10;
 const gusts=data.url.hourly_units?.wind_gusts_10m==='km/h'?h.wind_gusts_10m:null;
 const blocks=seq(8).map(j=>{
  const i=j*3,ix=[i,i+1,i+2],slice=r=>r.slice(i,i+3),e=ens[Math.floor(j/2)];
  const values=current.map(r=>r?sum(slice(r)):null),vs=values.filter(ok),mm=values[0];
  const peaks=current.map(r=>r?max(slice(r)):null),wet=vs.filter(x=>x>=.1).length;
  const deep=ix.filter(k=>pw[k]>=65&&lo[k]>=85&&hi[k]>=80).length>=2;
  const humid=ix.some(k=>pw[k]>=55&&hi[k]>=70&&lo[k]>=65);
  const support=e.n>=10&&e.f>=.6,majority=wet>=2;
  const thunder=ix.some(k=>code[k]>=95||(cape[k]>=850&&hi[k]>=70&&ok(cin[k])&&Math.abs(cin[k])<=50&&(max(vs)>=.2||support)));
  const prior=history.some(x=>x.peak>=i&&x.peak<i+3);
  const watch=deep&&(max(vs)>=1||support||prior);
  const heavy=peaks.some(v=>v>=7.5)||max(vs)>=15;
  const elevated=heavy&&(majority||support||humid)||prior&&humid&&(support||max(vs)>=1);
  const possible=wet>0||watch||support||thunder||prior&&humid;
  const level=elevated?'Heavy possible':peaks.filter(v=>v>=2.5).length>=2||peaks[0]>=2.5?'Moderate':majority||mm>=.1?'Light':possible?'Uncertain':'Little or none';
  let title=elevated?'Heavy rain possible':heavy?'Isolated heavy signal':level==='Moderate'?'Moderate rain possible':level==='Light'?'Light rain possible':possible?'Showers possible':max(slice(cloud))>=70?'Mostly cloudy':max(slice(cloud))>=30?'Partly cloudy':'Mostly dry';
  if(thunder)title=wet?title+' · thunder possible':'Thunderstorms possible';
  const secondAmount=vs.slice().sort((a,b)=>b-a)[1]||0;
  const score=.35*mm+.45*secondAmount+.2*max(vs)+(support?1.2:0)+(watch?1:0)+(elevated?2:0)+(thunder?0.4:0)+(prior&&humid?1:0);
  const agreed=vs.filter(v=>v>=1).length>=2;
  const burst=thunder && (peaks.filter(v=>v>=2.5).length>=2 || heavy);
  const gust=max(ix.map(k=>gusts?.[k+1]));
  const credible=agreed || heavy || elevated || watch&&max(vs)>=1 || vs.length===1&&mm>=1;
  if(possible&&!credible&&!heavy&&!watch&&!elevated){
   title=(max(vs)>=1?'Rain signal · models differ':wet?'Weak rain signal':'Uncertain rain timing')+(thunder?' · thunder possible':'');
  }
  return {i,credible,agreed,burst,gust,values,mm,peak:max(peaks),deep,thunder,watch,possible,title,score,heavy,elevated,level,prior,majority}
 });
 const ranked=blocks.filter(b=>b.possible&&b.credible).sort((a,b)=>b.score-a.score);
 const first=ranked[0],second=ranked.find(b=>Math.abs(b.i-first.i)>=6&&max(b.values)>=.1&&max(first.values)>=.1&&
 seq(24).some(k=>k>=Math.min(first.i,b.i)+3&&k<Math.max(first.i,b.i)&&current.every(r=>!r||r[k]<.1)));
 const sustained=blocks.some(b=>b.watch),thunder=blocks.some(b=>b.thunder);
 const alert=blocks.some(b=>b.heavy||b.elevated)||history.length>0||max(present)>=20;
 const call=yes>=2||total>=1&&(strong||present.length===1)?'Yes':blocks.some(b=>b.possible)||history.length||max(present)>=.1||jump?'Possible':'Unlikely';
 const intensity=blocks.some(b=>b.elevated)?'Heavy possible':blocks.some(b=>b.credible&&b.level==='Moderate')?'Moderate':blocks.some(b=>b.credible&&b.level==='Light')?'Light':call==='Possible'||call==='Yes'?'Uncertain':'Little or none';
 const full=neighbors.length===3&&members.length>=25&&runs.every(r=>r.values.every(ok))&&[pw,cin,cape,lo,hi].every(s=>s.every(ok));
 const stable=full&&runs.every(r=>r.values.every(v=>call==='Yes'?v>=1:v<1));
 const united=stable&&!changes.length&&!gap&&!disagreement&&!history.length&&(call==='Unlikely'&&max(present)<.1&&ens.every(e=>e.f<=.1)&&neighbors.every(x=>x.top<1)&&max(pw)<45||call==='Yes'&&yes===3&&blocks.some(b=>b.values.every(v=>v>=.1)&&ens[Math.floor(b.i/6)].f>=.8));
 const confidence=united?'High':!full||gap||disagreement||history.length||changes.length||call==='Possible'||yes>0&&yes<present.length||strong&&total<1||total>=1&&!ens.some(e=>e.f>=.5)?'Low':'Moderate';
 const afternoon=seq(24).filter(i=>+t[i].slice(11,13)>=12&&+t[i].slice(11,13)<18);
 const range=(vs,unit,d=0)=>{let v=vs.filter(ok);if(!v.length)return 'Unavailable';let a=Math.min(...v).toFixed(d),b=Math.max(...v).toFixed(d);return (a===b?a:a+' to '+b)+unit};
 const params=[['Precipitable water',range(pw,' mm',1)],['Afternoon CAPE',range(afternoon.map(i=>cape[i]),' J/kg')],['Afternoon CIN',range(afternoon.map(i=>cin[i]),' J/kg')],['850 hPa humidity',range(lo,'%',1)],['700 hPa humidity',range(hi,'%',1)],['Moisture availability',!ok(max(pw))?'Unavailable':max(pw)>=65?'Very high':max(pw)>=50?'High':max(pw)>=35?'Moderate':'Low'],['Thunderstorm potential',code.some(c=>c>=95)?'High':thunder?'Moderate to high':!ok(max(cape))?'Unavailable':max(cape)>=700?'Possible':'Low'],['Bypass risk',bypass]];
 const span=(i,n)=>hour(t[i])+' – '+hour(t[i+n]);
 const finding=[];
 if(blocks.some(b=>!b.credible&&max(b.values)>=1))finding.push('A rain signal from one model is shown in the timeline. Other models do not confirm its timing.');
 if(blocks.some(b=>b.burst))finding.push('Thunder and concentrated rainfall overlap. A brief downpour is possible. Duration is unresolved.');
 for(const x of history)finding.push(x.name+' dropped from '+fmt(x.high)+' to '+fmt(x.latest)+' mm. Its earlier peak was '+date(t[x.peak])+' · '+span(x.peak,1)+'. The earlier signal adds uncertainty.');
 if(disagreement)finding.push('Current estimates differ by '+fmt(max(present)-Math.min(...present))+' mm. '+names[totals.indexOf(max(present))]+' is wettest.');
 if(!history.length&&changes.length){const c=changes.slice().sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff))[0];finding.push(c.name+' revised the total '+(c.diff>0?'up':'down')+' by '+fmt(Math.abs(c.diff))+' mm.')}
 if(!full)finding.push('Some inputs are missing. Unavailable values are excluded.');
 if(sustained)finding.push('Deep moisture supports persistent rain even with low surface CAPE.');
 if(gap)finding.push('Stronger nearby totals from '+gaps.map(x=>x.name+' to the '+x.dir.toLowerCase()).join(', ')+'. Heavier rain may pass nearby.');
 if(strong&&total<1)finding.push('GEFS members show a stronger rain signal than GFS.');
 if(!finding.length)finding.push(yes===3?'All three models indicate at least 1 mm.':yes===0?'All three models forecast less than 1 mm.':yes+' of 3 models indicate at least 1 mm. Timing is uncertain.');
 const summary=[['Rain',call],['Intensity',intensity],['Main spell',first?span(first.i,3):call==='Unlikely'?'None indicated':'Timing uncertain'],['Brief downpour',blocks.some(b=>b.burst)?'Possible':'No clear signal'],['GFS peak gust',ok(max(blocks.map(b=>b.gust)))?Math.round(max(blocks.map(b=>b.gust)))+' km/h':'Unavailable'],['Secondary spell',second?span(second.i,3):'None indicated'],['Multiple spells',second?'Possible':sustained?'Prolonged rain possible':'No clear signal'],['Only bypasses',!validRing?'Unavailable':gap&&yes<2?'Possible':gap?'Uncertain':yes>=2?'Unlikely':neighbors.some(x=>x.top>=1)?'Possible':'No clear signal'],['Confidence',confidence]];
 return {t,rain,total,blocks,ens,runs,params,summary,finding,ring,first,second,span,call,intensity,confidence,sustained,bypass,names,totals,current,history,alert,full};
}

return forecast;})();
const HO=3600000, ISO16=ms=>new Date(ms).toISOString().slice(0,16);
function lateWatch(blocks) {
 const valid = blocks.filter(b=>b.start>=0 && b.end<=24 && b.end-b.start===3 && Number.isFinite(b.mm))
 if (!valid.length) return null
 const peak=valid.reduce((a,b)=>a.mm>=b.mm?a:b)
 const next=valid.find(b=>b.start===peak.end)
 if(!next || peak.mm<1 || peak.end<17 || ![next.pw,next.rh700].every(Number.isFinite))return null
 return next.mm>=Math.max(1,peak.mm*0.3)&&next.pw>=55&&next.rh700>=75 ? [next.start,next.end] : null
}
function disagreement(localMM,ens){
 if(!Number.isFinite(localMM)||localMM<0||!Array.isArray(ens)||ens.length<10||!ens.every(x=>Number.isFinite(x)&&x>=0))return null
 const wet=ens.filter(x=>x>=1).length
 return {localMM,wet,n:ens.length,reviewDryInterval:localMM<1&&wet/ens.length>=0.75}
}

const REV='4.4.0', nativeKeys=['gfs_seamless','ecmwf_ifs','icon_global'];
const rainKeys=nativeKeys.map(m=>'precipitation_'+m);
function liveClassic(data){
 const original=classic41(data);
 if(!original)return null;
 const aux=forecast(data);
 // WD context is diagnostic only. It cannot revise the original 4.1 forecast.
 for(const k of ['wdStatus','wdRows','western','watches'])original[k]=aux[k];
 for(const [i,b] of original.blocks.entries())b.gust=aux.blocks[i].gust;
 const prev=original.runs[1],valid=ok(prev?.at)&&prev.at===data.newerAt-12*HO;
 return attach50(original,data.url.hourly,null,null,valid?prev.values[0]:null,
  {v52:true,v53:true,v54:true,v55:true,v56:true,live56:true,packet:data,prior:valid?prev.rows[0]:null,edge:null,nativeHours:false});
}
const nice=v=>ok(v)?String(+v.toFixed(2)):'—';
const padded=i=>String(i).padStart(2,'0'),windowPK=(i,n=3)=>padded(i)+':00–'+padded(i+n)+':00';
function duration47(f){
 const available=f.totals.filter(ok).length,windows=[];
 if(available>=2)for(let j=0;j<7;j++){
  const left=f.blocks[j],right=f.blocks[j+1];
  const rows=f.names.flatMap((name,m)=>{
   const a=left.values[m],b=right.values[m];
   if(!ok(a)||!ok(b)||!ok(f.totals[m]))return [];
   const total=a+b;
   return [{name,a,b,total,agrees:a>=1-1e-8&&b>=1-1e-8&&total>=3-1e-8}];
  });
  const voters=rows.filter(x=>x.agrees).map(x=>x.name);
  if(voters.length>=2)windows.push({i:left.i,span:span45(left.i,6),rows,voters});
 }
 const label=available<2?'Fewer than two local models are available.':windows.length?'Rain could last several hours.':'There is little agreement on a prolonged spell.';
 return {available,windows,label}
}
const gust45=v=>ok(v)?Math.round(v)+' km/h':'Unavailable';
const span45=(i,width=3)=>{
 const a=clock(i).split(' '),b=clock(i+width).split(' ');
 return a[0]+(a[1]===b[1]?'':' '+a[1])+'–'+b.join(' ');
};
const mm45=v=>!ok(v)?'Unavailable':(v>0&&v<.01?'<0.01':nice(v))+' mm';
function analyze50(f,h,ex,old,previous){
 const totals=f.totals.filter(ok),peak=max(totals),n=totals.length;
 const wetCount=totals.filter(v=>v>=1-1e-6).length;
 const top=f.names.map((_,m)=>max(f.ring.map(x=>x.values[m])));
 const edge=max(top),contrast=top.some((x,m)=>ok(x)&&ok(f.totals[m])&&x>=2*f.totals[m]&&x-f.totals[m]>=5);
 const g=f.totals[0],e=f.totals[1],oldE=old?sum(old.points[0]):null;
 const oldEdge=old?max(old.points.slice(1).map(sum)):null;
 const ePeak=max(f.ens.map(v=>v.n>=10?v.f:null));
 const consensus=f.blocks.some(b=>b.values.filter(x=>ok(x)&&x>=1-1e-6).length>=2);
 const gWide=f.ring.filter(x=>ok(x.values[0])&&x.values[0]>=Math.max(g,1)).length>=5;
 const trendJump=ok(e)&&ok(oldEdge)&&oldEdge<1&&oldE<1&&e>=15&&g<3&&!consensus;
 const lowered=ok(e)&&ok(oldE)&&e<=oldE*.35&&oldE-e>=5;
 const unstable=ok(previous)&&Math.abs(previous-g)>=5||ok(oldE)&&ok(e)&&Math.abs(oldE-e)>=8;
 const duration=duration47(f).windows;
 const pw=h.total_column_integrated_water_vapour||[],cp=h.cape||[],ci=h.convective_inhibition||[],rh=h.relative_humidity_700hPa||[];
 const hours=seq(24).map(i=>{
  const [v,a,z,w,c,m,gs]=ex?.hours?.[i]||[];
  const free=ok(z)&&Math.abs(z)<=25&&a>=500,converging=c>0&&m>0;
  const calm=free&&v>=65&&w<1.5&&ok(w)&&converging;
  const focus=free&&v>=60&&a>=750&&c>=3&&m>=3&&w<=2&&ok(w);
  const squall=free&&v>=45&&c>=10&&m>=10&&a>=750;
  const gOpen=ok(ci[i])&&Math.abs(ci[i])<=55&&cp[i]>=400&&rh[i]>=70;
  return {i,p:max([v,pw[i]]),lift:calm||focus||squall,calm,focus,squall,
   storm:free&&converging&&v>=45||gOpen,unstable:free&&v>=60,gs};
 });
 const rows=f.blocks.map((b,j)=>{
  const local=b.values.filter(ok).sort((x,y)=>y-x),hi=local[0],next=local[1]||0;
  const part=hours.slice(b.i,b.i+3),q=f.ens[j>>1],votes=q.n>=10?q.f:null;
  const lift=part.some(x=>x.lift),p=max(part.map(x=>x.p)),humid=p>=60;
  const agree=next>=1-1e-6;
  const active=part.some(x=>x.storm);
  const thunder=b.thunder||lift||(active&&hi>=.5)||(agree&&humid&&hi>=3);
  const score=1.6*Math.log1p(hi)+2.4*Math.log1p(next)+.6*Math.log1p(Math.max(0,b.mm))+
    (agree?1.8:0)+(lift?2.6:0)+(thunder&&hi>=.2?.6:0)+(votes||0)*1.4;
  return {i:b.i,hi,next,agree,score,lift,thunder,active,p,values:b.values,votes,gust:b.gust};
 });
 const strongLift=hours.some(x=>x.i>=6&&x.i<=22&&(x.calm||x.focus));
 const squall=hours.some(x=>x.squall);
 const upper=max(hours.map(x=>x.p));
 const isolated=n===1&&contrast&&!gWide&&g<10;
 
 const priorDry=ok(previous)&&previous<1;
 const pulse=n===1&&priorDry&&peak<5&&peak>=1&&max(rows.map(b=>b.hi))>.8*peak&&edge>peak&&ePeak<.5&&ok(ePeak);
 const spatialMiss=contrast&&wetCount<=1&&g<1&&peak<5||pulse;
 const aloft=hours.some(x=>x.unstable);
 const drySurprise=peak<1&&strongLift&&!spatialMiss;
 const front=peak>=.5&&squall&&rows.some(b=>b.lift&&b.hi>=.5);
 const steadyLight=ok(e)&&e>=.5&&ok(oldE)&&oldE>=.5;
 const rainSignal=wetCount>=2||peak>=2||g>=1||steadyLight||drySurprise||front||peak>=.2&&ePeak>=.65||ePeak>=.8;
 const wet=!!(rainSignal&&!isolated&&!trendJump);
 const dryEdge=!wet&&(isolated||trendJump||edge>=1||aloft&&(edge>=.1||peak>0));
 const bypass=dryEdge?'Likely':spatialMiss||isolated||lowered&&contrast?'High':contrast||!wet&&aloft?'Possible':'Low';
 const near=formatNear50(f,top);
 const hot=rows.some(b=>b.hi>=4&&b.p>=50&&b.thunder);
 const sustained=duration.length>0;
 const punch=rows.some(b=>b.agree&&b.hi>=3&&b.thunder);
 const heavy=wet&&!spatialMiss&&(peak>=10||hot||punch||strongLift||front||gWide&&g>=3&&upper>=65||
   (g>=5&&edge>=8&&upper>=55)||(g>=1&&squall&&upper>=60));
 const very=heavy&&(peak>=15&&upper>=60||sustained||max(rows.map(r=>r.hi))>=10||g>=5&&gWide&&rows.some(b=>b.thunder&&b.hi>=5));
 const extreme=very&&sustained&&upper>=70&&peak>=20&&(edge>=30||totals.filter(t=>t>=10).length>=2);
 const band=!wet?0:extreme?5:very?4:heavy?3:peak>=3&&!spatialMiss?2:1;
 const risk=trendJump||isolated||spatialMiss;
 for(const b of rows){
  const meaningful=b.agree||b.hi>=1||b.lift&&!spatialMiss||b.votes>=.6;
  if(trendJump&&b.hi>=10)b.thunder=true;
  b.level=!wet?meaningful?'Qareeb storm':b.hi>=.1?'Kam imkaan':'Dry':
   spatialMiss?(b.hi>=.1?'Drizzle':'Kam imkaan'):
   band>=3&&(b.lift&&(!consensus||b.hi>=1)||b.agree&&b.hi>=3||b.hi>=4&&(!consensus||b.next>=.1))?'Tez mumkin':
   meaningful?(b.hi>=2||b.agree?'Darmiyani':'Halki'):b.hi>=.1?'Kam imkaan':'Dry';
 }
 const ranked=rows.slice().sort((x,y)=>y.score-x.score);
 const best=ranked[0],peakIx=(wet||dryEdge&&best.hi>=.5)&&best.score>0?best.i:null;
 const repeat=wet&&ranked.find(b=>Math.abs(b.i-best.i)>=6&&b.agree&&b.hi>=2&&rows.some(v=>v.i>Math.min(b.i,best.i)&&v.i<Math.max(b.i,best.i)&&v.hi<.1));
 const window=wet?duration.find(d=>d.i===peakIx||d.i+3===peakIx):null;
 const confidence=n<2||!ok(ePeak)||unstable||risk||peak-Math.min(...totals)>=10||wet&&ok(best.votes)&&best.votes<.3||wet&&(wetCount<2||!consensus||ePeak<.3)||!wet&&peak>=.1?'Low':
  wet&&wetCount>=3&&ePeak>=.7&&!contrast?'Higher':'Moderate';
 const reason=[];
 if(trendJump)reason.push('Pichli ECMWF run mein gaon aur aas paas 1 mm se kam tha. Nayi run mein bara izafa hua, lekin usi waqt doosre model ka signal kamzor hai.');
 if(isolated)reason.push('Sirf ek model mila. Qareebi point par kam az kam dugni barish hai. Storm ka core guzar sakta hai.');
 if(spatialMiss)reason.push('Tez hissa aas paas reh sakta hai. Gaon mein halki barish bhi mumkin hai.');
 if((drySurprise||front)&&peak<2&&!trendJump)reason.push('Model mein barish kam hai. Hawa aur nami ek jagah jama hone se achanak local storm ka signal mila.');
 if(drySurprise)reason.push('Pehle badal aas paas se guzar sakte hain. Baad mein local rain ka imkaan barhta hai.');
 if(window)reason.push(window.voters.join(' aur ')+' ne dono 3 ghante ke hisson mein barish dikhayi. Darmiyan mein waqfa mumkin hai.');
 if(extreme)reason.push('Lambi barish, zyada nami aur aas paas ya gaon mein bari miqdaar ka signal hai. Local total models se upar ja sakta hai.');
 if(!wet&&oldE>=3&&ok(e)&&e<.5)reason.push('Pichli ECMWF run mein barish thi. Nayi run mein signal kaafi kam hua hai. Kuch showers phir bhi mumkin hain.');
 if(!reason.length&&heavy)reason.push('Gaon ke rain signal aur mausami halaat mein tez shower ka imkaan hai. Exact mm aur waqt uncertain hain.');
 if(!reason.length&&dryEdge)reason.push('Gaon mein signal kamzor hai. Qareeb badal ban kar guzar sakte hain.');
 if(!reason.length)reason.push(wet?'Barish ka signal hai. Duration aur peak ka waqt badal sakta hai.':'Gaon mein barish ka mazboot signal nahi mila.');
 const burst=wet&&rows.some(b=>b.thunder&&(b.hi>=7.5||b.agree&&b.next>=2.5||b.lift&&b.hi>=.5));
 const detail=[drySurprise?'lift':'',front?'front':'',spatialMiss?'side':'',trendJump?'jump':'',isolated?'ring':'',sustained?'long':''].filter(Boolean).join(',');
 return {wet,band,bypass,burst,peak:peakIx,second:repeat?repeat.i:null,window,duration,confidence,rows,reason,detail,top,near,upper,previous,oldE,
  triggers:hours.filter(x=>x.lift).map(x=>x.i),risk,unstable,priorDry,wetCount,trendJump,
  gust:max(rows.map(r=>r.gust)),profile:!!ex,earlier:!!old};
}
function formatNear50(f,top){
 return f.names.flatMap((name,m)=>{
  if(!ok(top[m])||!ok(f.totals[m]))return [];
  const dir=f.ring.findIndex(r=>r.values[m]===top[m]);
  return [{name,dir,value:top[m],local:f.totals[m]}]
 }).sort((a,b)=>b.value-b.local-(a.value-a.local));
}

// TJ Rain 5.1 — relative hours only. Every array references the same local 24 h.
// This step does not accept an event date, ground observations or later runs.
const V51='5.1',V52='5.2',V53='5.3',V54='5.4',V55='5.5',V56='5.6',family51=v=>[V50,V51,V52,V53,V54,V55,V56].includes(v);
function interval51(a,i,n=3){
 const part=a?.slice(i,i+n);
 return part?.length===n&&part.every(x=>ok(x)&&x>=0)?sum(part):null
}
function timing51(q,f,h,ctx){
 const prior=ctx.prior, local=f.current[0], raw=q.peak;
 // Use a complete, aligned member trace. Native 3–6h totals may have
 // been distributed uniformly by memberSeries. These are supporting votes only.
 const en=ctx.packet?.ens?.hourly,offset=en?.time?.indexOf(f.t[0]);
 const aligned=offset>=0&&f.t.every((v,k)=>en.time[offset+k]===v);
 const mem=aligned?Object.keys(en).filter(k=>/^precipitation(_member\d+)?$/.test(k))
   .map(k=>en[k]?.slice(offset+1,offset+25)).filter(x=>interval51(x,0,24)!==null):[];
 const around=(ctx.packet?.near||[]).slice(1,9).map(r=>{
  const a=r?.hourly,j=a?.time?.indexOf(f.t[0]);
  if(!(j>=0)||!f.t.every((v,k)=>a.time[j+k]===v))return null;
  return a[rainKeys[0]]?.slice(j+1,j+25)
 });
 const open=k=>{
  const v=[h.cape?.[k],h.convective_inhibition?.[k],h.total_column_integrated_water_vapour?.[k],h.relative_humidity_850hPa?.[k],h.relative_humidity_700hPa?.[k]];
  return v.every(ok)&&v[0]>=500&&Math.abs(v[1])<=50&&v[2]>=50&&v[3]>=70&&v[4]>=70;
 };
 const blocks=q.rows.map((b,j)=>{
  const i=b.i,old=interval51(prior,i),g=interval51(local,i);
  const cnt=mem.filter(a=>interval51(a,i)>=.5-1e-6).length,n=mem.length;
  const support=n>=10&&cnt/n>=.30;
  const near=around.filter(a=>interval51(a,i)>=.1-1e-6).length;
  const active=seq(3).filter(k=>open(i+k)).length>=2;
  const other=b.values.slice(1).filter(ok);
  const multiDry=other.length>0&&other.every(x=>x<.1);
  return {i,old,g,cnt,n,support,near,active,multiDry};
 });
 // Avoid treating a wet boundary as the beginning of a new storm.
 const carry=q.wet&&ok(ctx.edge)&&ctx.edge>=1&&local?.[0]>=1&&local[0]>=.6*blocks[0].g;
 const eligible=q.wet&&!q.risk&&q.bypass!=='High'&&q.bypass!=='Likely';
 const shifts=[];
 for(let j=0;j<blocks.length;j++){
  const b=blocks[j],row=q.rows[j];
  if(!eligible||!ok(b.old)||!ok(b.g)||b.g>=.1||row.hi>=.1||b.old<1||b.multiDry||!b.active||!b.support)continue;
  // A run lost the local signal, but shifted it into an adjacent block.
  // Deep moisture alone, or a single older forecast, cannot override dry.
  const neighbor=[blocks[j-1],blocks[j+1]].filter(x=>x&&x.g>=1&&x.near>=2&&ok(x.old)&&x.g>x.old).sort((a,b)=>b.g-a.g)[0];
  if(!neighbor)continue;
  const pairStart=Math.min(b.i,neighbor.i);
  const pairs=mem.filter(x=>interval51(x,pairStart,6)>=1-1e-6).length;
  if(pairs<.4*mem.length)continue;
  row.level='Rain possible';row.thunder=true;
  const side=blocks[j+(neighbor.i>b.i?-1:1)];
  // Distinguish the earliest supported shower from the model maximum.
  const starter=side&&side.active&&!side.multiDry&&side.near>=3&&side.g>=.3&&side.i<b.i?side:null;
  if(starter&&starter.g<1){
   q.rows[j-1].level='Shower mumkin';q.rows[j-1].thunder=true;
  }
  const start=starter?starter.i:pairStart;
  const end=starter?b.i+3:pairStart+6;
  let focus=null;
  if(starter&&ctx.nativeHours){
   const candidates=seq(3).map(k=>start+k).filter(k=>open(k)&&local[k]>=.2&&around.filter(a=>a?.[k]>=.1).length>=2);
   if(candidates.length)focus=candidates.sort((i,j)=>local[j]-local[i])[0];
  }
  shifts.push({start,end,focus,gap:b.i,shifted:neighbor.i,support:pairs,n:b.n});
 }
 const signal=shifts.sort((x,y)=>y.support-x.support||x.start-y.start)[0]||null;
 const separated=(a,b)=>blocks.some(x=>x.i>Math.min(a,b)&&x.i<Math.max(a,b)&&q.rows[x.i/3].hi<.1&&(!ok(x.old)||x.old<.1));
 const fresh=!!(signal&&carry&&raw===0&&signal.start>=6&&separated(0,signal.start)&&!q.window);
 let alt=null;
 if(eligible&&!ok(q.second)&&ok(raw)){
  // A second spell is possible with a single deterministic model only if
  // members and a second cycle or the shifted pair support a separate episode.
  const v=blocks.filter(b=>Math.abs(b.i-raw)>=6&&b.g>=1&&!b.multiDry&&b.near>=2&&b.support&&
    (b.old>=1||shifts.some(s=>s.shifted===b.i))&&separated(raw,b.i))
   .sort((a,b)=>b.g-a.g)[0];
  alt=v?v.i:null;
 }
 const t={blocks,carry,before:ctx.edge,signal,shifts,fresh,alt,prior:!!prior};
 if(shifts.length){
  q.confidence='Low';
  for(const x of shifts){
   const b=blocks[x.gap/3];
   q.reason.unshift(f.span(x.gap,3)+' mein pichli GFS run '+nice(b.old)+' mm, nayi '+nice(b.g)+' mm. Hawa mein nami aur GEFS ka signal hai. Rain possible hai. Waqfa bhi aa sakta hai.');
  }
 }
 if(carry)q.reason.unshift('Pichle din ke aakhri ghante mein GFS ka andaza '+nice(ctx.edge)+' mm tha. Shuru ki barish pichle spell ka hissa ho sakti hai.');
 if(fresh)q.reason.unshift('Naya spell '+f.span(signal.start,3)+' mein shuru ho sakta hai.');
 q.timing=t;
 return t
}
function primary51(q){
 const t=q.timing;
 if(t?.fresh)return {i:t.signal.start,n:t.signal.end-t.signal.start};
 return q.window?{i:q.window.i,n:6}:ok(q.peak)?{i:q.peak,n:3}:null
}
function second51(q){return ok(q.second)?q.second:q.timing?.alt??null}
// A time in My tests is graded against the start interval, never against
// the wider watch or a post-hoc list of all possible showers.
function start51(q){
 const t=q.timing;
 if(q.watch53||q.peakOffset||q.laterWatch||!t||!q.wet||!ok(q.peak)||q.local52?.split||q.local52?.focus&&!q.local52.focus.other)return null;
 if(t.fresh)return t.signal.start;
 const plausible=j=>q.rows[j].agree||q.rows[j].lift&&q.rows[j].hi>=.5||
   t.blocks[j].g>=.3&&(t.blocks[j].support||t.blocks[j].old>=1);
 let j=q.peak/3;
 if(!plausible(j)||q.risk)return null;
 while(j>0&&plausible(j-1))j--;
 if(j===0&&t.carry)return null;
 return j*3;
}
function nearby52(f,ctx){
 const out=[];
 for(let m=0;m<f.names.length;m++){
  if(!ok(f.totals[m]))continue;
  const points=(ctx.packet.near||[]).slice(1,9).map(p=>{
   const h=p?.hourly,j=h?.time?.indexOf(f.t[0]);
   if(!(j>=0)||!f.t.every((v,k)=>h.time[j+k]===v))return null;
   return h[rainKeys[m]]?.slice(j+1,j+25);
  });
  if(points.length!==8||points.some(x=>interval51(x,0,24)===null))continue;
  for(const b of f.blocks){
   const local=b.values[m];if(!ok(local))continue;
   const mm=points.map(z=>interval51(z,b.i)),high=max(mm),gap=high-local;
   const count=mm.filter(v=>v>=1).length;
   out.push({i:b.i,m,dir:mm.indexOf(high),high,local,gap,count,
    side:high>=2&&gap>=1.5&&high>=1.5*local&&(high>=4||count>=2)});
  }
 }
 return out;
}
// Compare simultaneous precipitation, not just 24-hour model totals.
function compareTime52(q,f){
 const peaks=f.totals.flatMap((total,m)=>{
  if(!ok(total)||total<2||q.rows.some(b=>!ok(b.values[m])))return [];
  const v=q.rows.map(b=>b.values[m]),hi=max(v);
  return [{m,i:v.indexOf(hi)*3,v,total}];
 });
 if(peaks.length<2)return null;
 let overlap=0;
 for(let j=1;j<peaks.length;j++)for(const a of peaks.slice(0,j)){
  const b=peaks[j];
  overlap=Math.max(overlap,sum(a.v.map((v,k)=>Math.min(v,b.v[k])))/Math.min(a.total,b.total));
 }
 const span=peaks.map(p=>p.i),apart=max(span)-Math.min(...span);
 return {overlap,peaks:peaks.map(({i,m})=>({i,m})),split:apart>=6&&overlap<.25&&!q.rows.some(r=>r.agree)};
}
// A concentrated 2-hour pulse can straddle a 3-hour bin edge. Require
// support from the prior run of that model or a second model. The hours
// refer to accumulation ends, not the hour the convection index peaks.
function focus52(q,f,old,ctx){
 if(!q.wet||q.risk||q.timing.fresh||!ok(q.peak)||q.window||!ctx.nativeHours)return null;
 const candidates=[];
 for(let m=0;m<f.current.length;m++){
  const rain=f.current[m];
  if(interval51(rain,0,24)===null)continue;
  const prev=m===1?old?.points?.[0]:m===0?ctx.prior:null;
  for(let k=3;k<24;k+=3){
   if(q.peak!==k&&q.peak!==k-3)continue;
   const i=k-1,a=rain[i],b=rain[k],pair=sum([a,b]);
   if(Math.min(a,b)<1||pair<4||pair<.65*interval51(rain,k-3,6))continue;
   const before=interval51(prev,i,2);
   const other=f.current.some((r,n)=>n!==m&&interval51(r,i,2)>=1);
   if(!(before>=1||other))continue;
   candidates.push({i,n:2,m,a,b,pair,before,other});
  }
 }
 return candidates.sort((a,b)=>b.pair-a.pair)[0]||null;
}
// Rank a short convective burst separately from the multi-model rain peak.
// Use the weaker of wind/moisture convergence, with local rain, independent
// timing support, sufficient instability, moisture and a weak cap.
function burst52(q,f,ex,old,ctx,focus){
 if(!q.wet||q.band<3||q.risk)return null;
 if(focus&&q.burst)return {i:focus.i,n:focus.n,kind:'focus'};
 const candidates=[];
 for(const [j,b] of q.rows.entries()){
  const t=q.timing.blocks[j];
  if(!b.thunder||b.hi<2.5)continue;
  const prior=interval51(old?.points?.[0],b.i);
  const stable=prior>=1&&b.values[1]>=2.5;
  const supported=b.agree||stable||t.support&&t.old>=1&&t.g>=2.5;
  if(!supported)continue;
  const active=(ex?.hours||[]).slice(b.i,b.i+3).map(row=>{
   const [pw,cape,cin,w,c,m]=row;
   return [pw,cape,cin,c,m].every(ok)&&pw>=55&&cape>=750&&Math.abs(cin)<=25?Math.min(c,m):0;
  });
  const conv=max(active),direct=b.agree&&b.next>=2.5&&b.active&&b.p>=60;
  if(!(conv>=4&&b.values[1]>=2.5||direct))continue;
  const score=Math.min(12,Math.max(0,conv||0))+Math.log1p(b.hi)+(b.gust>=45?1:0)+(direct?1:0);
  candidates.push({i:b.i,n:3,kind:conv>=4?'wind':'direct',conv,score});
 }
 return candidates.sort((a,b)=>b.score-a.score)[0]||null;
}
// Look for a simultaneous displacement on independent model grids.
// Adjacent compass sectors only. Do not label the bearing as storm motion.
function commonSide52(cells){
 const candidates=cells.filter(c=>c.high>=1.5&&c.local<=.5&&c.gap>=1);
 const pairs=[];
 for(const [j,a]of candidates.entries())for(const b of candidates.slice(0,j)){
  const d=Math.abs(a.dir-b.dir);
  if(a.i===b.i&&a.m!==b.m&&(a.side||b.side)&&(d<=1||d===7))pairs.push([a,b].sort((p,r)=>r.gap-p.gap));
 }
 return pairs.sort((a,b)=>b[1].gap-a[1].gap)[0]||null;
}
function refine52(q,f,h,ex,old,ctx){
 const cells=nearby52(f,ctx),byGap=(a,b)=>b.gap-a.gap;
 const strong=cells.filter(z=>z.side).sort(byGap);
 const pair=commonSide52(cells),peak=max(cells.map(z=>z.high)),best=pair?.[0]||strong[0],name=z=>f.names[z.m];
 const complete=cells.length>0&&cells.length===8*f.totals.filter(ok).length;
 const group=compareTime52(q,f),split=q.wet&&!!group?.split;
 const info=q.local52={complete,peak,group,split,focus:null,burst:null,side:best||null,pair,near:null};
 if(!q.wet){
  // Do not turn traces, high PWAT or dry gusts into a bypass.
  const core=best||(q.trendJump?cells.filter(c=>c.high>=4).sort((a,b)=>b.high-a.high)[0]:null);
  // Small co-occurring rain hints under a very unstable, nearly uncapped
  // column justify a watch only. They never imply a likely bypass.
  const marginal=q.rows.find((b,j)=>b.hi<.5&&q.timing.blocks[j].cnt>0&&
    cells.filter(z=>z.i===b.i&&z.high>=.25&&z.gap>=.2).length>=2&&
    seq(3).some(k=>{
     const t=b.i+k,cin=h.convective_inhibition?.[t];
     return h.cape?.[t]>=1200&&ok(cin)&&Math.abs(cin)<=25&&h.relative_humidity_700hPa?.[t]>=70;
    }));
  const watch=core||marginal;
  q.bypass=core?'Likely':marginal?'Possible':complete?'No signal':'Unknown';
  q.peak=watch?.i??null;
  info.near=core?'Storm nearby':marginal?'Weak cell watch':!complete?'Data incomplete':peak>=.5?'Light rain possible':peak>0?'Trace only':'No rain signal';
  if(!core){
   q.reason=q.reason.filter(x=>!x.startsWith('Gaon mein signal kamzor hai.'));
   q.reason.unshift(marginal?'Do models mein aas paas halki barish aur hawa mein instability hai. Cell banne ka kamzor imkaan hai.':
    complete?'Gaon ke qareeb kisi bhi 3h window mein storm ka wazeh signal nahi. '+(peak>0?'Qareebi maximum '+nice(peak)+' mm / 3h hai.':''):'Qareebi data adhoora hai. Bypass ka faisla nahi ho saka.');
   if(marginal||!complete)q.confidence='Low';
  }else{
   info.side=core;
   q.reason.unshift(f.span(core.i,3)+' mein '+name(core)+' ka qareebi signal '+compass50[core.dir]+' mein '+nice(core.high)+' mm hai. Gaon mein '+nice(core.local)+' mm.');
  }
  for(const r of q.rows){
   if(strong.some(z=>z.i===r.i)||core?.i===r.i)r.level='Qareeb storm';
   else {r.level=marginal?.i===r.i?'Qareeb cell mumkin':r.hi>=.1?'Kam imkaan':'Dry';r.thunder=false;}
  }
  return;
 }
 if(split){
  q.confidence='Low';
  const msgs=group.peaks.map(p=>name(p)+' '+f.span(p.i,3));
  const concentrated=strong.length>0&&strong.some(c=>c.high>=3);
  if(concentrated&&q.bypass==='Low')q.bypass='Possible';
  if(concentrated&&!q.triggers.length&&!q.duration.length&&q.band===3&&max(f.totals)<10&&max(q.rows.map(b=>b.hi))<6){
   q.band=2;
   for(const r of q.rows)if(r.level==='Tez mumkin')r.level='Darmiyani';
   q.reason=['Gaon mein halki ya darmiyani barish mumkin hai. Tez hissa qareeb se guzar sakta hai.'];
  }
  q.reason.unshift('Models mein waqt ka farq hai. '+msgs.join(' aur ')+'. Inhein do pakke spells na samjhein.');
 }else if(!best&&complete&&!q.risk&&q.bypass==='Possible')q.bypass='Low';
 if(pair){
  if(q.bypass==='Low')q.bypass='Possible';
  q.reason.push(f.span(pair[0].i,3)+' mein dono models mein gaon se zyada barish qareebi points par hai. Tez hissa gaon se bahar reh sakta hai.');
 }
 if(!cells.length)q.bypass='Unknown';
 info.near=!complete?'Data incomplete':best?'Heavier nearby':peak>=1?'Rain nearby':peak>0?'Weak signal':'No rain signal';
 info.focus=focus52(q,f,old,ctx);
 if(info.focus){
  const x=info.focus;
  q.reason.unshift(name(x)+' mein '+f.span(x.i,2)+' ke do ghanton mein '+nice(x.a)+' aur '+nice(x.b)+' mm hain. '+(x.before>=1?'Pichli run mein bhi isi waqt barish thi.':'Ek aur model mein bhi barish hai.')+' Shuruaat ka waqt badal sakta hai.');
 }
 info.burst=burst52(q,f,ex,old,ctx,info.focus);
 if(info.burst){
  const b=info.burst;
  q.burst=true;
  if(b.kind!=='focus'){
   const r=q.rows[b.i/3];
   r.level='Tez shower mumkin';
   q.reason.unshift(f.span(b.i,b.n)+' mein chhoti tez barish ka imkaan hai. '+(b.kind==='wind'?'Nami aur hawa ke ikattha hone ka signal mila.':'Do models mein barish aur garaj ke liye saazgar halaat hain.')+' Exact minute maloom nahi.');
  }
 }
}
function timingLabel52(q,span=span50){
 const x=q.local52;if(!x)return null;
 if(q.ensemble55)return q.ensemble55.multiple?'Uncertain':span(q.ensemble55.i,3);
 if(q.near54)return span(q.near54.i,q.near54.n);
 if(q.watch53)return window53(q,span);
 if(x.focus)return span(x.focus.i,x.focus.n);
 if(x.split)return 'Models differ';
 if(!q.wet&&!ok(q.peak))return x.complete?'No signal':'Unknown';
 return null;
}
function detailRows52(q,span=span50){
 const x=q.local52;if(!x)return [];
 const out=[['Nearby rain',x.near]];
 if(q.watch53?.fading)out.push(['IFS weakening',span(q.watch53.fading.i,2)]);
 if(x.split){
  for(const z of x.group.peaks)out.push([['GFS','ECMWF','ICON'][z.m]+' window',span(z.i,3)]);
 }
 if(x.focus)out.push(['Rain focus',span(x.focus.i,x.focus.n)]);
 if(x.burst)out.push(['Brief downpour watch',span(x.burst.i,x.burst.n)]);
 if(x.pair)out.push(['Bypass watch',span(x.side.i,3)],['Model locations',x.pair.map(p=>['GFS','ECMWF','ICON'][p.m]+' '+compass50[p.dir]).join(' · ')]);
 else if(x.side&&(q.bypass==='Likely'||q.bypass==='Possible'||q.bypass==='High'))out.push(['Nearby contrast',compass50[x.side.dir]+' · '+span(x.side.i,3)]);
 return out;
}
function refine53(q,f,h,ex,old,ctx){
 const [g,e,icon]=f.totals;
 if(!q.wet||q.band!==1||q.risk||q.triggers.length||q.burst||q.duration.length||
    q.timing.signal||q.timing.carry||!ok(q.peak)||ok(q.second)||
    !ok(g)||g>=.5||!ok(e)||e<.5||e>=3||ok(icon)&&icon>=.5||
    ok(q.previous)&&q.previous>=1||ok(q.oldE)&&q.oldE>=3)return;
 const rain=f.current[1];
 if(interval51(rain,0,24)===null)return;
 const parts=q.rows.filter(b=>ok(b.values[1])&&b.values[1]>=.25-1e-6);
 if(!parts.length||!parts.some(b=>b.i===q.peak))return;
 // Count the 6h and approximate 3h evidence as one ensemble. Timing
 // alignment matters. A wetter, unrelated night cannot validate noon.
 for(const b of parts){
  const j=b.i/3, t=q.timing.blocks[j],v=f.ens[j>>1];
  if(!v||v.n<10||!ok(v.f)||v.f>=.15||!t||t.n<10||t.cnt/t.n>=.2||
     !ok(b.values[0])||b.values[0]>=.25||ok(b.values[2])&&b.values[2]>=.25||
     t.active||b.lift||b.agree||t.old>=.5)return;
  // Protect weak totals with a coherent local convergence signal.
  const hours=ex?.hours?.slice(b.i,b.i+3)||[];
  if(hours.some(a=>a&&a[4]>=2&&a[5]>=2))return;
 }
 if(q.rows.some(b=>b.thunder&&!parts.includes(b)||b.votes>=.5))return;
 const j=q.peak/3,v=f.ens[j>>1],first=parts[0].i,last=parts[parts.length-1].i;
 if(last-first>3)return; // Do not join separate weak showers.
 const info=q.watch53={i:first,n:last-first+3,period:(j>>1)*6,count:v.count,members:v.n,
  fading:null,focus:null};
 const maxH=max(rain),k=rain.indexOf(maxH);
 // Use hourly detail only if the previous IFS run agrees on the pulse.
 // An hourly precipitation value covers [k,k+1), wind is instantaneous.
 if(ctx.nativeHours&&k>=first&&k<last+3&&maxH>=.3){
  const start=k>first&&rain[k-1]>rain[k+1]?k-1:k;
  const pair=interval51(rain,start,2),prev=interval51(old?.points?.[0],start,2);
  if(start+2<=last+3&&pair>=e*.5&&prev>=.25&&rain[start]>=.2&&rain[start+1]>=.2)
   info.focus={i:start,n:2,pair,prev};
  const spread=i=>{
   const a=ex?.hours?.[i];
   return a&&ok(a[4])&&ok(a[5])&&a[4]<=-2&&a[5]<=-2;
  };
  const earlier=ex?.hours?.slice(first,k+1).some(a=>a&&a[4]>0&&a[5]>0);
  for(let i=k+1;earlier&&i<=k+2&&i+2<24;i++){
   if(spread(i)&&spread(i+1)&&rain[i]<=maxH&&rain[i+1]<=rain[i]&&rain[i+2]<rain[i+1]&&
      rain[i+2]<=.5*maxH&&max(rain.slice(i+2))<=.5*maxH){
    info.fading={i,n:2};break;
   }
  }
 }
 q.confidence='Low';
 for(const b of parts){
  b.level='Halki mumkin';
  b.thunder=false;
 }
 if(!q.local52.side&&q.local52.complete&&q.local52.peak<2){
  q.bypass='No signal';q.local52.near='Weak signal';
 }
 q.reason=[(ok(q.oldE)&&q.oldE>=.5?'ECMWF ki dono runs mein halki barish hai. Dono ek hi model ki hain. ':'Halki barish ka signal sirf ECMWF mein hai. ')+
  'GFS ka signal kamzor hai. '+f.span(info.period,6)+' mein GEFS ke '+v.count+'/'+v.n+' members mein 1 mm ya zyada hai. Gaon mein halki boondein mumkin hain. Garaj ka wazeh signal nahi.'];
 if(info.fading)q.reason.push(f.span(info.fading.i,2)+' mein IFS ke mutabiq hawa aur nami phailne lagti hain aur barish ka signal kam hota hai. Is se kisi cell ka khatam hona sabit nahi hota.');
}
function window53(q,span=span50){
 const w=q.watch53?.focus||q.watch53;
 return w?span(w.i,w.n):null;
}
function localCall53(q){return q.watch53||q.peakOffset?'Possible · uncertain':q.wet?'Yes':'Dry favoured'}

const V50='5.0', bands50=['Dry','Light','Moderate','Heavy','Very heavy','Extreme'];
// Candidate change for the 5.3 tester. Insert at the end of the v5.3
// refinement, after refine53() and before building the UI summary.
// Only the forecast and prior runs enter this decision. No dates, labels,
// location, satellite observations, or measured outcomes enter the rule.
function checkGFSOnly(q, f) {
  const [gfs, ifs, icon] = f.totals;
  const dry = v => Number.isFinite(v) && v>=0 && v<.1;
  if (!q.wet || q.band!==1 || q.watch53 || q.risk || q.burst ||
      q.triggers.length || q.duration.length || !q.profile || !q.earlier ||
      q.timing?.signal || q.timing?.carry || !q.timing?.prior ||
      !q.local52?.complete || q.local52.side || q.local52.focus ||
      q.local52.burst || q.local52.split || q.bypass!=='Low' ||
      !Number.isFinite(q.peak) || Number.isFinite(q.second) ||
      !(gfs>=1 && gfs<3) || !dry(ifs) || !dry(q.oldE) || !dry(q.previous) ||
      (Number.isFinite(icon) && !dry(icon))) return false;
  // Require a truly dry IFS ring. An unavailable ICON provides no vote.
  if (f.ring.length!==8 || f.ring.some(b => !dry(b.values[1]) ||
      (Number.isFinite(icon) && !dry(b.values[2])))) return false;
  const j=q.peak/3;
  const peak=q.timing.blocks[j];
  // The 3h and 6h views come from one ensemble. Check them once as
  // a consistency condition. Do not add the two counts as extra votes.
  if (!peak || peak.g<.8*gfs || f.ens.length!==4 || q.timing.blocks.length!==8 ||
      f.ens.some(v=>v.n!==31 || v.count!==0) ||
      q.timing.blocks.some(b=>b.n!==31 || b.cnt!==0 || !dry(b.old) || b.active) ||
      q.rows.some(b=>b.agree || b.lift || b.thunder || b.active)) return false;
  q.gfsOnly={i:q.peak,modelMM:peak.g};
  q.wet=false;
  q.band=0;
  q.peak=null;
  q.bypass='No signal';
  q.local52.near='Weak signal · GFS only';
  q.confidence='Low';
  q.reason=['Barish ka naya signal sirf GFS mein hai. Pichli GFS aur dono ECMWF runs dry hain. GEFS ya local trigger se support nahi mili. Gaon dry rehne ka imkaan zyada hai.'];
  q.rows.forEach(b=>{b.level=b.hi>=.1?'Kam imkaan':'Dry';});
  return true;
}

// Experimental rules for forecast replays. The data must be relative to
// the same PKT day. No observation or date is available to this screen.
function screenShortIFS(q, f, h, ex, ctx) {
 const good = Number.isFinite;
 const dry = x => good(x) && x>=0 && x<.1;
 const [g,e,icon]=f.totals;
 // Examine a weak IFS-only forecast lifted to Heavy by one trigger.
 // Do not touch strong, persistent, multi-model, or missing profiles.
 if (!ctx?.nativeHours || !q.wet || q.watch53 || q.band!==3 ||
     q.detail!=='front' || q.triggers.length!==1 || !good(q.peak) ||
     !dry(g) || !good(e) || e<.5 || e>=1 || good(icon) && !dry(icon) ||
     !dry(q.oldE) || !dry(q.previous) || !q.earlier || !q.profile ||
     q.risk || q.duration.length || good(q.second) || q.timing?.signal ||
     q.timing?.carry || !q.timing?.prior || !q.local52?.complete ||
     q.local52?.pair || q.local52?.burst || q.local52?.focus ||
     q.local52?.split || q.rows.some(b=>b.agree || b.i!==q.peak && (b.thunder || b.hi>=.1))) return false;
 const k=q.triggers[0], b=q.peak/3, six=f.ens[b>>1], three=q.timing.blocks[b];
 if (k<q.peak || k>=q.peak+3 || k>=23 || !six || !three ||
     six.n!==31 || three.n!==31 || six.count!==0 || three.cnt!==0 ||
     three.active || f.ens.some(v=>v.n!==31 || v.f>=.15) ||
     !f.ring.every(n=>dry(n.values[0]) && (!good(icon)||dry(n.values[2])))) return false;
 const air=ex?.hours?.[k], after=ex?.hours?.[k+1];
 const rh=h.relative_humidity_700hPa?.[k], pw=h.total_column_integrated_water_vapour?.[k];
 // The weak, brief trigger must reverse in the same forecast run.
 // A reversal is evidence of short duration, not proof of no storm.
 if (!air || !after || ![air[4],air[5],after[4],after[5],rh,pw].every(good) ||
     air[4]<10 || air[5]<10 || after[4]>-2 || after[5]>-2 ||
     rh<0 || pw<0 || rh>=40 || pw>=45) return false;
 // Preserve the raw trigger and all model amounts. The display is a
 // conditional risk interpretation, separate from the archived inputs.
 const side=q.local52.side;
 q.shortIFS={trigger:k,window:q.peak,amount:e};
 q.wet=false; q.band=0; q.burst=false; q.confidence='Low';
 q.bypass=side?'Possible':'No signal';
 q.local52.near=side?'Weak watch · ECMWF only':'Weak signal · ECMWF only';
 if(!side)q.peak=null;
 for(const row of q.rows){
   row.level=side && row.i===side.i?'Qareeb shower mumkin':row.hi>=.1?'Kam imkaan':'Dry';
   row.thunder=false;
 }
 q.reason=['Sirf ECMWF mein halki barish ka signal hai. Hawa aur nami ek ghante ke liye ikatthi hoti hain. GFS mein darmiyani satah par nami kam hai aur GEFS se us waqt tasdeeq nahi mili. Gaon mein barish ka imkaan kam hai.'];
 return true;
}

// Experimental reporting change only. Reads the PKT peak block and the
// ensemble fields for that block. Neither the weather observations nor
// the case date are passed to it.
function peakOffsetNotice(q, f) {
 const good=Number.isFinite, side=q.local52?.side, hr=q.peak;
 if(!q.wet || q.watch53 || q.band!==3 || q.bypass!=='Low' ||
    !q.local52?.complete || q.local52.split || q.local52.pair ||
    !side?.side || !Number.isInteger(hr) || hr%3!==0 || side.i!==hr ||
    q.duration.length || good(q.second) || q.timing?.signal || q.timing?.carry) return false;
 const j=hr/3, b=q.rows[j], t=q.timing?.blocks[j], six=f.ens[j>>1];
 if(!b?.lift || b.agree || b.i!==hr || t?.i!==hr ||
    t.n!==31 || t.cnt!==0 || six?.n!==31 || !Number.isInteger(six.count) ||
    six.count<0 || six.count/six.n>=.15) return false;
 // Use only available models. An absent ICON gives zero information.
 const vals=b.values, m=side.m;
 if(!Array.isArray(vals) || !good(vals[m]) || vals[m]<.5 ||
    !good(side.high) || !good(side.local) || Math.abs(side.local-vals[m])>1e-5 ||
    side.high<2*side.local || !f.names[m] || !compass50[side.dir] ||
    vals.filter(good).length<2 || vals.some((x,i)=>good(x) && (x<0 || (i!==m && x>=.5))) ||
    !vals.every((x,i)=>good(x)===good(f.totals[i]))) return false;
 q.peakOffset={hour:hr,model:f.names[m],sector:compass50[side.dir],
               local:side.local,near:side.high,ensemble3h:t.cnt,ensemble6h:six.count};
 q.bypass='Possible';
 q.reason.unshift(span50(hr)+' mein '+f.names[m]+' ka zyada zor '+compass50[side.dir]+
   ' ki taraf hai ('+nice(side.high)+' mm, gaon '+nice(side.local)+' mm). '+
   'Doosre available models se gaon ke liye isi waqt tasdeeq kam hai. Tez hissa gaon ke paas se guzar sakta hai.');
 // Keep the binary decision, storm risk, model amounts and score unchanged.
 return true;
}

// Experimental display note. Only aligned forecasts enter this function.
// GEFS six-hour windows give a common time scale. Two forecasts may
// have traces in different parts of the same block. This is NOT agreement
// about the same hour, nor is a watch a prediction of a separate spell.
function laterWindow(q,base,ex,old,ctx) {
 const good=Number.isFinite, side=q.local52?.side;
 if(!ctx?.nativeHours || !q.wet || q.watch53 || q.bypass!=='High' ||
    !q.local52?.complete || !side?.side || side.i!==q.peak ||
    q.local52.split || q.local52.pair || q.local52.focus || q.local52.burst ||
    q.duration.length || good(q.second) || q.timing?.signal || q.timing?.carry ||
    !q.timing?.prior || !good(ex?.ms) || !good(old?.ms) || ex.ms-old.ms!==12*3600000 ||
    !Number.isInteger(q.peak) || q.peak<0 || q.peak%3!==0) return null;
 const current=q.rows[q.peak/3],peak6=Math.floor(q.peak/6),vote=base.ens[peak6];
 if(current?.agree || current?.i!==q.peak || vote?.n!==31 || vote.count!==0 ||
    current.values.filter(good).filter(v=>v>=.5).length!==1) return null;
 // Require that the previous GFS and IFS had little or no local rain
 // at the new peak. Adjacent times in the same storm can differ.
 const previous=old?.points?.[0];
 const valid=(s,i,n)=>Array.isArray(s)&&s.length>=i+n&&s.slice(i,i+n).every(x=>good(x)&&x>=0);
 const total=(s,i,n)=>s.slice(i,i+n).reduce((v,x)=>v+x,0);
 if(!valid(previous,0,24)||!valid(ctx.prior,0,24)||
     !valid(base.current[0],0,24)||!valid(base.current[1],0,24)||
     Math.max(total(previous,q.peak,3),total(ctx.prior,q.peak,3))>=.5) return null;
 const cells=nearby52(base,ctx), out=[];
 for(let j=peak6+1;j<4;j++){
   const from=6*j, ens=base.ens[j];
   if(ens?.n!==31||!Number.isInteger(ens.count)||ens.count<1||ens.count>31)continue;
   const local=base.current.slice(0,2).map(values=>total(values,from,6));
   const earlier=[ctx.prior,previous].map(values=>total(values,from,6));
   const block=q.rows.slice(2*j,2*j+2);
   if(Math.min(...local)<.1-1e-6 || Math.max(...earlier)<1 ||
      !block.some(b=>b.lift&&b.thunder) || cells.some(c=>c.i>=from&&c.i<from+6&&c.side))continue;
   out.push({from,local,earlier,count:ens.count,n:ens.n,triggerHours:q.triggers.filter(t=>t>=from&&t<from+6)});
 }
 // Do not pick a winner if several later windows compete.
 if(out.length!==1)return null;
 q.laterWatch=out[0];
 return out[0];
}
function watchDisplay(q,b){
 const w=q.laterWatch;
 if(!w || b.i<w.from || b.i>=w.from+6)return null;
 return b.lift?'Shower possible · timing uncertain':'Rain possible · timing uncertain';
}

// The inputs are forecasts only. All PKT blocks are relative to the target
// day. A possible miss at the village is a separate question from rain.
// Require nearby rain across consecutive periods and moisture/instability
// at the SAME time, with at least one GEFS vote in the stronger period.
function nearWatch54(q,f,h,ctx){
 const good=Number.isFinite;
 if(q.wet||q.watch53||q.risk||q.bypass!=='No signal'||q.local52?.side||
    !q.local52?.complete||!q.profile||q.triggers.length||q.timing?.signal||
    !q.timing?.prior||!ctx?.nativeHours||q.timing.carry||
    !f.totals.slice(0,2).every(x=>good(x)&&x>=0&&x<.5)||
    f.totals.some(x=>good(x)&&x>=.5))return false;
 const open=k=>{
  const vals=[h.cape?.[k],h.convective_inhibition?.[k],h.total_column_integrated_water_vapour?.[k],
   h.relative_humidity_700hPa?.[k],h.relative_humidity_850hPa?.[k]];
  if(!vals.every(good))return false;
  const [cape,cin,pw,r7,r8]=vals;
  return cape>=750 && Math.abs(cin)<=50 && pw>=55 && r7>=70 && r7<=100 && r8>=50 && r8<=100;
 };
 const cells=nearby52(f,ctx).filter(c=>c.m===0);
 if(cells.length!==8)return false;
 const options=[];
 for(let j=0;j<8;j++){
  const c=cells[j], t=q.timing.blocks[j], e=f.ens[j>>1];
  if(!t||c.i!==j*3||t.i!==c.i||!Array.from({length:3},(_,k)=>open(c.i+k)).some(Boolean)||
     t.near<3||!good(t.near)||t.n!==31||e?.n!==31||!good(t.cnt)||!good(e.count)||
     !good(c.local)||c.local>=.5||c.local<0||!good(c.high)||c.high<.25||c.high-c.local<.25)continue;
  options.push({c,t,e});
 }
 const primary=options.filter(({c,t,e})=>c.high>=.5&&t.cnt>=1&&e.count>=1&&
     options.some(b=>Math.abs(c.i-b.c.i)===3)).sort((a,b)=>b.c.gap-a.c.gap)[0];
 if(!primary)return false;
 const c=primary.c,adj=options.filter(b=>Math.abs(c.i-b.c.i)===3).sort((a,b)=>b.c.high-a.c.high)[0].c;
 const start=Math.min(adj.i,c.i),end=start+6;
 q.near54={i:start,n:6,peak:c.i,dir:c.dir,high:c.high,local:c.local};
 q.peak=c.i;q.bypass='Possible';q.confidence='Low';
 q.local52.near='Weak shower signal · '+compass50[c.dir];
 q.reason=[span50(start,6)+' mein qareeb showers ka kamzor signal hai. '+span50(c.i)+' mein GFS ka zyada zor '+compass50[c.dir]+' ki taraf hai ('+mm50(c.high)+', gaon '+mm50(c.local)+').',
  'Gaon dry reh sakta hai. Badal paas se guzar sakte hain ya kamzor par sakte hain. Storm ka rasta aur shiddat ghair yaqini hain.'];
 for (const b of q.rows)if(b.i>=start&&b.i<end)b.level='Qareeb shower mumkin';
 return true;
}
function refine54(q,f,h,ex,old,ctx){
 const screened=checkGFSOnly(q,f)||screenShortIFS(q,f,h,ex,ctx);
 if(!screened){
  if(peakOffsetNotice(q,f)){
   q.confidence='Low';
   const b=q.rows[q.peak/3];b.level='Qareeb tez shower mumkin';
  }else if(laterWindow(q,f,ex,old,ctx)){
   const w=q.laterWatch;
   q.reason.unshift(span50(w.from,6)+' ka waqt bhi dekhein. Is dauran pichli run mein ECMWF '+mm50(w.earlier[1])+' aur GFS '+mm50(w.earlier[0])+' tha. Ab dono ke signals halkay hain. GEFS '+w.count+'/'+w.n+'. Alag spell ya tez barish ki tasdeeq nahi.');
   for(const b of q.rows){const msg=watchDisplay(q,b);if(msg)b.level=msg;}
   q.confidence='Low';
  }else nearWatch54(q,f,h,ctx);
 }
 if(q.shortIFS||q.gfsOnly){
   q.second=null;q.window=null;q.duration=[];
 }
 // Extra cloud coverage is display-only. A missing field is not clear sky.
 if(Array.isArray(ex?.high)&&ex.high.length===24&&ex.high.every(x=>Number.isFinite(x)&&x>=0&&x<=100))q.high54=ex.high.slice();
}
function caseBand54(q){
 if(q.trace56)return 'Mostly dry · shower watch';
 if(q.ensemble55)return 'Dry · GEFS watch';
 if(q.sharp55)return 'Sharp showers possible';
 return q.peakOffset?'Conditional heavy':q.watch53?'Light possible':q.near54?'Dry · nearby watch':q.laterWatch?'Light · timing watch':q.wet?bands50[q.band]:q.bypass==='Likely'?'Dry · Bypass':'Dry';
}
function ensembleWatch55(q,f,h,ctx){
 if(!ctx.nativeHours||q.wet||q.watch53||q.near54||q.laterWatch||q.peakOffset||
    q.bypass!=='No signal'||q.timing?.signal||!q.local52?.complete||
    f.totals.filter(Number.isFinite).length<2||f.totals.some(v=>Number.isFinite(v)&&v>=.5))return;
 const candidates=[];
 for(const block of q.timing?.blocks||[]){
  const j=block.i,vote=f.ens[Math.floor(j/6)];
  if(!vote||vote.n!==31||block.n!==vote.n||!Number.isInteger(vote.count)||!Number.isInteger(block.cnt)||
    vote.count/vote.n<.25||block.cnt/block.n<.25)continue;
  const pw=h.total_column_integrated_water_vapour?.slice(j,j+3),rh=h.relative_humidity_700hPa?.slice(j,j+3);
  if(pw?.length!==3||rh?.length!==3||!pw.every(v=>Number.isFinite(v)&&v>=0)||
     !rh.every(v=>Number.isFinite(v)&&v>=0&&v<=100))continue;
  // Three-hour pressure fields can change inside a PKT block. Require
  // co-occurrence through most of the block, not independent daily maxima.
  if(pw.filter((v,k)=>v>=50&&rh[k]>=60).length<2)continue;
  candidates.push({i:j,from:Math.floor(j/6)*6,count:vote.count,n:vote.n,approx:block.cnt});
 }
 if(!candidates.length)return;
 const strongest=candidates.slice().sort((a,b)=>b.count-a.count||b.approx-a.approx)[0];
 const slots=[...new Set(candidates.map(c=>c.from))].map(i=>candidates.find(c=>c.from===i));
 const w={...strongest,slots,multiple:candidates.length>1};
 q.ensemble55=w;q.confidence='Low';
 for(const t of candidates)q.rows[t.i/3].level='Shower watch';
 const support=slots.map(v=>span50(v.from,6)+' mein '+v.count+'/'+v.n).join(', ');
 q.reason.unshift('Dry ka rujhan hai. GEFS mein 1 mm ya zyada ka signal '+support+' members mein tha. '+(w.multiple?
  'Nami ke saath kai windows mein imkaan hai. Peak ka waqt tay nahi. Ye alag spells ki tasdeeq nahi.':
  'Nami ki wajah se '+span50(w.i)+' mein shower ka imkaan bhi hai. Ye waqt taqreebi hai.'));
}
function pulse55(r){
 if(!Array.isArray(r)||r.length!==24||!r.every(v=>Number.isFinite(v)&&v>=0))return null;
 const total=r.reduce((a,b)=>a+b,0),mm=Math.max(...r),hour=r.indexOf(mm);
 if(total>=10-1e-7||mm<2.5||mm+1e-7<.60*total)return null;
 return {i:3*Math.floor(hour/3),hour,mm,total,fraction:mm/total};
}
function refine55(q,f,h,ex,old,ctx){
 // Lack of a second model is a coverage issue. Keep a dry call scoreable.
 if(!q.wet && f.totals.filter(Number.isFinite).length===1 && q.wetCount===0 &&
    f.ens.every(b=>b.n>0 && b.count===0) && q.near.every(n=>n.value<1)){
  q.thin55=true;q.confidence='Low';
  if(!q.priorDry||q.profile)q.reason.push('Ek hi model ki coverage hai. Chhota local storm miss ho sakta hai.');
 }
 ensembleWatch55(q,f,h,ctx);
 const x=q.local52;
 if(!ctx.nativeHours||!q.wet||q.band!==3||!x?.complete||x.burst||x.split||x.pair||x.focus||
    q.peakOffset||q.watch53||q.laterWatch||q.trendJump||q.risk||q.burst||
    q.window||q.duration?.length||Number.isFinite(q.second)||q.timing?.fresh||q.timing?.signal||
    !q.profile||!f.current||!old?.points?.[0]||!ctx.prior)return;
 const p=pulse55(f.current[1]);
 if(!p||f.totals.some(t=>Number.isFinite(t)&&t>=10)||!Number.isFinite(f.totals[0]))return;
 const caps=h.cape?.slice(0,24);
 if(caps?.length!==24||!caps.every(c=>Number.isFinite(c)&&c>=0)||Math.max(...caps)>=500)return;
 // A different model, the ensemble or an earlier run can support a strong
 // local core. An instability trigger alone is not a second rain peak.
 const b=q.rows[p.i/3],vote=f.ens[Math.floor(p.i/6)];
 if(!b||!vote||vote.n<20||!Number.isFinite(vote.count)||vote.count/vote.n>=.3)return;
 const previous=[old.points[0],ctx.prior].map(r=>interval51(r,p.i,3));
 if(previous.some(v=>!Number.isFinite(v)||v>=2.5))return;
 if(q.rows.some(t=>!Number.isFinite(t.values[0])||!Number.isFinite(t.values[1])||
     t.values.some((v,m)=>m!==1&&Number.isFinite(v)&&v>=2.5)||
     (t.i!==p.i&&t.values[1]>=2.5)))return;
 if(b.agree||b.next>=1)return;
 q.sharp55=p;q.peak=p.i;q.confidence='Low';
 // Keep the upstream potential (q.band) for the safety indicator only.
 // No categorical intensity verification is performed for this forecast.
 const other=q.triggers.filter(v=>v<p.i||v>=p.i+3);
 p.other=other;
 for(const row of q.rows){
  if(row.i===p.i)row.level='Sharp shower mumkin';
  else if(row.level==='Tez mumkin'){
   row.level=x.side?.i===row.i?'Qareebi shower mumkin':row.hi>=.5?'Halka shower mumkin':'Kam imkaan';
  }
 }
 q.reason=['ECMWF ke '+mm50(p.total)+' mein se '+mm50(p.mm)+' sirf '+span50(p.hour,1)+' ke forecast mein hain. GFS aur GEFS ki isi waqt support kam hai. Chhota tez shower mumkin hai. Shiddat aur waqt ghair yaqini hain.'];
 if(other.length)q.reason.push(other.map(clock).join(', ')+' par IFS ka trigger alag hai. Ye doosri tez barish ki tasdeeq nahi.');
}
function attach50(base,h,ex,old,previous,ctx=null){
 const q=analyze50(base,h,ex,old,previous);
 if(ctx)timing51(q,base,h,ctx);
 if(ctx?.v52)refine52(q,base,h,ex,old,ctx);
 if(ctx?.v53)refine53(q,base,h,ex,old,ctx);
 if(ctx?.v54)refine54(q,base,h,ex,old,ctx);
 if(ctx?.v55)refine55(q,base,h,ex,old,ctx);
 if(ctx?.v56)refine56(q,base,h,ex,old,ctx);
 const main=primary51(q),first=base.blocks.find(b=>b.i===(q.timing?.fresh?main.i:q.peak)),second=base.blocks.find(b=>b.i===second51(q));
 const intensity=q.sharp55?'Uncertain':bands50[q.band],call=q.watch53||q.peakOffset?'Possible':q.wet?'Yes':'Unlikely';
 const blocks=base.blocks.map((b,i)=>({...b,title:q.rows[i].level+(!ctx?.v56&&q.rows[i].thunder?' · thunder possible':''),thunder:q.rows[i].thunder,burst:q.local52?!!q.local52.burst&&b.i<q.local52.burst.i+q.local52.burst.n&&b.i+3>q.local52.burst.i:b.burst}));
 const span=i=>ok(i)?base.span(i,3):'Unclear';
 const summary=[['Local rain',localCall53(q)],['Intensity risk',intensity],['Main window',span(q.peak)],['Secondary',second?span(q.second):'No clear signal'],['Longer rain',q.window?base.span(q.window.i,6):'No clear signal'],['Bypass risk',q.bypass],['Confidence',q.confidence]];
 if(q.timing?.fresh){
  summary[2]=['New spell watch',base.span(main.i,main.n)];
  summary[3]=['Model peak',span(q.peak)];
 }else if(ok(q.timing?.alt))summary[3]=['Additional watch',span(q.timing.alt)];
 if(q.timing?.signal&&!q.timing.fresh)summary.push(['Timing watch',base.span(q.timing.signal.start,q.timing.signal.end-q.timing.signal.start)]);
 if(q.local52){
  summary[2][1]=timingLabel52(q,base.span)||summary[2][1];
  if(q.watch53)summary[2][0]='Light rain watch';
  if(!q.wet)summary[2][0]='Nearby window';
  summary.push(...detailRows52(q,base.span));
 }
 if(ctx?.v56)summary.splice(0,summary.length,...summary56(q,base));
 return {...base,base,q,blocks,first,second,call,intensity,summary,confidence:q.confidence,bypass:q.bypass,finding:q.reason,
  alert:q.band>=3||q.trendJump,sustained:!!q.window,params:base.params.map(([k,v])=>[k,k==='Bypass risk'?q.bypass:v])};
}
const span50=(t,n=3)=>ok(t)?span45(t,n):'Unclear';
const votes50=v=>v.n?v.count+' / '+v.n:'—';
const compass50=['North','NE','East','SE','South','SW','West','NW'];
const mm50=v=>ok(v)?mm45(v):'—';
const wind50=v=>ok(v)?Math.round(v)+' km/h':'—';
const gap50=(v,u='')=>{const a=(v||[]).filter(ok);return a.length?nice(Math.min(...a))+'–'+nice(max(a))+u:'—'};
// TJ Rain 5.6. Inputs are forecast fields only. No date keys or verification data.
const guide56={
 clear:['Clear and dry','Low predicted cloud cover with no meaningful rain signal.'],
 cumulus:['Cumulus development','Low cloud may build in unstable air. Little support for a thunderstorm.'],
 bypass:['Storm bypass risk','A nearby storm core could turn aside or pass the village. Track remains uncertain.'],
 fade:['Storm dissipation risk','An approaching signal fades below the detection threshold before reaching the centre.'],
 weak:['Storm weakening','An approaching signal loses strength. A weaker shower may still reach the village.'],
 cloud:['Dense cloud, mostly dry','Extensive cloud cover with little support for surface rain.'],
 nearby:['Nearby rain, village dry','A wetter point lies near the village. No clear evidence of an approach.'],
 dryStorm:['Severe thunderstorm risk · dry surface','A strong convective wind signal with little rain reaching the ground.'],
 lightStorm:['Severe thunderstorm risk · light rain','Strong convective wind signal with limited local rain.'],
 heavyStorm:['Severe thunderstorm risk · heavy rain','Heavy rain and potentially damaging gusts in the same forecast window.'],
 dust:['Dust storm risk · dry winds','Strong gusts in dry air with little storm support. Airborne dust and visibility are unverified.'],
 thunder:['Thunderstorms possible','Moisture, instability and a precipitation or lift signal overlap.'],
 thunderDry:['Thunder possible · mostly dry','Storm activity may occur near the village with little rain at ground level.'],
 rain:['Rain or showers','A rain signal reaches the village. Thunder support is limited.'],
 mixed:['Scattered clouds','Some cloud is forecast. Deep convection has limited support.'],
 dry:['Mostly dry','Local rain support is weak. Cloud type is unresolved.'],
 watch:['Isolated shower risk','Forecast signals disagree on whether rain reaches the village.'],
 risk:['Severe thunderstorm risk','Convective gust potential is high. Local intensity is uncertain.']
};
const finiteMax56=a=>{const v=a.filter(ok);return v.length?Math.max(...v):null};
const average56=a=>a.length&&a.every(ok)?sum(a)/a.length:null;
function skyInput56(v){
 return Array.isArray(v)&&v.length===4&&v.every(a=>Array.isArray(a)&&a.length===24&&a.every(x=>ok(x)&&x>=0&&x<=100))?v:null;
}
// Motion is a proxy based on three consecutive fields from one model.
// A separated daily maximum cannot establish a turn or the fate of a cell.
function evolution56(a,b,c){
 if(!a||!b||!c||![a,b,c].every(x=>[x.x,x.y,x.hi,x.local,x.r].every(ok)))return '';
 const step=Math.hypot(b.x-a.x,b.y-a.y);
 if(a.hi<1||b.hi<.5||a.r<.56||b.r>a.r-.12||step>.95||a.local>=.3||b.local>=.5)return '';
 if(c.hi<.1&&c.local<.1&&b.hi<a.hi*.85)return 'fade';
 if(c.hi>=.1&&c.hi<=a.hi*.45&&b.hi<a.hi*.95&&c.local<.5&&c.r<=b.r+.16&&Math.hypot(c.x-b.x,c.y-b.y)<.85)return 'weak';
 if(c.hi>=.5&&c.local<.25&&c.r>b.r+.12&&c.r>.5&&Math.hypot(c.x-b.x,c.y-b.y)<1&&a.x*c.x+a.y*c.y>0)return 'bypass';
 return '';
}
function fields56(f,ctx){
 const tracks=[];
 for(let m=0;m<f.names.length;m++){
  if(!ok(f.totals[m]))continue;
  const cells=(ctx.packet.near||[]).slice(1,9).map(p=>{
   const h=p?.hourly,ix=h?.time?.indexOf(f.t[0]);
   if(!(ix>=0)||!f.t.every((t,j)=>h.time[ix+j]===t))return null;
   return h[rainKeys[m]]?.slice(ix+1,ix+25);
  });
  if(cells.length!==8||!cells.every(row=>interval51(row,0,24)!==null))continue;
  const points=seq(24).map(i=>{
   const v=cells.map(z=>z[i]),local=f.current[m]?.[i];
   if(!ok(local)||local<0)return null;
   const hi=Math.max(...v),s=sum(v)+local;
   const comp=fn=>s?sum(v.map((mm,k)=>mm*fn(Math.PI*k/4)))/s:0;
   const x=comp(Math.sin),y=comp(Math.cos);
   return {i,hi,local,x,y,r:Math.hypot(x,y)};
  });
  const moves=[];
  if(ctx.nativeHours||ctx.live56)for(let k=2;k<24;k++){
   const kind=evolution56(...points.slice(k-2,k+1));
   if(kind)moves.push({kind,i:k-2,end:k,m});
  }
  tracks.push({m,moves});
 }
 return tracks;
}
function classify56(x){
 if(x.severe&&x.thunder){
  if(x.local<.1&&x.dry)return 'dryStorm';
  if(x.local>=3&&x.band>=3&&!x.dry)return 'heavyStorm';
  if(x.local<1.5&&x.local>=.1&&!x.dry)return 'lightStorm';
  return 'risk';
 }
 if(x.dust&&!x.thunder&&x.dry)return 'dust';
 if(x.motion&&x.local<.5)return x.motion;
 if(x.pass&&x.dry)return 'bypass';
 if(x.near&&x.dry)return 'nearby';
 if(x.thunder)return x.dry?'thunderDry':'thunder';
 if(x.shower)return 'watch';
 if(!x.dry)return 'rain';
 if(ok(x.cloud)&&x.cloud>=78)return 'cloud';
 if(ok(x.cloud)&&x.cloud<=15&&!x.growth)return 'clear';
 if(x.growth)return 'cumulus';
 return ok(x.cloud)?'mixed':'dry';
}
function refine56(q,f,h,ex,old,ctx){
 const totals=f.totals.filter(ok),peak=Math.max(...q.rows.map(x=>x.hi)),native=ctx.nativeHours;
 const changed=[],notes=[],max6=finiteMax56(f.ens.map(x=>x.n>=20?x.count/x.n:null));
 const min6=f.ens.every(x=>x.n>=20&&ok(x.count)),full=totals.length>=2&&q.local52?.complete&&min6;
 // Sustained totals alone need not imply a very intense burst.
 if(q.wet&&q.band===4&&peak<5&&!q.burst&&totals.length&&Math.max(...totals)<25){
  q.band=3;changed.push('distributed');notes.push('Rain is spread over several windows. No model reaches 5 mm in a three-hour block. The daily total can still be substantial.');
 }
 // An isolated large amount is a risk envelope, not a consensus intensity.
 if(q.wet&&native&&full&&q.band===4&&peak>=10&&q.rows.every(b=>b.next<2)&&Math.min(...totals)<5&&Math.max(...totals)>=4*Math.max(1,Math.min(...totals))&&!q.local52?.burst&&
    !q.rows.some(b=>b.hi>=10&&b.i===q.peak&&b.votes>=.5)){
  q.band=3;q.confidence='Low';changed.push('spread');notes.push('The wettest model has little support for its strongest period. Very heavy rain remains a lower-confidence risk.');
 }
 // Require multiple distinct votes plus sustained moisture and previous-run support.
 // A single ensemble window stays a watch.
 const windows=q.timing?.blocks||[],rich=windows.filter(b=>b.n>=20&&b.cnt/b.n>=.25&&
  seq(3).filter(k=>h.total_column_integrated_water_vapour?.[b.i+k]>=55&&h.relative_humidity_700hPa?.[b.i+k]>=70).length>=2);
 // Reduce false alarms from isolated, small model totals only with complete coverage.
 // Keep the model peak as a shower watch, and retain all raw amounts.
 const trace=native&&full&&ctx.prior&&ok(q.oldE)&&q.wet&&q.band===1&&ok(q.peak)&&
   !q.watch53&&!q.peakOffset&&!q.laterWatch&&!q.risk&&!q.triggers.length&&!q.burst&&!q.duration.length&&
   Math.max(...totals)<2&&Math.min(...totals)<.5&&max6<.2&&
   windows.length===8&&windows.every(t=>t.n>=20&&ok(t.cnt)&&t.cnt/t.n<.2)&&
   q.rows.every(b=>!b.lift&&b.next<.25)&&q.bypass!=='High'&&q.bypass!=='Likely';
 if(trace){
  q.trace56=true;q.wet=false;q.band=0;q.confidence='Low';
  changed.push('trace');notes.push('The village is likely to stay mostly dry. A light shower remains possible. Both model amounts and ensemble support are small.');
 }
 const persistent=native&&full&&!q.wet&&!q.watch53&&!q.peakOffset&&!q.trendJump&&q.bypass==='No signal'&&
   Math.max(...totals)<1&&Math.max(...totals)>=.2&&ok(q.oldE)&&q.oldE>=1&&
   rich.length>=3&&new Set(rich.map(b=>Math.floor(b.i/6))).size>=2&&max6>=.4&&
   q.near.some(v=>v.value>=1)&&ctx.prior;
 if(persistent){
  const ranked=rich.map(b=>({i:b.i,score:b.cnt/b.n+Math.min(.5,b.old||0)*2+Math.max(0,(q.rows[b.i/3].p||0)-55)/40})).sort((a,b)=>b.score-a.score);
  q.wet=true;q.band=1;q.confidence='Low';q.peak=ranked[0].i;q.second=ranked.find(b=>Math.abs(b.i-q.peak)>=6)?.i??null;
  delete q.ensemble55;changed.push('repeat');
  notes.push('Several humid periods have ensemble support and the preceding run also showed rain. Scattered showers are favoured, with low confidence in the timing.');
 }
 if(q.shortIFS)notes.push('A brief IFS signal lacks GFS and ensemble support. Nearby rain and thunder remain uncertain.');
 if(q.gfsOnly)notes.push('A lone GFS spike has little regional or ensemble support.');
 if(q.ensemble55)notes.push('The ensemble suggests a shower despite weak local model totals. The main call remains mostly dry.');
 if(q.sharp55)notes.push('A short ECMWF peak has little support from the other inputs. Exact intensity is uncertain.');
 if(q.thin55)notes.push('Only one precipitation model is available. A local storm could be missed.');
 if(q.trendJump)notes.push('A sudden increase in one model lacks simultaneous support. Monitor the area for a stronger storm.');
 if(q.risk&&!q.trendJump)notes.push('The stronger rain signal may stay to one side of the village.');
 if(q.local52?.split)notes.push('The models disagree on the timing of the strongest rain.');
 if(q.wet&&q.band>=3&&peak<1)notes.push('Strong lift drives this risk despite small model rain totals. An isolated storm may miss the village.');
 const cov=skyInput56(ex?.sky56)||(ctx.live56?skyInput56(['cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high'].map(k=>h[k]?.slice(0,24))):null),all=h.cloud_cover,side=nearby52(f,ctx),tracks=fields56(f,ctx);
 const localUncertain=!!(q.watch53||q.peakOffset);
 const blocks=q.rows.map((b,j)=>{
  const i=b.i,hours=seq(3).map(k=>i+k),wetSide=side.filter(x=>x.i===i).sort((a,b)=>b.high-a.high);
  const near=wetSide[0],other=near?.high??null;
  const clouds=hours.map(k=>cov?cov[0][k]:all?.[k]);
  const cloud=average56(clouds),low=cov?average56(cov[1].slice(i,i+3)):null;
  const gust=finiteMax56([b.gust,...hours.map(k=>ex?.hours?.[k]?.[6])]);
  const cap=finiteMax56(hours.flatMap(k=>[h.cape?.[k],ex?.hours?.[k]?.[1]]));
  const growth=ok(low)&&low>=10&&low<=75&&cap>=350&&b.p>=25;
  const dryAir=hours.filter(k=>ok(h.relative_humidity_850hPa?.[k])&&h.relative_humidity_850hPa[k]<=45&&ok(h.total_column_integrated_water_vapour?.[k])&&h.total_column_integrated_water_vapour[k]<40).length>=2;
  const conv=(!q.shortIFS&&!q.gfsOnly||b.agree||b.votes>=.25)&&(b.lift||b.thunder&&b.hi>=.2&&cap>=300||hours.some(k=>h.weather_code?.[k]>=95)||
   (b.active&&cap>=1000&&other>=1&&wetSide.some(v=>v.high>=1&&v.high-v.local>=.6)));
  const severe=conv&&gust>=94;
  const mv=tracks.flatMap(t=>t.moves).filter(t=>t.end>=i&&t.end<i+3);
  const motion=mv.length&&mv.every(x=>x.kind===mv[0].kind)&&b.hi<.5&&conv?mv[0].kind:'';
  const flank=wetSide.filter(v=>v.high>=.18&&v.high-v.local>=.15);
  const edge=(!q.gfsOnly&&!q.shortIFS&&wetSide.some(v=>v.high>=.5&&v.high-v.local>=.4)&&(b.votes>0||flank.length>=2||q.bypass==='Likely'||b.active&&other>=1))||
   (flank.length>=2&&b.p>=60&&b.active&&b.hi<.2&&q.bypass==='Possible');
  const lateral=wetSide.some(v=>v.side)||edge&&q.bypass==='Likely';
  const shower=q.trace56&&i===q.peak||localUncertain&&(i===q.peak||edge)||q.ensemble55?.slots.some(slot=>slot.i===i)||q.near54&&i>=q.near54.i&&i<q.near54.i+q.near54.n;
  const dry=!q.wet||b.hi<.1&&!b.lift&&i!==q.peak;
  const dust=gust>=50&&dryAir&&b.hi<.1&&ok(other)&&other<.2&&!conv&&ok(cap)&&cap<800;
  const kind=classify56({dry,band:q.band,local:b.hi,thunder:conv,severe,dust,motion,pass:lateral&&q.bypass==='Likely',near:edge,shower,cloud,growth});
  return {i,kind,local:b.hi,near:other,dir:other>0?near.dir:null,model:near?.m??null,cloud:ok(cloud)?Math.round(cloud):null,low,cap,gust,thunder:conv,severe,dust,motion,movemodel:motion?mv[0].m:null};
 });
 const hazard=blocks.filter(b=>b.severe||b.dust).sort((a,b)=>Number(b.severe)-Number(a.severe)||b.gust-a.gust)[0];
 const turn=blocks.find(b=>b.motion);
 const peakBlock=blocks.find(b=>b.i===q.peak);
 const dominant=blocks.slice().sort((a,b)=>blocks.filter(z=>z.kind===b.kind).length-blocks.filter(z=>z.kind===a.kind).length)[0];
 let lead=hazard||((!q.wet||q.band===1)&&turn)||peakBlock||blocks.find(b=>b.kind==='nearby'||b.kind==='watch'||b.kind==='thunderDry')||dominant;
 let kind=lead.kind;
 if(!hazard&&!turn){
  if(localUncertain||q.ensemble55||q.near54||q.trace56)kind='watch';
  else if(!q.wet&&q.bypass==='Likely')kind='bypass';
  else if(q.wet&&!['rain','thunder'].includes(kind))kind=lead.thunder?'thunder':'rain';
  else if(!q.wet&&kind==='clear'&&blocks.some(b=>b.cloud===null||b.cloud>30))kind=blocks.some(b=>b.kind==='cloud')?'cloud':'mixed';
 }
 const nearby=blocks.filter(b=>ok(b.near)).sort((a,b)=>b.near-a.near)[0];
 const sustained=blocks.filter(b=>ok(b.cloud)&&b.cloud>=78);
 if(!q.wet&&!q.trace56&&!localUncertain&&!hazard&&!turn&&q.bypass!=='Likely'&&!q.near54&&!q.ensemble55&&sustained.length>=2&&(!nearby||nearby.near<.5))kind='cloud';
 if(kind==='cloud')notes.push('Cloud cover can be extensive while the surface stays dry.');
 if(kind==='bypass')notes.push('Nearby contrast suggests a possible miss. A turn in the storm track is unconfirmed.');
 if(turn)notes.push(f.names[turn.movemodel]+' shows a changing rain footprint across three hours. The exact storm path is uncertain.');
 if(!notes.length)notes.push(q.wet?'Local rain support is strongest in the highlighted window. Actual timing and intensity can vary.':'The models show limited rain support at the village. Small showers may go undetected.');
 if(q.shortIFS&&kind==='clear')kind='mixed';
 const peakWind=finiteMax56(blocks.map(v=>v.gust));
 const thunder=blocks.some(b=>b.thunder)?'Possible':blocks.every(b=>ok(b.cap))?'Low signal':'Unknown';
 q.scene56={kind,blocks,notes,changed,peakWind,thunder,nearby,sky:!!cov,hazard,turn};
 // One English vocabulary for the timeline, saved record rendering and Live.
 q.reason=notes.slice();
 for(const [k,b] of q.rows.entries()){b.level=guide56[blocks[k].kind][0];b.thunder=blocks[k].thunder}
}

const head56=k=>guide56[k]?.[0]||'Unresolved';
const band56=q=>q.trace56?'Light if rain develops':q.sharp55?'Uncertain':q.peakOffset?'Conditional heavy':q.watch53?'Conditional light':bands50[q.band];
const time56=q=>ok(q.peak)?span50(q.peak):q.ensemble55&&!q.ensemble55.multiple?span50(q.ensemble55.i):'No clear window';
function summary56(q,f){
 const x=q.scene56,span=f.span;
 const list=[['Village rain',q.peakOffset||q.watch53?'Uncertain':q.wet?'Favoured':'Mostly dry'],['Intensity risk',band56(q)],['Confidence',q.confidence]];
 if(q.shortIFS)list.push(['Isolated IFS signal',span(q.shortIFS.trigger,1)]);
 if(q.sharp55)list.push(['Shower pattern','Short, sharp showers possible'],['ECMWF peak hour',span(q.sharp55.hour,1)+' · '+mm50(q.sharp55.mm)],...(q.sharp55.other.length?[['Separate trigger',q.sharp55.other.map(i=>span(i,1)).join(', ')]]:[]));
 if(ok(q.peak))list.push([q.wet?'Model peak':q.trace56?'Shower watch':'Activity window',span(q.peak,3)]);
 if(ok(second51(q)))list.push(['Other window',span(second51(q),3)]);
 if(q.near54)list.push(['Nearby watch',span(q.near54.i,q.near54.n)]);
 if(q.watch53)list.push(['Light rain watch',window53(q,span)]);
 if(q.laterWatch)list.push(['Later watch',span(q.laterWatch.from,6)]);
 if(q.ensemble55)list.push(['GEFS watch',q.ensemble55.multiple?'Multiple periods':span(q.ensemble55.i,3)]);
 if(q.window)list.push(['Longer spell',span(q.window.i,6)]);
 if(q.local52?.burst)list.push(['Downpour watch',span(q.local52.burst.i,q.local52.burst.n)]);
 if(q.local52?.focus)list.push(['Rain focus',span(q.local52.focus.i,q.local52.focus.n)]);
 if(q.timing?.signal)list.push(['Timing watch',span(q.timing.signal.start,q.timing.signal.end-q.timing.signal.start)]);
 if(ok(start51(q))&&!q.sharp55)list.push(['Possible onset',span(start51(q),3)]);
 list.push(['Bypass risk',q.bypass],['Thunder',x.thunder],['Peak gust',wind50(x.peakWind)]);
 if(x.hazard)list.push(['Wind risk window',span(x.hazard.i,3)]);
 if(x.turn)list.push(['Track signal',head56(x.turn.kind)+' · '+span(x.turn.i,3)]);
 return list;
}
