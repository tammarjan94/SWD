"""Monsoon guidance test. Fit nothing on the 2021–24 review.
Original grid missing = no change. Rank candidates using the development accuracy
and require both accuracy and Brier improvements in 2011–19 and in 2020."""
import numpy as np, pandas as pd, json
from pathlib import Path
D=Path(__file__).resolve().parent
assets=D.parent/'app/assets'
sites=json.loads((assets/'sites.json').read_text())
coord=np.array([[r['lat'],.86*r['lon']] for r in sites])
dist=np.linalg.norm(coord[:,None,:]-coord[None,:,:],axis=-1)*111
df=pd.read_csv(D/'hindcasts.csv.gz')
df=df[(df.months==1)&(df.variable=='p')&df.target.str[-2:].isin(['06','07','08','09'])].copy()
m=pd.concat([pd.read_csv(D/(p+'nmme.csv.gz')) for p in ('','early-')],ignore_index=True)
m=m[m.model=='NMME'].drop_duplicates(['site','target','lead'])
df=df.merge(m[['site','target','lead','anomaly']],on=['site','target','lead'],how='left',validate='1:1')
df=df.sort_values(['target','lead','site'])
assert list(df.site.unique())==[s['site'] for s in sites]
assert (df.groupby(['target','lead']).size()==18).all()
def compute(d,choices):
 rows=[]
 p=d[['below','near','above']].values
 truth=d['class'].values;obs=np.eye(3)[truth]
 value=d.anomaly.to_numpy()
 yearly=d.target.str[:4].astype(int).values
 tilt=np.clip(value/(20+d.normal.to_numpy()),-1,1)
 allowed=np.isfinite(tilt)&(d.lead.to_numpy()<=5)
 for km,w,gain in choices:
  if not km:
   q=p
   pred=d.pick.to_numpy()
  else:
   W=np.exp(-dist/km)
   fields=tilt.reshape(-1,18)
   region=(np.nan_to_num(fields)@W)/(np.isfinite(fields).astype(float)@W+1e-9)
   new=gain*((1-w)*tilt+w*region.ravel())
   delta=np.where(allowed,new-.5*tilt,0)
   q=p*np.exp(delta[:,None]*np.array([-1,0,1]));q/=q.sum(1)[:,None]
   pred=np.where(allowed,np.argmax(q,axis=1),d.pick.to_numpy())
  for epoch,mask in [('dev',yearly<2020),('check',yearly==2020),('review',yearly>2020)]:
   if mask.sum()==0:continue
   count=lambda a:int((a&mask).sum())
   rows.append([km,w,gain,epoch,sum(mask),count(allowed),count(truth==pred),np.mean(((q-obs)**2).sum(1)[mask]),count((pred==2)&(truth!=2)),count((pred!=2)&(truth==2))])
 return pd.DataFrame(rows,columns='scale weight gain epoch n supported hits brier alarms misses'.split())
grid=[(0,0,.5)]+[(km,w,gain)for km in [140,280,500] for w in [.25,.5,.75,1] for gain in [.35,.5,.65,.8]]
test=df.target>'2020-12';fit=compute(df[~test],grid)
fit.to_csv(D/'monsoon26-dev.csv',index=False)
z=fit.pivot(index=['scale','weight','gain'],columns='epoch',values=['hits','brier','alarms','misses'])
a=z-z.iloc[0]
win=a[(a.hits.min(axis=1)>0)&(a.brier.max(axis=1)<0)]
print('Consistent improvements',len(win))
if len(win):
 winner=win.hits.sum(axis=1).idxmax()
 hold=compute(df[test],[grid[0],winner])
 print(winner,win.loc[winner].to_numpy().round(6),hold.to_string(index=False))
 hold.to_csv(D/'monsoon26-review.csv',index=False)
