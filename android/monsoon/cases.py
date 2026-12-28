"""Rebuild all 288 paired cases, confidence, daily and satellite diagnostics.
Run after the two forecast ledgers and post-event extraction. No post-event inputs influence a forecast."""
from pathlib import Path
import json,sys,calendar
import pandas as pd,numpy as np
D=Path(__file__).resolve().parent;R=D.parent/'research';A=D.parent/'app/assets'
keys=['site','target'];classes=['Below','Near','Above']
def load(k):
 return pd.read_csv(R/f'v{k}-hindcasts.csv.gz').query("period=='test' and lead==1 and variable=='p' and months==1").reset_index(drop=True)
a,b=load(26),load(27)
fixed='init site target lead actual normal class cfs_mm_delta nmme_mm_delta'.split()
assert a[fixed].equals(b[fixed]) and len(a)==864
d=a[fixed].rename(columns={'class':'observed'}).copy()
for prefix,x in [('old_',a),('new_',b)]:
 for k in ['below','near','above','pick','estimate']:d[prefix+k]=x[k]
 d[prefix+'hit']=1*(x['class']==x.pick);d[prefix+'miss']=1*((x['class']==2)&(x.pick!=2))
 d[prefix+'fa']=1*((x['class']!=2)&(x.pick==2))
 d[prefix+'opposite']=1*(abs(x.pick-x['class'])==2)
 pp=x[['below','near','above']].values;gap=np.sort(pp,axis=1)
 d[prefix+'gap']=gap[:,2]-gap[:,1]
 d[prefix+'brier']=np.square(pp-np.eye(3)[x['class']]).sum(axis=1)
 d[prefix+'ae']=abs(x.estimate-x.actual)
d['month']=d.target.str[-2:].astype(int);d['year']=d.target.str[:4].astype(int)
assert np.all(d.target==pd.PeriodIndex(d.init,freq='M').shift(1).astype(str))
d.to_csv(D/'all-lead1.csv.gz',index=False,float_format='%.7f')
d=d[d.month.between(6,9)].copy()
m=pd.read_csv(R/'all-months.csv')
m=m.iloc[:,:m.columns.get_loc('frame_days_sampled')].drop(columns=[v for v in m if v.startswith('chirps')],errors='ignore')
d=d.merge(m,on=keys,validate='1:1').merge(pd.read_csv(D/'effects.csv'),on=keys,validate='1:1')
assert (d.observed==d.p_class).all() and len(d)==288 and d.old_hit.sum()==120
d['result']=np.select([(d.old_hit==0)&(d.new_hit==1),(d.old_hit==1)&(d.new_hit==0),d.new_hit==1],['Recovered','Regression','Both correct'],default='Both missed')
d['wet_delta']=d.wet_days-d.base_wet_days
d['cut_distance']=np.minimum(abs(d.actual-d.p_high),abs(d.actual-d.p_low))
d['without_peak']=np.select([d.actual-d.peak_mm<d.p_low-1e-5,d.actual-d.peak_mm>d.p_high+1e-5],[0,2],default=1)
d['peak_changes_class']=1*(d.without_peak!=d.observed)
d['nudge']=d.new_above-d.old_above
# Official score stays on the original ERA5 thresholds. Test other products on their own normals.
c=pd.read_csv(D/'chirps3.csv.gz')
c['month']=c.target.str[-2:].astype(int)
cs=c[c.target<'2011'];assert (cs.groupby(['site','month']).size()==30).all()
for val,key in [('chirps3_mm','ch'),('patch_mm','patch')]:
 h=cs.groupby(['site','month'])[val].quantile([1/3,2/3]).unstack()
 h.columns=[key+'_low',key+'_high'];c=c.join(h,on=['site','month'])
 c[key+'_class']=np.select([c[val]<c[key+'_low'],c[val]>c[key+'_high']],[0,2],default=1)
d=d.merge(c.drop(columns='month'),on=keys,validate='1:1')
d['sat_agree']=1*(d.ch_class==d.observed)+1*(d.gpcp_class==d.observed)
d['sat_match']=np.select([d.sat_agree==2,d.sat_agree==1,d.ch_class==d.gpcp_class],['Both agree','One agrees','Both differ'],default='All differ')
cm=pd.read_csv(D/'cmorph-daily.csv.gz');g=cm.groupby(keys)
cm_tot=g.agg(cmorph_mm=('cmorph_mm','sum'),cm_days=('cmorph_mm','count'),cm_wet=('cmorph_mm',lambda x:sum(x>=1)),cm_peak_mm=('cmorph_mm','max'),cm_lat=('grid_lat','first'),cm_lon=('grid_lon','first'))
cm_tot['cm_peak']=cm.loc[g.cmorph_mm.idxmax()].set_index(keys).utc_day
cm_tot.loc[cm_tot.cm_peak_mm<=0,'cm_peak']=None
d=d.join(cm_tot,on=keys);assert all(d.cm_days==pd.to_datetime(d.target+'-01').dt.days_in_month)
def category(x):return np.select([x<d.p_low,x>d.p_high],[0,2],default=1)
for k in ['cfs','nmme']:
 d[k+'_amount_class']=category(np.clip(d.normal+d[k+'_mm_delta'],0,None))
