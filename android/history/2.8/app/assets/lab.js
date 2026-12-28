'use strict';
// Paired research log. The operational Rainfall model never sees results from this module.
const Lab = (() => {
  const O = Outlook;
  const finite = Number.isFinite;
  const clock = () => new Date(Date.now() + 18000000).toISOString().slice(0,10);
  const isSummer = t => [5,6,7,8].includes(t % 12);
  function fields(models, issue, target) {
    if (target !== issue+1 || !isSummer(target)) return null;
    const nm = models.NMMEprate, cf = models.CFSv2prate;
    const a = nm?.[O.key(target)], b = cf?.[O.key(target)];
    // The cached pair must come from this issue. A local-only cache predating Lab lacks these fields.
    const coast = b?.[22], arabian = a?.[20], plains = a?.[22];
    if (![coast,arabian,plains,a?.[21]].every(v=>finite(v)&&Math.abs(v)<5000)) return null;
    if (a[23] !== issue || b[23] !== issue) return null;
    return {issue,target,coast,arabian,plains};
  }
  function generate(sites, issue, skill, day=clock()) {
    if (sites.length!==18 || new Set(sites.map(s=>s.site)).size!==18 ||
        !isSummer(issue+1) || O.index(day)!==issue || !skill.runtime.guidance(issue+1)) return null;
    const f=O.features(skill.runtime.indices,issue,1,1), rows=[];
    if (!f.ready) return null;
    for (const p of sites) {
      const x=Monsoon28.predict(p,f,skill.gates,skill.runtime), c=x.comparison;
      if (!c || !x.signal?.[0].summer?.sea || !x.signal[0].summer.areas) return null;
      rows.push({site:p.site, cuts:x.cuts, prob27:c.prob27, mm27:c.mm27, prob28:x.prob, mm28:x.value,
          local:x.signal[0].external, actual:null});
    }
    return {version:'2.8',day,target:O.key(issue+1),rows,stamp:Date.now(),
      fields:skill.runtime.guidance(issue+1),sea:skill.runtime.basin(issue+1).sea};
  }
  // Separate keys in the existing database. add() can only succeed once per target.
  const prefix='jjaspair/';
  async function store(batch) {
    if (!batch || batch.day!==clock() || O.index(batch.target)!==O.index(clock())+1) return;
    try {
      await SeasonData.tx('cache',true,s=>s.add(batch,prefix+batch.target));
    } catch (e) {
      if (!(await SeasonData.tx('cache',false,s=>s.get(prefix+batch.target)))) throw e;
    }
  }
  const history=()=>SeasonData.tx('cache',false,s=>s.getAll(IDBKeyRange.bound(prefix,prefix+'\uffff')));
  // Persist only a missing observation on the original record, even if two checks overlap.
  async function attach(batch,site,total) {
    return SeasonData.tx('cache',true,s=>{
      const key=prefix+batch.target, r=s.get(key);
      r.onsuccess=()=>{
        const original=r.result;
        if (original?.stamp!==batch.stamp) return;
        const row=original.rows.find(v=>v.site===site);
        if (!row || finite(row.actual)) return;
        row.actual=total;
        s.put(original,key);
      };
    });
  }
  function complete(daily, target) {
    const [year,m]=target.split('-').map(Number);
    const n=new Date(Date.UTC(year,m,0)).getUTCDate();
    const p=daily?.precipitation_sum, days=daily?.time;
    if (p?.length!==n || days?.length!==n) return null;
    let sum=0;
    for (let j=0;j<n;j++) {
      if (days[j]!==target+'-'+String(j+1).padStart(2,'0') || !finite(p[j]) || p[j]<0) return null;
      sum+=p[j];
    }
    return Math.round(sum*10)/10;
  }
  const due = v => v.target < new Date(Date.now()+18000000-10*86400000).toISOString().slice(0,7)
    && v.rows.some(r=>!finite(r.actual));
  async function verify(sites,signal,progress) {
    const batch=(await history()).find(due);
    if (!batch) return 'No completed month is due for checking.';
    const [y,m]=batch.target.split('-').map(Number);
    let pending=0, count=0;
    for (const r of batch.rows) {
      if (signal.aborted) return '';
      count++;
      if (finite(r.actual)) continue;
      const p=sites.find(s=>s.site===r.site);
      progress('Checking '+batch.target+' · point '+count+' of '+batch.rows.length);
      try {
        const a=await Weather.net('archive',{latitude:p.lat,longitude:p.lon,start_date:batch.target+'-01',
          end_date:new Date(Date.UTC(y,m,0)).toISOString().slice(0,10), daily:'precipitation_sum,temperature_2m_mean',
          models:'era5',timezone:'Asia/Karachi'},signal);
        const total=complete(a.daily,batch.target);
        if (a.utc_offset_seconds!==18000 || a.daily_units?.precipitation_sum!=='mm' || !finite(total)) pending++;
        else await attach(batch,r.site,total);
      } catch(e) { pending++; }
    }
    return batch.target+' · '+(18-pending)+' of 18 verified.'+(pending?' Retry when data are available.':'');
  }
  function csv(b) {
    const header='issued_pkt,target,site,low,high,main_below,main_near,main_above,main_mm,trial_below,trial_near,trial_above,trial_mm,era5_mm';
    return [header,...b.rows.map(r=>[b.day,b.target,r.site,...r.cuts,...r.prob27,r.mm27,...r.prob28,r.mm28,r.actual??''].join(','))].join('\n');
  }
  return { fields,generate,store,history,complete,verify,due,csv };
})();
