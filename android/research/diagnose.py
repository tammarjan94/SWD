"""Lead-by-lead reconciliation and post-event diagnostics, never used as forecast features."""
from pathlib import Path
import json, numpy as np,pandas as pd,itertools
P=Path(__file__).resolve().parent;A=P.parent/'app/assets'
sites=json.load(open(A/'sites.json'))
T=pd.read_csv(P/'days.csv.gz',index_col=0,parse_dates=True)
C=pd.read_csv(P/'counts.csv.gz').set_index(['site','target'])
U=pd.read_csv(P/'rmm.csv.gz',index_col=0,parse_dates=True)
D=pd.read_csv(P/'drivers.csv',index_col=0,parse_dates=True)
sat=pd.read_csv(P/'satellite-days.csv',index_col=0,parse_dates=True)
def load(fn):
 return pd.read_csv(fn).query("period=='test' and months==1 and variable=='p'").reset_index(drop=True)
a=load(P/'v24/hindcasts.csv.gz');b=load(P/'hindcasts.csv.gz')
fixed=['init','site','target','lead','actual','normal','class','cfs_mm_delta','nmme_mm_delta']
assert len(a)==9504 and a[fixed].equals(b[fixed])
d=a[fixed].copy()
for k,x in [('old',a),('new',b)]:
 for col in ['below','near','above','estimate','pick','gate']:d[k+'_'+col]=x[col]
 d[k+'_hit']=1*(x.pick==x['class'])
 d[k+'_miss']=1*((x.pick!=2)&(x['class']==2))
 d[k+'_fa']=1*((x.pick==2)&(x['class']!=2))
 d[k+'_call']=1*(x.pick==2)
 d[k+'_reversal']=1*(abs(x.pick-x['class'])==2)
 d[k+'_error']=(x.estimate-x.actual).abs()
 d[k+'_gap']=np.sort(x[['below','near','above']].values,axis=1)[:,2]-np.sort(x[['below','near','above']].values,axis=1)[:,1]
 d[k+'_bs']=((x[['below','near','above']].values-np.eye(3)[x['class']])**2).sum(1)
d['old_reason']=np.select([d.old_gate==1,d.old_gap==0],['active adjustment','equal baseline maxima'],default='unequal baseline maxima')
d['change']=np.select([(d.old_hit==0)&(d.new_hit==1),(d.old_hit==1)&(d.new_hit==0),d.new_hit==1],['recovered','regression','both correct'],default='both incorrect')
d['year']=d.target.str[:4].astype(int);d['month']=d.target.str[-2:].astype(int)
d['stage']=np.select([d.month.between(6,9),d.month.between(4,5),d.month.between(10,11)],['Monsoon','Pre','Post'],default='WD')
d['band']=np.select([d.lead<=2,d.lead<=5],['1-2','3-5'],default='6-11')
d['NMME_used']=1*((d.stage=='Monsoon')&(d.lead<=5)&d.nmme_mm_delta.notna())
# Public lagged inputs are preserved per issue for every miss.
for col,lag in [('nino',1),('ao',1),('nao',8),('dmi',8)]:
 d[col+'_lag'+str(lag)]=D[col].reindex(pd.to_datetime(d.init+'-01')-pd.DateOffset(months=lag)).values
by=d.groupby(['site','target'])
tally=by[['old_hit','new_hit','old_miss','new_miss','old_call','new_call','old_fa','new_fa']].sum()
tally['recovered']=by.change.apply(lambda s:(s=='recovered').sum())
tally['regression']=by.change.apply(lambda s:(s=='regression').sum())
regions=['Sindh','Punjab','KP','Balochistan']
def cut(a):
 a=sorted(a)
 def q(p):
  j=(len(a)-1)*p
  return a[int(np.floor(j))]*(1-j%1)+a[int(np.ceil(j))]*(j%1)
 return q(1/3),q(2/3)
def stats(h,t,k):
 vals=h[k];base=vals[t%12:360:12]
 lo,hi=cut(base);x=vals[t]
 return {k+'_base':np.mean(base),k+'_low':lo,k+'_high':hi,k+'_value':x,k+'_class':0 if x<lo else 2 if x>hi else 1}
def spells(r):
 return [sum(1 for _ in g) for wet,g in itertools.groupby(r>=1) if wet]