d['grid_direction']=np.select([d.nmme_mm_delta>0,d.nmme_mm_delta<0],['Wetter','Drier'],default='Flat')
d['input_date']=(pd.PeriodIndex(d.init,freq='M')-1).astype(str)
fields=pd.read_csv(D/'physical.csv',index_col=0)
fields.index=fields.index.str[:7]
d=d.join(fields[['nino','ao','HeatLow','Trough','SomaliVector','MonsoonPressureGradient','WNP500','Tibet200','shear','Moisture','Soil']].add_prefix('lag2_'),on='input_date')
for k in ['nao','dmi']:
 d['lag9_'+k]=fields[k].reindex((pd.PeriodIndex(d.init,freq='M')-8).astype(str)).values
olr=pd.read_csv(R/'summer-olr.csv.gz',index_col=0,parse_dates=True)
og=olr.northward.resample('MS').sum(min_count=27);og.index=og.index.strftime('%Y-%m')
d=d.join(og.rename('northward_proxy_days'),on='target')
frames=pd.read_csv(D/'frames.csv.gz')
f=frames[frames.layer=='im'].copy();f['target']=f.utc_day.str[:7]
f['near_only']=((f.visible==0)&(f.pixels_around>0)).astype(int)
d=d.join(f.groupby(keys).agg(im_days=('file_ok','sum'),im_here=('visible','sum'),im_around_only=('near_only','sum')),on=keys)
# Separate the local peak and a UTC-day product. Do not shift one-day totals arbitrarily.
sat=cm.merge(f,on=['site','utc_day','target'],validate='1:1').set_index(['site','utc_day'])
pre=[];eu=frames[frames.layer!='im'].set_index(['site','utc_day','layer','pkt_start'])
for r in d.itertuples():
 dat={};n=None
 if isinstance(r.peak_day,str):
  dt=pd.Timestamp(r.peak_day)
  for delta,name in [(-1,'prior'),(0,'same'),(1,'next')]:
   day=(dt+pd.Timedelta(days=delta)).strftime('%Y-%m-%d')
   if (r.site,day)in sat.index:
    v=sat.loc[(r.site,day)]
    dat['cm_'+name]=v.cmorph_mm
    dat['im_'+name]=('Point' if v.visible==1 else 'Nearby' if v.pixels_around>0 else 'Blank')if v.file_ok else None
  for hh in ['05','11','17','23']:
   for kind in ['ir108','h63']:
    key=(r.site,r.peak_day,kind,r.peak_day+' '+hh+':00')
    if key not in eu.index:continue
    v=eu.loc[key]
    dat[kind+'_'+hh]=v.ir_gray if kind=='ir108' else ('Point' if v.visible==1 else 'Nearby' if v.pixels_around>0 else 'Blank')if v.file_ok else None
 pre.append(dat)
d=pd.concat([d.reset_index(drop=True),pd.DataFrame(pre)],axis=1)
def assess(r):
 d1={0:'Below',1:'Near',2:'Above'}
 x=[]
 if r.old_hit:x.append('2.6 matched ERA5'+(' by a narrow margin.' if r.old_gap<.05 else '.'))
 elif abs(r.old_pick-r.observed)==2:x.append('2.6 chose the opposite extreme.')
 else:x.append('2.6 missed by one category.')
 if r.observed!=1:
  if abs(r.nmme_mm_delta)<1:x.append('Local NMME departure was under 1 mm.')
  elif (r.nmme_mm_delta>0)==(r.observed==2):x.append('Local NMME leaned in the observed direction.')
  else:x.append('Local NMME leaned away from the observed category.')
 if r.cut_distance<=1:x.append('Within 1 mm of an ERA5 threshold.')
 if r.peak_changes_class:x.append('Removing the peak day would move ERA5 to '+d1[r.without_peak]+'.')
 elif r.wet_delta>=2:x.append('At least two more wet days than usual.')
 elif r.wet_delta<=-2:x.append('At least two fewer wet days than usual.')
 if r.ch_class!=r.patch_class:x.append('The CHIRPS category changes across the 3 × 3 patch.')
 if r.sat_agree==0:x.append('Neither comparison grid shares the ERA5 category.')
 elif r.sat_agree==2:x.append('Both comparison grids support ERA5.')
 if r.new_pick!=r.old_pick:
  x.append('2.7 changes the call to '+d1[r.new_pick]+'.')
 if r.new_gap<.05:x.append('The 2.7 lead over the runner-up is under five percentage points.')
 return ' '.join(x)
