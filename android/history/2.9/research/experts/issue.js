'use strict';
const trial=Trial291, msg=$('newMsg'),res=$('newResult');
function localIssue(row){
 return new Promise((resolve,reject)=>{
  const rq=indexedDB.open('TMD.monthly.experiment291',1);
  rq.onupgradeneeded=()=>rq.result.createObjectStore('issues',{keyPath:'target'});
  rq.onerror=()=>reject(Error('Local storage unavailable.'));
  rq.onsuccess=()=>{
   const db=rq.result,tx=db.transaction('issues',row?'readwrite':'readonly');
   const s=tx.objectStore('issues'),request=row?s.add(row):s.getAll();
   tx.oncomplete=()=>{db.close();resolve(request.result)};
   tx.onabort=()=>{db.close();reject(Error(tx.error?.name==='ConstraintError'?'The first issue is already saved. This run has not replaced it.':'Browser storage failed. Export this forecast now.'))};
  };
 });
}
const saveIssue=z=>download('TMD-291-'+z.target+'-'+z.mode+'.json',JSON.stringify(z,null,2),'application/json');
function saveCSV(z){
 const header='mode,issued_pkt,target,site,place,below,near,above,call,mm,blend_below,blend_near,blend_above,blend_call,blend_mm';
 download('TMD-291-'+z.target+'-'+z.mode+'.csv',[header,...z.rows.map(r=>[z.mode,z.day,z.target,r.site,r.place,...r.raw,labels[trial.top(r.raw)],r.rawMM,...(r.prob||['','','']),r.prob?labels[trial.top(r.prob)]:'',r.mm??''].join(','))].join('\r\n'));
}
async function history291(){
 const el=$('saved');
 try{
  const list=await localIssue();el.replaceChildren();
  if(!list.length)el.textContent='No live issues saved here yet.';
  for(const record of list){
   const b=document.createElement('button');b.textContent=record.target+' · '+record.day;b.onclick=()=>showIssue(record);el.append(b);
  }
 }catch(e){el.textContent='Local history is unavailable in this browser.'}
}
function showIssue(z){
 const paired=!!z.rows[0].prob,current=z.mode==='current',head=current?'Current calculation':'Historical replay';
 res.innerHTML='<div class="card"><div class="cap">'+head+' · '+z.target+'</div><h3>'+z.rows.length+' sites · '+z.files.length+' grids</h3><p class="muted">'+z.files.map(f=>f.id).join(' · ')+'</p><p class="muted">'+(current?'Device date '+z.day:'A retrospective calculation cannot count as a live issue.')+'</p><div class="act">'+(current?'<button id="keep" class="action">Save first issue</button>':'')+'<button id="receipt">Export JSON</button><button id="export291">Export CSV</button></div><p id="savedNote" role="status"></p><table><tr><th>Site</th><th>Trial</th><th>mm</th><th>'+(paired?'Blend':'Top share')+'</th></tr>'+z.rows.map(r=>'<tr><td>'+r.place+'</td><td>'+labels[trial.top(r.raw)]+'</td><td>'+fall(r.rawMM)+'</td><td>'+(paired?labels[trial.top(r.prob)]:rate(Math.max(...r.raw),1))+'</td></tr>').join('')+'</table><p class="muted">Rainfall in mm uses the historical category averages, weighted by the trial probabilities. The model remains experimental.</p></div>';
 if(current)$('keep').onclick=async()=>{
  try{
   if(z.day!==trial.clock())throw Error('Rerun with the current date.');
   await localIssue(z);$('savedNote').textContent='First run saved. Export your own copy now.';await history291();
  }catch(e){$('savedNote').textContent=e.message}
 };
 $('receipt').onclick=()=>saveIssue(z);$('export291').onclick=()=>saveCSV(z);
}
function resetResult(){res.replaceChildren();msg.textContent=''}
$('clear').onclick=()=>{$('gridFiles').value='';$('pairFile').value='';resetResult()};
$('gridFiles').onchange=$('pairFile').onchange=resetResult;
async function digest(buffer){
 if(!globalThis.crypto?.subtle)throw Error('Open the downloaded file in a secure browser that supports SHA-256.');
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
$('run').onclick=async()=>{
 resetResult();const run=$('run');run.disabled=true;
 try{
  const files=Array.from($('gridFiles').files),pair=$('pairFile').files[0];
  if(files.length<4||files.length>14)throw Error('Select 4 to 14 individual CPC precipitation grids.');
  const ma=files[0].name.match(/\.prate\.(20\d\d0[5-8])\.ENSMEAN\.anom\.nc$/);
  const day=trial.clock(),current=day.replaceAll('-','').slice(0,6);
  if(!ma||ma[1]<'202505'||ma[1]>current)throw Error('Use May–August issues from 2025 through the current month.');
  const ym=ma[1],mo=+ym.slice(-2)+1,target=ym.slice(0,4)+'-0'+mo,live=ym===current;
  let data=[],filesums=[];
  for(const f of files){
   if(f.size>3000000)throw Error('The file exceeds the expected grid size.');
   const bytes=await f.arrayBuffer(),g=trial.parse(bytes,f.name,ym,D.meta);
   if(live&&g.day>+day.slice(-2))throw Error('Source date follows device date.');
   data.push(g);filesums.push({id:g.id,day:g.day,group:g.group,sha256:await digest(bytes)});
  }
  if(pair&&pair.size>100000)throw Error('Unexpected CSV size.');
  const prior=pair?trial.batch(await pair.text(),ym,D.meta):null;
  if(prior&&prior.date>day)throw Error('Future issue date.');
  const rows=trial.predict(data,D.meta,mo,prior);
  const record={version:'2.9.1',mode:live?'current':'replay',target,day:live?day:'',calculated:day,originalDay:prior?.date??null,files:filesums,rows};
  showIssue(record);msg.className='muted';msg.textContent=live?'Check the roster and export before the target month.':'Replay only. No live issue has been written.';
 }catch(e){msg.className='warn';msg.textContent=e.message}
 finally{run.disabled=false}
};
