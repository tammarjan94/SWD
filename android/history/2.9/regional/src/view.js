'use strict';
const E=Engine(D),R=D.regions,P=[0,6,12,18],app=document.getElementById('app'),nav=document.getElementById('nav');
const modes={dec:'December · Jun–Aug total',early:'December · monthly',multi:'Previous month · model groups',roll:'Previous month · NMME',may:'May · Jun–Sep total'};
const month=['','','','','','','June','July','August','September'],short=['Below','Near','Above'],colors=['#e09a5e','#90b7ac','#60a9db'];
const fmt=(v,n=1)=>v.toFixed(n),signed=(v,n=1)=>Math.abs(v)<.5*10**(-n)?(0).toFixed(n):(v>0?'+':'−')+fmt(Math.abs(v),n),pct=v=>fmt(v*100,1)+'%',ratio=(x,y)=>y?x+'/'+y+' · '+pct(x/y):'—';
const pill=(k,full=false)=>'<span class="pill c'+k+'">'+(full?E.classes[k]:short[k])+'</span>',rule='<div class="rule"></div>';
const tag=s=>'<div class="tag">'+s+'</div>',note=(s,w=false)=>'<div class="note'+(w?' warn':'')+'">'+s+'</div>';
const table=(head,rows)=>'<div class="table"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
const tr=(a,cls='')=>'<tr class="'+cls+'">'+a.map(s=>'<td>'+s+'</td>').join('')+'</tr>';
const districtHint=i=>R[i].districts?R[i].districts.join(' · '):R[i].children.map(j=>R[j].name).join(' · ');
const choose=(key,label,list,now)=>'<label>'+label+'<select id="'+key+'">'+list.map(([v,t])=>'<option value="'+v+'"'+(String(v)===String(now)?' selected':'')+'>'+t+'</option>').join('')+'</select></label>';
const listModes=a=>a.map(v=>[v,modes[v]]),range=(x,y)=>Array.from({length:y-x+1},(_,i)=>i+x),period=(mode,m)=>m?month[m]:(mode==='may'?'June–September':'June–August');
const S={page:'outlook',mode:'dec',year:2027,m:0,i:0,bmode:'multi',level:'zone',province:'All',region:'All',span:'2021–26',ref:'GPCC',bm:0,miss:false,live:false};
let custom=null,lastExport=[],savedOverview=null;
const regionStory=[
'Sindh ka rujhan samajhne ke liye Thar ki taraf se aane wale systems aur sahil se andar jaane wali nami ko alag dekhna zaroori hai. Agar baarish ka markaz delta ya Thar mein rahe to Upper Sindh ka nateeja mukhtalif ho sakta hai.',
'Thar aur Umerkot ki patti mein Rajasthan ya Kutch se maghrib ki taraf barhta low khaas ahmiyat rakhta hai. Agar system Gujarat mein hi kamzor ho jaye to yahan lambi khushk muddat bhi aa sakti hai.',
'Sanghar se markazi maidano tak faida tab barhta hai jab Rajasthan se aane wala system andar tak qaim rahe. Sirf sahil par jama hone wali nami se poori mashriqi patti ko ek jaisa hissa nahi milta.',
'Delta aur sahil par Arabian Sea ki nam hawa agar Gujarat ke qareeb circulation se milay to baarish barh sakti hai. Offshore trough samandar par ruk jaye to sahili aur andarooni hisson mein farq reh sakta hai.',
'Shumali Indus ke liye aham baat yeh hai ke monsoon trough kitna upar jata hai. Rajasthan ka low agar dakhan mein hi rahe to sahil par achhi baarish ke bawajood Upper Sindh khushk reh sakta hai.',
'Kirthar ke mashriqi daaman tak nami pohnchay to pahari dhalan hawa ko upar utha sakti hai. Sirf mashriqi Sindh mein chalne wala spell is patti tak lazmi nahi pohnchta.',
'Punjab ke shumal mashriqi daaman aur dakhan ke maidano ki baarish ka farq trough ki jagah se badal sakta hai. Bay ki hawa aur upar se aane wali maghribi lehar ka waqt khaas ahmiyat rakhta hai.',
'Potohar mein mashriq se nami aur maghribi hawa ki lehar ek waqt par milen to baarish ke mazboot spells ban sakte hain. Lehar jaldi guzar jaye to asar kam ho sakta hai.',
'Shumali mashriqi Punjab ke pahari daaman mein mashriqi hawa dhalan se takra kar uth sakti hai. Monsoon ka rukh agar dakhan mein rahe to yahan baarish ka silsila toot sakta hai.',
'Darmiyani aur mashriqi maidano mein Bay ka low apni nami barqarar rakhe to zyada raqba cover ho sakta hai. Trough upar chala jaye to baarish daaman tak simat sakti hai.',
'Cholistan aur dakhan ke liye Rajasthan se guzarte low ka rukh aham hai. Sirf upper Punjab mein faal monsoon is ilaqe ki kami poori nahi karta.',
'Maghribi Punjab mein Indus ko paar karne wali nami aur Sulaiman ke daaman ki uthaan dekhein. Agar hawa kamzor ho to barish ka markaz darya ke mashriq mein reh sakta hai.',
'KPK mein Hazara ki hawa-rukh dhalanon, darmiyani wadiyon aur janubi maidano ko alag dekhna chahiye. Nami ki gehrai aur maghribi lehar ka waqt tay karega ke asar kitna andar jata hai.',
'Malakand ki pahari wadiyon mein monsoon ki nami har jagah barabar nahi pohnchti. Gehri nami aur upar ki lehar milen to chand dhalanon par zyada baarish ho sakti hai.',
'Hazara ke mashriqi daaman mein monsoon hawa ki uthaan baarish barha sakti hai. Doosri taraf paharon ke peechay wali wadiyan kam baarish paa sakti hain.',
'Darmiyani KPK ke basin mein mashriq se aane wali nami ko pahari raaston se guzarna hota hai. Nami ki teh halki ho to garaj chamak chand hisson tak reh sakti hai.',
'Maghribi paharon ke liye nami ka Indus se aagay barhna aham hai. Westerly disturbance saath milay to uthaan barh sakti hai, warna monsoon ka zor mashriq mein reh sakta hai.',
'Janubi KPK mein dakhan mashriq se aane wali nami aur Sulaiman range ka milna aham hai. Trough Hazara ki taraf rahe to janubi maidano mein waqfa aa sakta hai.',
'Balochistan ka maghribi khushk raqba bohat bara hai. Mashriqi paharon aur Makran ke mazboot spells ke bawajood maghribi plateau ka total kam reh sakta hai.',
'Shumali buland ilaqon mein nami ka pahari silsilon tak pohnchna zaroori hai. Upar ki maghribi lehar saath de to garaj chamak barh sakti hai.',
'Mashriqi Balochistan mein upper Sindh ki taraf se nami aur Sulaiman ki dhalanon par uthaan aham hain. Bay ka low agar jaldi toot jaye to asar kam ho sakta hai.',
'Markazi plateau ke liye mashriq aur dakhan dono taraf se nami ka andar tak pohnchna zaroori hai. Pahari rukawat se qareebi wadiyon ke totals bhi mukhtalif ho sakte hain.',
'Maghribi Balochistan ka mamool bohat kam hai. Chand spells bhi is ilaqe ko upper third mein le ja sakte hain. Is ka matlab lazmi tor par bohat zyada millimetres nahi.',
'Makran aur janubi sahil par Arabian Sea mein darmiyani satah ki cyclonic circulation aur sahil ki taraf hawa dekhein. Samandar par baarish reh jaye to zameen ka total kam rahega.'
];
const boxlabel={Plains:'Northern plains',West:'Western belt',Arabian:'Arabian Sea',Rajasthan:'Rajasthan',Gujarat:'Gujarat',Bay:'Bay of Bengal'};
function modelsFor(p){
 const models=p.issue.models||(!S.live?D.spread[p.key]:null);
 if(!models)return [];
 return Object.entries(models).map(([name,a])=>({name,g:a.group,v:a.point?a.point[p.i]:E.sum(p.ms.map(m=>a.values[m][p.i]))}));
}
function mapSvg(pid,rows){
 const all=R[pid].children.flatMap(i=>R[i].map.flat()),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
 const xmin=Math.min(...xs),ymax=Math.max(...ys),w=(Math.max(...xs)-xmin)*.86,h=ymax-Math.min(...ys),k=Math.min(310/w,205/h);
 const pos=([x,y])=>[((x-xmin)*.86-w/2)*k+163,((ymax-y)-h/2)*k+110];
 let svg='',labels='';
 for(const i of R[pid].children){
  const path=R[i].map.map(r=>'M'+r.map(p=>pos(p).map(n=>fmt(n)).join(',')).join('L')+'Z').join('');
  const [x,y]=pos(R[i].centre),a=rows.find(p=>p.i===i);
  svg+='<path tabindex="0" role="button" aria-label="'+R[i].name+' '+E.classes[a.k]+'" data-i="'+i+'" fill="'+colors[a.k]+'" stroke="'+(S.i===i?'#103744':'#ffffff')+'" stroke-width="'+(S.i===i?3:1.4)+'" d="'+path+'"><title>'+R[i].name+' · '+E.classes[a.k]+'</title></path>';
  labels+='<text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" fill="#102e3d">'+(i-pid)+'</text>';
 }
 return '<svg class="map" viewBox="0 0 326 220" aria-label="'+R[pid].province+' rainfall outlook">'+svg+labels+'</svg>';
}
function breakdown(p){
 const key=R[p.i].name,rep=p.mode==='multi',a=modelsFor(p),yes=a.filter(z=>z.v>0).length;
 const v=p.route.map(k=>(rep&&k==='West'?'Balochistan box':rep&&k==='Plains'?'Punjab box':boxlabel[k])+' '+signed(p.b[k])+' mm').join(' aur ');
 const big=p.factors.filter(t=>t.val>.001),weak=p.factors.filter(t=>t.val<-.001).at(-1);
 const strongest=big.slice(0,2).map(q=>q.name).join(' aur '),weakText=weak?' Doosri taraf <b>'+weak.name+'</b> ne is farq ko kam kiya.':'';
 let str=rep?'Model families ka darmiyani rainfall signal':'NOAA NMME ki area-average rainfall anomaly';
 let explanation=key+' mein <b>'+E.classes[p.k]+'</b> ka palra bhaari hai. '+str+' <b>'+signed(p.r)+' mm</b> hai. ';
 if(p.ms.length>1){
  const peak=p.trend.indexOf(Math.max(...p.trend)),low=p.trend.indexOf(Math.min(...p.trend));
  explanation+='Sab se bara signal '+month[p.ms[peak]]+' mein '+signed(p.trend[peak])+' mm aur sab se chhota '+month[p.ms[low]]+' mein '+signed(p.trend[low])+' mm hai. ';
 }
 explanation+=p.k===1?'Beech ki category aagay hai. Kisi ek hissay mein tez spell phir bhi aa sakta hai.':p.k===0?'Is ka matlab poori muddat ki baarish mein kami ka rujhan hai. Darmiyan mein koi tez spell aa sakta hai.':'Yeh poore raqbe ka rujhan hai. Kuch hisse mamool se kam baarish bhi paa sakte hain.';
 if((p.k===2&&p.r<0)||(p.k===0&&p.r>0))explanation+=' <b>Do ishare alag hain.</b> Raw anomaly aur category mukhtalif simt mein hain. Category mein pichla record aur doosre factors bhi shamil hain.';
 if(p.gap<.08)explanation+=' <b>Muqabla qareeb hai.</b> Doosri category sirf '+fmt(p.gap*100)+' points peechay hai.';
 let body='<p>'+explanation+'</p><p>'+regionStory[p.i]+'</p><h3 class="subhead">Kis factor ka kitna asar hua?</h3><p>'+strongest+' ne <b>'+short[p.k]+'</b> ko '+short[p.second]+' se aagay rakha.'+weakText+'</p>';
 if(rep)body+='<p>'+p.groups+' model families mein se '+Math.round(p.groups*p.w)+' ka local aur aas paas ka mila hua signal positive tha. North–south signal '+signed(p.q,2)+' aur raaste ka signal '+signed(p.rr,2)+' hai. Yeh dono model ke scale par hain.</p>';
 body+='<p><b>'+v+'.</b> Yeh aas paas ki baarish ka ishara hai. Is se low ka exact raasta ya tareekh tay nahi hoti.</p>';
 if(a.length)body+='<p>'+yes+'/'+a.length+' model means mein area ki baarish ka signal positive hai. Sab se kam '+signed(Math.min(...a.map(t=>t.v)))+' mm aur sab se zyada '+signed(Math.max(...a.map(t=>t.v)))+' mm hai.</p>';
 return '<section class="card">'+tag('Regional discussion')+'<h2>Baarish ka yeh rujhan kyun?</h2>'+body+
 '<details><summary>Har factor ka asar</summary><p>Har number '+short[p.k]+' aur '+short[p.second]+' ke model log-odds ka farq dikhata hai. Plus se pehli category ko faida hua. Minus se doosri ko. Baseline mein purani class frequency aur fitted intercept shamil hain. Yeh percentages ya alag alag mausami asbaab ka saboot nahi hain.</p>'+
 table(['Model term','Asar'],p.factors.map(f=>tr([f.name,'<b class="'+(f.val>=0?'good':'bad')+'">'+signed(f.val,3)+'</b>'])).concat(tr(['Total margin',signed(p.logits[p.k]-p.logits[p.second],3)])))+
 '<p class="small">Fit through '+p.through+' · '+(rep?'Rainfall fields only. Temperature and ocean notes are separate context.':'Below, Near and Above have distinct fitted equations. A province uses its own area in the local and province terms.')+'</p></details>'+
 (a.length?'<details><summary>Model by model rainfall signal</summary>'+table(['Model mean','Family','Anomaly'],a.map(t=>tr([t.name,t.g,signed(t.v)+' mm'])))+'<p class="small">Ek hi family ke models related hain. Positive sign aur Above normal ki category alag cheezen hain.</p></details>':'')+'</section>';
}
function factors(p){
 const t=p.s,ob=p.issue.obs;
 const card=(key,value,desc)=>'<div class="factor"><b>'+key+'</b><strong>'+value+'</strong><p>'+desc+'</p></div>';
 let a='';
 if(t){
  a+=card('Arabian Sea',signed(t.Arabian,2)+' °C','Samandar ki satah ka model signal hai. Nami ko zameen tak lane ke liye hawa ka rukh bhi munasib hona chahiye.');
  a+=card('Bay of Bengal',signed(t.Bay,2)+' °C','Garam satah convection mein madad kar sakti hai. Low pressure ka banna aur Pakistan ki taraf barhna alag sawal hain.');
  a+=card('Pacific · Niño 3.4 box',signed(t.Nino,2)+' °C','Pacific ki garmi ya thandak Walker circulation ko badal sakti hai. Yeh forecast proxy hai. Is se El Niño ya La Niña ka elaan nahi hota.');
  a+=card('Indian Ocean · west − east',signed(t.WIO-t.EIO,2)+' °C','Dono taraf ki garmi ka farq moisture aur convection ki taqseem badal sakta hai. Yeh IOD jaisa model signal hai, official DMI ki reading alag hai.');
  a+=card('Regional air · 2 m',signed(p.t,2)+' °C','Garmi aur zameen–samandar ka farq heat low par asar daal sakta hai. Pressure aur hawa ki tasdeeq zaroori hai.');
  if(p.spring!=null)a+=card('Spring · Mar–May',signed(p.spring,2)+' °C','Yeh isi December se aglay spring ki air temperature prediction hai. Snow cover aur heating ki asal soorat baad mein maloom hogi.');
  if(p.z)a+=card('200 hPa · west / east',signed(p.z[0])+' / '+signed(p.z[1])+' m','Tibetan High ke liye upar ki satah ka ishara. Dono boxes ki height se high ki asal jagah ya jet ki speed tay nahi ki ja sakti.');
 }
 if(ob){
  const show=v=>v==null?'—':signed(v,2);
  a+=card('Index archive · '+new Date(Date.UTC(+p.key.slice(0,4),+p.key.slice(4)-3,1)).toLocaleString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'}),'','Niño 3.4 '+show(ob[0])+' °C · DMI '+show(ob[1])+' °C · PDO '+show(ob[2])+'. Dash ka matlab reading maujood nahi. Do mahine pehle ka record sirf pas-e-manzar ke liye hai.');
  a+=card('MJO · '+ob[5],'Phase '+ob[3]+' · '+fmt(ob[4],2),'RMM ki us din ki phase aur amplitude. MJO chand hafton mein badal sakti hai. Isay summer ke liye fix nahi kiya gaya.');
 }
 return '<section class="card">'+tag('Global to local')+'<h2>Samandar, hawa aur zameen</h2><p class="sub">'+(p.mode==='multi'?(t?'Yeh notes sirf context hain. Monthly groups ka score rainfall fields se bana hai.':'Is import mein sirf rainfall fields hain. Baqi factors ki measured values is batch mein nahi hain.'):'Ocean surface aur 2 m air forecast score mein shamil hain. Z200, spring aur archive readings sirf context hain.')+'</p>'+a+
 '<details open><summary>Kaun se systems par nazar rahegi?</summary><p><b>ITCZ aur monsoon trough.</b> In ki position se pata chalta hai ke hawaon ka milap aur baarish ki patti kis taraf rahegi. Onset, breaks aur withdrawal ke liye daily winds aur rainfall chahiye.</p><p><b>Somali jet, Mascarene High aur trade winds.</b> In se Arabian Sea se nami ke bahao mein tabdeeli aa sakti hai. Offshore trough ya mid-tropospheric cyclone (MTC) ka faida tab milega jab nami sahil ki taraf bhi jaye.</p><p><b>Bay systems.</b> Low-pressure area (LPA), depression ya upper-air circulation (UAC) ka Gujarat aur Rajasthan ki taraf barhna southern belt ke liye aham hai. Rukh badalne par northern plains ko zyada faida mil sakta hai.</p><p><b>Upar ki hawa.</b> Tibetan High, tropical easterly aur subtropical westerly jets ki jagah, saath hi western disturbance (WD) ka waqt, uthaan aur barish ki taqseem badal sakte hain.</p><p><b>Snow aur terrain.</b> Eurasia aur Himalaya ki baraf pighalne ka waqt spring heating ko badal sakta hai. Paharon ki hawa-rukh dhalanon par zyada, peeche kam baarish ho sakti hai.</p><p class="small">In systems ka waqt, ginti, taqat aur raasta abhi confirm nahi. In ko score mein alag se points nahi diye gaye.</p></details></section>';
}
function current(mode,y,m,i){return E.predict(mode,y,m,i,S.live?custom.issue:null)}
function record(p){
 const v={target:p.y,period:period(p.mode,p.m),source_date:p.issue.date,method:modes[p.mode],province:R[p.i].province,area:R[p.i].name,forecast:E.classes[p.k],below:p.prob[0],near:p.prob[1],above:p.prob[2],normal_mm:p.cm.n,low_mm:p.cm.l,high_mm:p.cm.h,forecast_signal_mm:p.r};
 if(!S.live&&p.y<2027)for(const k of E.refNames){const q=E.truth(k,p.i,p.ms,p.y);v[k]=E.classes[q.k];v[k+'_mm']=q.mm;v[k+'_hit']=+(q.k===p.k)}
 return v;
}
const links=(i,txt)=>'<button class="tablink" data-i="'+i+'">'+txt+'</button>';
function outlook(){
 const {mode,year,m,i}=S,pid=R[i].parent??i,live=S.live;
 const modesAvail=live?custom.modes:Object.keys(modes),ms=live&&['multi','roll'].includes(mode)?[custom.month]:E.options[mode];
 const years=live?[custom.year]:range(2021,['dec','early'].includes(mode)?2027:2026).reverse();
 const p=current(mode,year,m,i),rows=[pid,...R[pid].children].map(j=>current(mode,year,m,j)),isDec=['dec','early'].includes(mode);
 const forecast=year>2026,history=!live&&!forecast;
 const intro='<div class="intro">'+tag(live?'Imported NOAA files':history?'Historical replay · '+year:'Early outlook · December 2026 issue')+'<h1>'+period(mode,m)+' '+year+'</h1><p class="sub">'+(isDec?'December issue · June, July aur August. September ka grid available nahi.':mode==='may'?'May ki ek hi issue se June–September ka total.':'Pichlay calendar month ki issue. Lead 30 din se kam bhi ho sakta hai.')+'</p></div>';
 const controls='<div class="controls">'+choose('mode','Forecast window',listModes(modesAvail),mode)+choose('year','Summer',years.map(y=>[y,y]),year)+(m?choose('m','Target',ms.map(v=>[v,month[v]]),m):'')+choose('i','Area',[pid,...R[pid].children].map(q=>[q,R[q].name]),i)+'</div>'+
 '<div class="picker">'+P.map(q=>'<button data-i="'+q+'" class="'+(q===pid?'active':'')+'">'+R[q].province+'</button>').join('')+'</div>';
 const gapNotice=p.gap<.08?'<div class="note warn">Qareebi muqabla · '+short[p.k]+' '+pct(p.prob[p.k])+' aur '+short[p.second]+' '+pct(p.prob[p.second])+'.</div>':'';
 const scores='<div class="bar">'+p.prob.map((v,j)=>'<span style="width:'+v*100+'%;background:'+colors[j]+'"></span>').join('')+'</div><div class="bars">'+p.prob.map((v,j)=>'<span>'+short[j]+' <b>'+fmt(v*100,1)+'%</b></span>').join('')+'</div>';
 const hero='<section class="card hero">'+tag(period(mode,m)+' '+year+' · '+p.issue.date)+'<h2>'+R[i].name+'</h2><div class="line"><strong class="call">'+E.classes[p.k]+'</strong><span class="stat">'+pct(p.prob[p.k])+' <span>weight</span></span></div>'+scores+gapNotice+rule+'<div class="split"><div><div class="stat">'+signed(p.r)+' <span>mm</span></div><small>'+(mode==='multi'?'Family median anomaly':'NMME rainfall anomaly')+'</small></div><div><div class="stat">'+fmt(p.cm.n)+' <span>mm</span></div><small>GPCC mean · 1981–2010</small></div></div>'+rule+'<div class="sub"><b>Near normal</b> &nbsp;'+fmt(p.cm.l,2)+' – '+fmt(p.cm.h,2)+' mm</div><small>Weights model ki raaye hain. Inhein historical accuracy na samjhein. Anomaly model ke apne normal se hai.</small></section>';
 const right='<section class="card">'+tag(R[pid].province+' · 5 sub-regions')+'<div class="line"><h2>Regional outlook</h2><div class="legend">'+[0,1,2].map(k=>pill(k)).join('')+'</div></div>'+mapSvg(pid,rows)+table(['Area','Forecast','Weight','Signal'],rows.map(q=>tr([links(q.i,(q.i===pid?'':'<span class="tick">'+(q.i-pid)+'</span>')+R[q.i].name),pill(q.k),pct(q.prob[q.k]),'<span class="nowrap">'+signed(q.r)+'</span>'],i===q.i?'sel':'')))+
 '<p class="small">Signal in mm. Tafseel ke liye map ya ilaqe ka naam chunein. Province ka average raqbe se nikalta hai.</p><details><summary>Boundary · '+R[i].km2.toLocaleString('en-US')+' km²</summary><p>'+districtHint(i)+'</p><p class="small">TMD ki custom grouping. Zilon ke naam sirf hudood samajhne ke liye hain.</p></details></section>';
 let timeline='';
 if(isDec){
  const sub=[6,7,8].map(j=>current('early',year,j,i));
  timeline='<section class="card">'+tag('One December issue')+'<h3>Mahine ke hisaab se</h3><div class="flow">'+sub.map(u=>'<button data-month="'+u.m+'">'+month[u.m]+pill(u.k)+signed(u.r)+' mm</button>').join('')+'</div>'+(m?'<button class="tablink" data-month="0">June–August ka total dekhein</button>':'<p class="small">Har month ka alag fit hai. Teen mahino ki jama baarish ka score alag nikalta hai.</p>')+'</section>';
 }
 const skill=range(2021,2026).map(y=>E.predict(mode,y,m,i));
 const val=E.refNames.map(k=>[k,skill.filter(q=>E.truth(k,i,q.ms,q.y).k===q.k).length]);
 const skillCard='<section class="card">'+tag('Same area & lead · 2021–26')+'<h3>Is forecast ka purana record</h3>'+val.map(([k,n])=>'<div class="pair"><span>'+k+'</span><b>'+ratio(n,6)+'</b></div>').join('')+'<p class="small">Sirf 6 seasons. TMD ka 90% target abhi prove nahi hua.</p><button class="tablink" id="inspect">In 6 cases ko dekhein →</button></section>';
 const actual=history?'<section class="card">'+tag('Verification · '+year)+'<h3>Prediction aur asal baarish</h3>'+table(['Source','Total mm','Category','Match'],E.refNames.map(k=>{let a=E.truth(k,i,p.ms,year);return tr([k,fmt(a.mm,2),pill(a.k),a.k===p.k?'Hit':'Miss'])}))+'<p class="small">Har product ki apni 1981–2010 normal range lagai gayi hai.</p></section>':'';
 lastExport=R.map(r=>record(current(mode,year,m,r.id)));
 return intro+controls+(live?note('Imported comparison · Original archive mehfooz hai. <button class="tablink" id="exitImport">Close import</button>'):history?'<div class="actions"><button class="tablink" id="latest">← June–August 2027</button><button class="tablink" id="back">Backtest results</button></div>':'')+
 '<div class="grid"><div>'+hero+actual+timeline+breakdown(p)+'</div><div>'+right+skillCard+factors(p)+'</div></div>'+
 '<div class="actions"><button id="csv" class="primary">Export 24 areas · CSV</button><button id="print">Print outlook</button></div>';
}
const spans=['2021–26','2025–26','2021–24',...range(2021,2026).reverse().map(String)];
function testView(){
 const {level,province,span,bmode,ref,bm,region}=S;const a=E.options[bmode],ys=span.length===4?[+span]:range(+span.slice(0,4),2000+Number(span.slice(-2)));
 const areas=R.filter(r=>r.level===level&&(province==='All'||r.province===province)),ids=areas.filter(r=>region==='All'||r.id===+region);
 const controls='<div class="controls">'+choose('bmode','Forecast',listModes(['multi','roll','may','dec','early']),bmode)+choose('level','Count by',[['zone','Sub-region'],['province','Whole province']],level)+choose('span','Summer',spans.map(q=>[q,q]),span)+choose('ref','Reference',E.refNames.map(q=>[q,q]),ref)+choose('province','Province',[['All','All four'],...P.map(j=>[R[j].province,R[j].province])],province)+(level==='zone'?choose('region','Region',[['All','All in selection'],...areas.map(q=>[q.id,q.name])],region):'')+(a.length>1?choose('bm','Month',[[0,'All months'],...a.map(q=>[q,month[q]])],bm):'')+'</div>';
 const rs=[];
 for(const y of ys.slice().reverse())for(const m of a)if(!bm||m===bm)for(const r of ids){
  const p=E.predict(bmode,y,m,r.id),v=E.truth(ref,r.id,p.ms,y);
  rs.push({p,v,hit:p.k===v.k,old:D.control[y+'-'+m+'-'+r.province]});
 }
 const n=rs.length,h=rs.filter(q=>q.hit).length,groups=province==='All'?P.map(i=>R[i].province):[...new Set(rs.map(q=>R[q.p.i].name))];
 const rows=groups.map(g=>{const z=rs.filter(q=>R[q.p.i].province===g||R[q.p.i].name===g);return tr([g,...E.refNames.map(k=>{const val=z.filter(q=>E.truth(k,q.p.i,q.p.ms,q.p.y).k===q.p.k).length;return val+'/'+z.length+'<br><b>'+pct(val/z.length)+'</b>'})])});
 const correct=rs.filter(q=>q.old===E.classes[q.v.k]).length;
 const result='<section class="card"><h2>'+ref+' · '+(level==='zone'?'Sub-regions':'Whole provinces')+'</h2><div class="scorebox">'+[['Correct',h+'/'+n],['Accuracy',pct(h/n)],['Missed',n-h]].map(([l,v])=>'<div><small>'+l+'</small><div class="stat">'+v+'</div></div>').join('')+'</div>'+
 '<p class="subhead">90% target · '+Math.ceil(.9*n)+'/'+n+' needed</p><p class="sub">Har area aur period sirf ek baar gina gaya hai. Qareebi ilaqon ke results aapas mein related hain. Chhoti selection mein 90% poore model ka score nahi.</p>'+
 (level==='province'&&bmode==='multi'?note('Wohi province aur mahine. Purani probabilities ko mila kar <b>'+correct+'/'+n+'</b>, seedha regional model <b>'+h+'/'+n+'</b>. Training ka data aur raqba dono badle hain.'):'')+
 '<details><summary>Constant forecast checks</summary>'+table(['Har dafa ek hi category','Hits'],E.classes.map((v,k)=>tr([v,ratio(rs.filter(q=>q.v.k===k).length,n)])))+'<p class="small">These simple comparisons keep every case. Always choosing a wet category can do well in wet years.</p></details></section>';
 const visible=rs.filter(q=>!S.miss||!q.hit);lastExport=visible.map(q=>record(q.p));
 const details=visible.map(({p,v,hit})=>tr(['<button class="tablink" data-open="'+[p.i,p.y,p.m].join(',')+'">'+R[p.i].name+'<br><span class="muted">'+period(bmode,p.m)+' '+p.y+'</span></button>',pill(p.k),pill(v.k),fmt(v.mm,2),fmt(v.l,2)+'–'+fmt(v.h,2),'<strong class="'+(hit?'good':'bad')+'">'+(hit?'Hit':'Miss')+'</strong>']));
 return '<div class="intro">'+tag('Verification · 2021–2026')+'<h1>Historical backtest</h1><p class="sub">Monthly groups uses the area version of TMD 2.9.1. NMME, May and December each have separate fits.</p></div>'+controls+'<div class="grid"><div>'+result+'</div><section class="card"><h2>Ground & satellite checks</h2>'+table(['Area',...E.refNames],rows)+'<p class="small">GPCC is an interpolated gauge analysis. CHIRPS and GPCP blend satellite and gauge data. GPCP is coarse. These references can share observations.</p></section></div>'+
 '<section class="card"><div class="line"><h2>Cases · '+visible.length+'</h2><div class="flex"><button id="miss">'+(S.miss?'Show all':'Misses only')+'</button><button class="primary" id="csv" '+(visible.length?'':'disabled')+'>Export CSV</button></div></div><p class="sub">Area par tap karein. Har case ki prediction, wajah aur teenon references khul jayenge.</p>'+table(['Area & target','Forecast',ref,'Rain mm','Near mm','Result'],details)+'</section>';
}
function method(){
 return '<div class="intro">'+tag('How to read this edition')+'<h1>Forecast method</h1></div><div class="reading">'+
 '<section class="card"><h2>Har ilaqe ka apna mamool</h2><p>138 districts, 20 alag sub-regions aur chaar provinces. Pehle zameen ke raqbe ke hisaab se grid ki baarish ko average karte hain. Phir usi jagah aur muddat ke 1981–2010 record se category nikalti hai.</p><p>Sab se khushk teesra hissa Below, darmiyani teesra Near aur sab se geela teesra Above normal hai. Boundary par Near count hota hai. Season ka total ek baar classify hota hai.</p>'+
 note('June 2026 mein GPCC par overall Sindh 8.87 mm tha, jo 8.59 mm ki upper limit se zyada hai. Lower Sindh mein sirf 0.28 mm tha, jabke uski lower limit 1.47 mm thi. TMD monthly groups ne overall Sindh sahi aur Lower Sindh ghalat kaha. CHIRPS aur GPCP ne overall Sindh ki alag categories dikhayeen.')+
 '<button id="example" class="tablink">June 2026 ki tafseel →</button></section>'+
 '<section class="card"><h2>Teen alag calculations</h2><p><b>Below normal.</b> Ilaqay mein baarish ki kami, aas paas ka khushk signal aur dono ka ek hi simt mein hona check hota hai.</p><p><b>Near normal.</b> Signal ka size, ilaqon ke darmiyan farq aur mukhalif rujhan alag model mein jate hain. Model groups mein aapas ka phailao bhi dekha jata hai.</p><p><b>Above normal.</b> Ilaqay ki zyada baarish aur qareebi raaste ka mila hua signal dekha jata hai. Monthly groups mein Bay aur Arabian Sea ke rain fields bhi shamil hain.</p><p>Teen separate logistic fits ke scores ko mila kar 100% kiya jata hai. Sab se bara score forecast hai. Signal mm ka matlab model ke apne normal se farq hai. Use GPCC mean mein jor kar actual prediction na samjhein.</p><p>2019 se pichlay season tak training hui. 2025 se aagay ka fit 2024 par lock hai. Model groups aur NMME ki comparison purane results dekh kar ki gayi. Yeh blind test nahi hai.</p></section>'+
 '<section class="card"><h2>Grand Weather Alliance · 2024</h2><p>Monsoon 2024 Forecast, second edition, 25 May. Chapters 2, 4, 5 aur 6 mein global factors, regional assessment aur experts ke notes milte hain. Appendix mein 64 stations bhi thay. TMD ne regional discussion ka andaaz liya hai. 2027 ka nateeja TMD ka apna hai.</p>'+
 table(['2024 mein kis ne kya dekha','TMD mein kaise dikhaya'],[
 ['Haseeb Khawaja · ENSO, IOD, Tibetan High','Pacific aur Indian Ocean signals, 200 hPa heights jahan milen'],
 ['Hamza Hashmi · Somali winds, MJO, MTC, PDO','Archive readings aur moisture flow ke liye sharaait'],
 ['Ghulam Murtaza · Bay lows aur unka rukh','Gujarat, Rajasthan aur aas paas ki rainfall guidance'],
 ['Umair Dero · south aur north ka farq','Alag ilaqon ke maps aur regional contrast'],
 ['Danish Baig · local heat, Arabian Sea','2 m temperature aur samandar ki satah ka signal'],
 ['Faiza Baloch · spring uncertainty','December outlook ka alag backtest'],
 ['Yasar Umer · onset, withdrawal','Monthly breakdown aur daily confirmation ki zaroorat']].map(a=>tr(a)))+
 '<p class="small">In experts ne 2027 ki TMD prediction issue nahi ki. Jahan formula ya current data nahi mila, wahan usay nazriya ya watch point ke taur par rakha hai.</p></section>'+
 '<section class="card"><h2>Data &amp; limits</h2><p>NOAA CPC NMME issue files · GPCC 0.25° · CHIRPS v3 0.05° · GPCP 2.5°. Native forecast grid 1°. Regional borders are TMD groupings of WFP CO Pakistan COD-AB districts (September 2024 edition). Maps are simplified for display. Islamabad Capital Territory, GB and AJK are outside this four-province comparison.</p><p>Model months ki ginti June se September hai. December se sirf June–August tak data hai. Kisi bhi model ke liye flood alerts, local intensity ya exact dates ka daawa nahi.</p><p><a href="https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/">NOAA archive</a> · <a href="https://opendata.dwd.de/climate_environment/GPCC/">GPCC</a> · <a href="https://www.chc.ucsb.edu/data/chirps3">CHIRPS</a> · <a href="https://psl.noaa.gov/data/gridded/data.gpcp.html">GPCP</a> · <a href="https://data.humdata.org/dataset/cod-ab-pak">HDX</a> · <a href="https://creativecommons.org/licenses/by/3.0/igo/">CC BY 3.0 IGO</a></p></section></div>';
}
function inputs(){
 return '<div class="intro">'+tag('For the next issue')+'<h1>New NOAA forecast</h1></div><div class="reading"><section class="card"><h2>Import monthly files</h2><p>Ek hi issue ke original NetCDF anomaly files chunein. Processing is device par hogi. Archived results tabdeel nahi honge.</p>'+
 choose('importMode','Data source',[['family','Individual model families'],['agg','NMME aggregate']],'family')+'<div class="note"><b>Individual models</b> · May–August issue ke tamam individual <code>prate</code> anomaly means chunein. Kam az kam 4 families chahiye. Combined NMME ko alag rakhein.</div><div class="note"><b>NMME aggregate</b> · <code>prate</code>, <code>tmp2m</code> aur <code>tmpsfc</code> chunein. <code>z200</code> optional hai. December mein Jun–Aug aur May mein Jun–Sep total bhi nikalta hai.</div>'+
 '<p><a href="https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/" target="_blank" rel="noopener">NOAA issue directories ↗</a> · Choose .ENSMEAN.anom.nc</p><input type="file" multiple id="files" accept=".nc"><div class="actions"><button class="primary" id="load">Calculate 24 areas</button></div><p id="error" role="status"></p><p class="small">Export before changing tabs or reloading. Imported forecasts stay only in the open outlook. Export the full CSV and keep original inputs. The device clock and imported files cannot prove issue time.</p></section></div>';
}
function bind(id,fn){const el=document.getElementById(id);if(el)el.onclick=fn}
function show(top=true){
 nav.innerHTML=Object.entries({outlook:'Outlook',test:'Backtest',guide:'Method',input:'New issue'}).map(([k,v])=>'<button data-page="'+k+'" class="'+(S.page===k?'active':'')+'">'+v+'</button>').join('');
 app.innerHTML=({outlook,test:testView,guide:method,input:inputs})[S.page]();
 document.querySelectorAll('[data-page]').forEach(el=>el.onclick=()=>{S.page=el.dataset.page;if(S.page!=='outlook')resetLive();show()});
 document.querySelectorAll('[data-i]').forEach(el=>{el.onclick=()=>{S.i=+el.dataset.i;show()};if(el.tagName==='path')el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.onclick()}}});
 document.querySelectorAll('[data-month]').forEach(el=>el.onclick=()=>{S.m=+el.dataset.month;S.mode=S.m?'early':'dec';show()});
 document.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>{[S.i,S.year,S.m]=el.dataset.open.split(',').map(Number);S.mode=S.bmode;S.page='outlook';show()});
 document.querySelectorAll('select').forEach(el=>el.onchange=()=>{
  if(el.id==='importMode')return;
  S[el.id]=['year','i','m','bm'].includes(el.id)?Number(el.value):el.value;
  if(el.id==='mode'){
   if(!E.options[S.mode].includes(S.m))S.m=E.options[S.mode][0];
   if(S.live&&S.mode==='roll')S.m=custom.month;
   if(!S.live&&S.year===2027&&!['dec','early'].includes(S.mode))S.year=2026;
  }
  if(['level','province'].includes(el.id))S.region='All';
  if(el.id==='bmode')S.bm=0;
  show(false);
 });
 bind('miss',()=>{S.miss=!S.miss;show(false)});
 bind('inspect',()=>{const {i,m,mode}=S;resetLive();Object.assign(S,{page:'test',bmode:mode,level:R[i].level,province:R[i].province,region:i%6?String(i):'All',bm:m,miss:false,span:'2021–26',ref:'GPCC'});show()});
 bind('back',()=>{S.page='test';show()});
 bind('example',()=>{Object.assign(S,{year:2026,m:6,mode:'multi',i:3,page:'outlook'});show()});
 bind('latest',()=>{Object.assign(S,{year:2027,m:0,mode:'dec'});show()});
 bind('exitImport',()=>{resetLive();show()});
 bind('csv',()=>{if(!lastExport.length)return;const keys=Object.keys(lastExport[0]),safe=v=>'"'+String(v).replaceAll('"','""')+'"';
 const body=[keys.join(','),...lastExport.map(row=>keys.map(k=>safe(row[k])).join(','))].join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+body],{type:'text/csv;charset=utf-8'}));a.download='TMD-Regional-'+(S.page==='test'?'backtest':S.mode+'-'+S.year+(S.m?'-'+S.m:''))+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)});
 bind('print',()=>window.print());
 bind('load',async()=>{
  const files=[...document.getElementById('files').files],err=document.getElementById('error');
  err.textContent='Reading files…';
  try{
   const candidate=await (document.getElementById('importMode').value==='family'?RegionalFamilies:RegionalImport)(files,D);
   const mode=candidate.modes[0],m=E.options[mode][0]===0?0:candidate.month;
   R.forEach(r=>E.predict(mode,candidate.year,m,r.id,candidate.issue));
   savedOverview={year:S.year,mode:S.mode,m:S.m};custom=candidate;
   Object.assign(S,{page:'outlook',live:true,mode,year:candidate.year,m});show();
  }catch(e){err.textContent=e.message;}
 });
 if(top)window.scrollTo(0,0);
}
function resetLive(){if(S.live){Object.assign(S,savedOverview,{live:false});custom=null}}
show();