def summary():
 rows=[]
 for site in sites:
  i=site['site'];h=site['history']
  f=pd.read_csv(P/f'era{i}.csv.gz',index_col=0,parse_dates=True)
  assert f.index.equals(T.index)
  z=pd.DataFrame({'p':f.p,'wd':T[f'wd{i}']>0,'low':T[f'low{i}']>0,'tc':T[f'tc{i}']>0,'phase':U.phase.reindex(f.index)})
  z['source']=np.select([z.tc,z.low&z.wd,z.low,z.wd],['Tropical','WD + low','Low','WD'],default='No nearby track')
  for t in range(480,528):
   y=t//12+1981;m=t%12+1;key=f'{y}-{m:02}'
   row=dict(site=i,target=key,place=site['name'].split(' ·')[0],region=regions[i//5],lat=site['lat'],lon=site['lon'])
   for k in ['p','gpcp']+(['chirps'] if i==0 else []):row.update(stats(h,t,k))
   g=z.loc[key];r=g.p;w=spells(r)
   assert np.isclose(sum(r),row['p_value']) and h['wet'][t]==sum(r>=1)
   row.update(above_margin_mm=row['p_value']-row['p_high'],wet_days=int(sum(r>=1)),base_wet_days=np.mean(h['wet'][t%12:360:12]),
     spells=len(w),active_spells=sum(v>=2 for v in w),longest_wet=max(w,default=0),longest_dry=h['dry'][t],
     days_25=int(sum(r>=25)),days_50=int(sum(r>=50)),peak_day=str(r.idxmax())[:10] if r.max()>0 else '',peak_mm=r.max(),
     peak_share=r.max()/r.sum() if r.sum() else np.nan,roughness=r.std(),top3_share=r.nlargest(3).sum()/r.sum() if r.sum() else np.nan,
     peak_phase=g.loc[r.idxmax(),'phase'] if r.max()>0 else np.nan,active_MJO_days=(g.phase>0).sum(),rmm_known=g.phase.count(),
     overlap_days=sum(g.low&g.wd),wd_days=sum(g.wd),low_days=sum(g.low),tropical_days=sum(g.tc))
   row.update({k+'_tracks':n for k,n in C.loc[i,key].items()})
   sums=g.groupby('source').p.sum()
   assert abs(sums.sum()-r.sum())<.01
   for name,k in zip(['Tropical','WD + low','Low','WD','No nearby track'],['tc','joint','low','wd','other']):
    row[k+'_mm']=sums.get(name,0.)
   row['context']=sums.idxmax() if r.sum()>0 else 'Dry grid'
   row['peak_context']=g.loc[r.idxmax(),'source'] if r.sum()>0 else 'Dry grid'
   row['drivers']=('one day ≥50%' if row['peak_share']>=.5 else 'more wet days' if row['wet_days']>row['base_wet_days'] else 'other distribution')
   if i==0:
    v=sat[sat.index.strftime('%Y-%m')==key]
    row['frame_days_sampled']=len(v)
    if len(v):
     for k in ['CM','IM','nearby','outside','ir','h']:row['sampled_'+k]=v[k].sum()
   rows.append(row)
 return pd.DataFrame(rows)
m=summary().join(tally,on=['site','target'],validate='1:1')
d=d.merge(m.drop(columns=list(tally)),on=['site','target'],validate='m:1')
assert (d['class']==d.p_class).all()
old=d[d.old_miss==1].copy(); oldsites=m[m.old_miss>0]
assert len(old)==2737 and len(oldsites)==285 and len(m)==864
for label,obj in [('misses-2737',old),('missed-months-285',oldsites),('all-months',m),('paired',d),('regressions',d[d.change=='regression']),('false-alarms',d[d.new_fa==1])]:
 obj.to_csv(P/(label+('.csv.gz' if label=='paired' else '.csv')),index=False,float_format='%.5f')
a={}
for i,g in m.groupby('site'):
 a[i]=[[[int(z.target[:4]),z.p_value,z.old_hit,z.new_hit,z.wet_days,z.peak_mm,z.context,z.p_class==2,z.gpcp_class,z.old_call,z.new_call] for z in g.itertuples() if int(z.target[-2:])==j] for j in range(1,13)]
(A/'rainaudit.json').write_text(json.dumps(a,separators=(',',':'),allow_nan=False))
def aggregate(g):
 return pd.Series(dict(n=len(g),point_months=g.groupby(['site','target']).ngroups,observed_above=sum(g['class']==2),
   **{k:int(g[k].sum()) for k in ['old_hit','new_hit','old_miss','new_miss','old_fa','new_fa','old_call','new_call','old_reversal','new_reversal']},
   old_mae=g.old_error.mean(),new_mae=g.new_error.mean(),old_bs=g.old_bs.mean(),new_bs=g.new_bs.mean(),
   recovered=sum(g.change=='recovered'),regressed=sum(g.change=='regression')))
out=[]
for name,sub in [('All',d),('Monsoon',d[d.stage=='Monsoon'])]:
 for key in ['year','month','band','lead','stage','region','place','old_reason','context','peak_context','drivers']:
  for k,g in list(sub.groupby(key))+[('all',sub)]:out.append(dict(period=name,field=key,group=k,**aggregate(g)))
 print(name,aggregate(sub).to_dict())
 print('misses by prior rule',sub.query('old_miss==1').groupby('old_reason').size().to_dict())
 print('old missed hits now recovered',len(sub[(sub.old_miss==1)&(sub.new_miss==0)]),'lost upper hits',len(sub[(sub.old_miss==0)&(sub.new_miss==1)]))
 print(sub.groupby('year')[['old_hit','new_hit']].mean().round(4))
 print('confusion',pd.crosstab(sub['class'],sub.new_pick))
 q=sub[sub.old_miss==1].drop_duplicates(['site','target'])
 print('distinct misses',len(q),'GPCP upper',sum(q.gpcp_class==2),'CHIRPS upper',sum(q.chirps_class==2),'of',sum(q.site==0),'peak >=half',sum(q.peak_share>=.5),'50mm day',sum(q.peak_mm>=50),'more wet days',sum(q.wet_days>q.base_wet_days))
 print('contexts',q.context.value_counts().to_dict(),'every lead',len(sub.groupby(['site','target']).old_miss.sum().loc[lambda a:a==11]))
 print('leave year out',[(yr,round(100*(sub[sub.year!=yr].new_hit-sub[sub.year!=yr].old_hit).mean(),2)) for yr in range(2021,2025)])
 print('high confidence diagnostic',[(f,len(s),sum(s.new_fa),sum(s['class']==2)) for f in [0,.05,.1,.15] for s in [sub[(sub.new_pick==2)&(sub.new_gap>=f)]]])
pd.DataFrame(out).to_csv(P/'by-group.csv',index=False,float_format='%.5f')
