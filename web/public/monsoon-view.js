'use strict';
// Presentation/combination only. No changes to R5.3 or Recovery13's scientific release gate.
const SWDMonsoonView=(()=>{
 const months=[6,7,8,9],names=['June','July','August','September'];
 const labels=['Below normal','Near normal','Above normal'];
 const finite=n=>Number.isFinite(n)&&n>=0;
 const valid=x=>x&&finite(x.mm);
 const total=a=>a.reduce((s,x)=>s+x,0);
 const pct=f=>valid(f)&&finite(f.target)&&f.target>0?100*(f.mm/f.target-1):null;
 const number=x=>Number.isFinite(x)?x.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1}):'—';
 function departure(f){
  const x=pct(f);
  return x===null?'—':Math.abs(x)<.05?'0.0% · at normal':number(Math.abs(x))+'% '+(x>0?'above normal':'below normal');
 }
 function format(f){
  if(!valid(f))return {category:'Not available',value:'—',unit:'',normal:'—',departure:'—',hidden:false};
  const hidden=f.cls==='Above normal';
  return {category:f.cls,value:hidden?departure(f):number(f.mm)+' mm',unit:hidden?'':'mm',
   normal:hidden?'—':finite(f.target)?number(f.target)+' mm':'—',departure:departure(f),hidden};
 }
 function classification(v,l,h){
  if(!finite(v)||!finite(l)||!finite(h)||l>h)return 'Not available';
  return labels[v<l-1e-7?0:v>h+1e-7?2:1];
 }
 const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(x)&&Number.isFinite(Date.parse(x));
 const roles=['CFSv2','CCSM4','CESM1','CanSIPS','GEOSS2S','SPEAR','SEAS5'];
 function readReview(d,now=Date.now()){
  if(!d||d.schema!==1||d.mode!=='RESEARCH_LOCKED'||d.qualified!==false||d.engine!=='Recovery11 W0'||d.review_date!=='2026-12-31'||
   !Array.isArray(d.models)||d.models.length!==roles.length||!d.models.every((m,i)=>m&&m.key===roles[i]&&m.qualified===false)||
   !Array.isArray(d.records)||d.records.length>500)return null;
  const ok=d.records.every((r,i)=>{
   if(!r||!Number.isInteger(r.year)||r.year<2027||r.year>2099||r.mode!=='EVIDENCE_ONLY'||r.status!=='WITHHELD'||
    r.mm!==null||r.A3!==null||r.public!==false||r.backup_activated!==false)return false;
   const cut=r.year+'-04-30T19:00:00+00:00';
   return r.cutoff===cut&&r.issue_pk===r.year+'-05-01T00:00:00+05:00'&&iso(r.recorded)&&Date.parse(r.recorded)>=Date.parse(cut)&&Date.parse(r.recorded)<=now&&
    Array.isArray(r.reasons)&&r.reasons.length&&r.reasons.every(x=>typeof x==='string'&&/^[A-Z0-9_]+$/.test(x))&&
    Array.isArray(r.missing)&&r.missing.every(x=>typeof x==='string'&&/^[A-Za-z0-9_]+$/.test(x))&&
    hash(r.record_sha256)&&hash(r.code_sha256)&&hash(r.input_manifest_sha256)&&(!i||d.records[i-1].year<r.year);
  });
  return ok?d:null;
 }
 function august(normal,feed,year,afterCutoff){
  const issue=feed?.records.find(r=>r.year===year);
  // Recovery13 expressly has no approved scientific executor, grant or backup.
  // Never ingest a numeric amount from this read-only review pathway.
  return {...normal,mm:null,cls:'Not available',temp:null,A3:null,
   combined:true,engine:'Recovery11 W0',status:issue?'WITHHELD':afterCutoff?'UNAVAILABLE':'PENDING',
   reasons:issue?.reasons||[],missing:issue?.missing||[],sealed:!!issue,
   message:issue?'Verified refusal recorded. Required data or scientific approval is incomplete.':
     afterCutoff?'No qualified August forecast was issued. Required model and release verification is incomplete.':
     'The Recovery11 August forecast is scheduled for 1 May. No qualified forecast has been issued.'};
 }
 function unavailable(normal,engine='R5.3'){
  return {...normal,mm:null,cls:'Not available',temp:null,combined:true,status:'UNAVAILABLE',engine,
   message:'A validated 1 May R5.3 issue is unavailable.'};
 }
 // Receives already validated monthly values. No fallback, fill-in, or partial sum.
 function combine(normal,rows,stage){
  const all=rows.length===4&&rows.every(valid);
  const base={...normal,combined:true,stage,engine:stage==='final'?'R5.3 + Recovery11':'Calendar · monthly sum',temp:null,
   status:all?'AVAILABLE':'INCOMPLETE',final:stage==='final',components:rows};
  if(!all)return {...base,mm:null,cls:'Not available',message:'A complete monsoon total requires all four monthly forecasts. Missing: '+names.filter((_,i)=>!valid(rows[i])).join(', ')+'.'};
  const value=total(rows.map(r=>r.mm));
  return {...base,mm:value,cls:classification(value,normal.lo,normal.hi),message:stage==='final'?
   'Combined total of June, July and September from R5.3 and the qualified August forecast.':
   'Sum of the four provisional calendar estimates. This is not the 1 May final forecast.'};
 }
 // For R5.3 issues only, rank strictly earlier input packets by standardised pre-May
 // feature distance over the original region footprint. No observed rainfall used.
 function nearest(book,packet,year,id,indices,weights){
  if(!packet?.regions||!packet.month?.sd)return [];
  const ids=id===0?[1,2,24,4,5,25]:[id],w=i=>id===0?weights[i]:1;
  const score=p=>{
   let d=0,denom=0;
   for(const i of ids)for(const j of indices){
    const a=packet.regions[i]?.X?.[j],b=p.regions[i]?.X?.[j],s=packet.month.sd[j];
    if(!Array.isArray(a)||!Array.isArray(b)||!Array.isArray(s)||a.length!==26||b.length!==26||s.length!==26||
      !a.every(Number.isFinite)||!b.every(Number.isFinite)||!s.every(n=>finite(n)&&n>0)||!finite(w(i)))return Infinity;
    for(let k=0;k<26;k++){d+=w(i)*((a[k]-b[k])/s[k])**2;denom+=w(i)}
   }
   return denom?d/denom:Infinity;
  };
  return Object.entries(book).filter(([y])=>Number(y)<year).map(([y,p])=>[Number(y),score(p)])
   .filter(([,d])=>Number.isFinite(d)).sort((a,b)=>a[1]-b[1]||a[0]-b[0]).slice(0,5).map(([y])=>y);
 }
 function evidence(f,year,analogues=[]){
  if(!valid(f))return {years:[],method:'No qualified issue',factors:[],cautions:[f.message||'No validated rainfall forecast is available.']};
  const years=Array.isArray(f.years)&&!f.final?f.years.filter(y=>Number.isInteger(y)&&y<year).slice(0,5):analogues;
  const factors=[],cautions=[];
  const dir=f.cls==='Above normal'?1:f.cls==='Below normal'?-1:0;
  if(f.final){
   if(typeof f.phase==='string'&&['El Niño','La Niña','Neutral'].includes(f.phase))factors.push('R5.3 used the '+f.phase+' branch.');
   factors.push('Frozen R5.3 uses pre-monsoon ocean, rainfall and land indicators. Individual directional contributions are not separately verified.');
   if(f.combined)cautions.push('The R5.3 similarity calculation does not validate Recovery11 or represent the August engine.');
  } else{
   const c=Array.isArray(f.counts)&&f.counts.length===3&&f.counts.every(n=>Number.isInteger(n)&&n>=0)&&total(f.counts)===10?f.counts:null;
   const idx=labels.indexOf(f.cls);
   if(c&&idx>=0){const statement=c[idx]+' of 10 matched Pacific analogue years were in the '+f.cls.toLowerCase()+' category.';
    (c[idx]>=Math.max(...c)?factors:cautions).push(statement);}
   if(Array.isArray(f.models)&&f.models.length&&f.models.every(x=>Array.isArray(x)&&Number.isFinite(x[1]))){
    const wet=f.models.filter(x=>x[1]>0).length,dry=f.models.filter(x=>x[1]<0).length;
    const positive=f.models.filter(x=>x[1]>0).map(x=>String(x[0]).replaceAll('_',' '));
    const negative=f.models.filter(x=>x[1]<0).map(x=>String(x[0]).replaceAll('_',' '));
    const sentence=wet+' of '+f.models.length+' model means signal wetter conditions; '+dry+' signal drier conditions.'+
     (dir>0&&positive.length?' Wetter members: '+positive.join(', ')+'.':dir<0&&negative.length?' Drier members: '+negative.join(', ')+'.':'');
    (dir>0&&wet>dry||dir<0&&dry>wet?factors:cautions).push(sentence);
   } else if(f.early||f.revised){
    if(Number.isFinite(f.raw)){
     const d=Math.sign(f.raw),s='The available NMME rainfall field signals '+(d>0?'wetter':d<0?'drier':'near-average')+' conditions.';
     (d===dir?factors:cautions).push(s);
    }
   } else if(!f.known?.length)cautions.push('No seasonal rainfall field covers this month; the archived outlook is historical-pattern based.');
   if(f.combined)cautions.push('This provisional total uses calendar estimates, not the 1 May final models.');
  }
  if(!factors.length)factors.push('No separately verified supporting signal is available for this category.');
  if(dir!==0&&pct(f)!==null&&Math.sign(pct(f))!==dir)cautions.push('The issued category and the expected departure from the arithmetic mean differ; they are distinct measures.');
  if(dir<0)cautions.push('If rainfall deficiency persists, monitor agricultural water availability.');
  const climate=!f.final&&!f.revised&&!f.early&&typeof f.context==='string'?f.context.split('\n').flatMap(line=>line.split('   •   ')).map(x=>x.trim())
   .filter(x=>/^(Arabian Sea|Bay of Bengal|Pacific Niño 3\.4 box|Indian Ocean west minus east) [+-]\d+(?:\.\d+)? °C$/.test(x)):[];
  if(climate.length)cautions.push('Archived projected SST and ocean-gradient indicators: '+climate.join('; ')+'. These inputs alone do not determine rainfall; moisture transport and uplift also matter.');
  return {years,method:f.final?'Nearest earlier R5.3 input packets (standardised features)':'Earlier Pacific analogue years in the archived issue',factors,cautions};
 }
 return {months,valid,pct,departure,format,classification,readReview,august,unavailable,combine,nearest,evidence};
})();
if(typeof module!=='undefined')module.exports=SWDMonsoonView;