d['assessment']=[assess(r)for r in d.itertuples()]
d.to_csv(D/'cases.csv',index=False,float_format='%.6f')
def stats(v):
 n=len(v);o=v.old_hit.sum();z=v.new_hit.sum()
 return dict(n=n,old=o,new=z,rate=100*z/n,net=z-o,recovered=(v.result=='Recovered').sum(),lost=(v.result=='Regression').sum(),
 **{k: v[k].sum()for k in ['old_fa','new_fa','old_miss','new_miss','old_opposite','new_opposite']},
 **{k:v[k].mean()for k in ['old_ae','new_ae','old_brier','new_brier']},ch_match=(v.ch_class==v.observed).sum(),gpcp_match=(v.gpcp_class==v.observed).sum())
rows=[dict(group='All',key='JJAS',**stats(d))]
for k in ['region','place','month','year','target','observed','old_hit','old_pick','new_pick','sat_match','result','peak_changes_class','context']:
 for key,v in d.groupby(k):rows.append(dict(group=k,key=key,**stats(v)))
for k,q in {'One day ≥50%':d.peak_share>=.5,'Within 1 mm':d.cut_distance<=1,'Added wet days':d.wet_delta>0,'25 mm day':d.days_25>0,'WD with low':d.overlap_days>0,'Nearby low':d.low_days>0,'Nearby WD':d.wd_days>0,'Nearby TC':d.tropical_days>0,'NMME and CFS signs disagree':d.nmme_mm_delta*d.cfs_mm_delta<0,'Earlier gap <5pp':d.old_gap<.05,'New gap <5pp':d.new_gap<.05,'New gap ≥10pp':d.new_gap>=.10,'CHIRPS differs locally':d.ch_class!=d.patch_class}.items():
 if q.any():rows.append(dict(group='Contrast',key=k,**stats(d[q])))
summary=pd.DataFrame(rows);summary.to_csv(D/'groups.csv',index=False,float_format='%.6f')
print(summary[summary.group.isin(['All','region','month','year','sat_match','observed','Contrast'])].iloc[:,:9].to_string(index=False))
# Cluster the uncertainty analysis by whole years. Enumerate all ordered 4-year resamples.
import itertools
delta=d.groupby('year').apply(lambda x:x.new_hit.sum()-x.old_hit.sum()).to_numpy()
draw=np.array([sum(k)/288 for k in itertools.product(delta,repeat=4)])
print('Resampling range',100*np.quantile(draw,[.025,.975]),'no gain',np.mean(draw<=0))
print('Agreement',d.ch_class.eq(d.observed).sum(),d.gpcp_class.eq(d.observed).sum(),'CMORPH r',d.actual.corr(d.cmorph_mm))
print('Above misses versus detected')
q=d[d.observed==2]
for k,y in q.groupby('old_hit'):
 print(k,len(y),'NMME negative',sum(y.nmme_mm_delta<0),'NMME positive',sum(y.nmme_mm_delta>0),'peak',sum(y.peak_changes_class),'extra days',sum(y.wet_delta>0),'both',sum(y.sat_agree==2),'low+wd',sum(y.overlap_days>0))
print('Secondary agreement 2.6 → 2.7',[(k,(d.old_pick==d[k]).sum(),(d.new_pick==d[k]).sum()) for k in ['ch_class','gpcp_class']])
print('IMERG point+ring',d.im_here.sum(),d.im_around_only.sum(),'EU frames',d.h63_05.count(),d.h63_11.count(),d.h63_17.count(),d.h63_23.count())
print('Daily',len(f),len(eu),d.peak_day.count())
# Only descriptive outputs are displayed by Review. No case record is passed to inference.
cols='site target place region old_pick new_pick observed actual ch_class chirps3_mm gpcp_class cmorph_mm im_here im_around_only peak_day peak_mm old_gap new_gap result assessment'.split()
obj=json.loads(d[cols].to_json(orient='records',double_precision=4))
(A/'monsoon.json').write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False))
