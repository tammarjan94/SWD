"""Chronological prior-shift challengers. Selection is locked before the retrospective test."""
from pathlib import Path
import numpy as np,pandas as pd, json,sys
D=Path(__file__).resolve().parent
S=json.loads((D.parent/'app/assets/sites.json').read_text())
p=np.array([r['history']['p'][:528] for r in S])
coord=np.array([[r['lat'],.86*r['lon']] for r in S])
d=np.linalg.norm(coord[:,None,:]-coord[None,:,:],axis=-1)*111
ref=p[:,:360].reshape(len(p),30,12)
lo,hi=np.quantile(ref,[1/3,2/3],axis=1)
labels=np.where(p<np.tile(lo,44),0,np.where(p>np.tile(hi,44),2,1))
cats=np.eye(3)[labels]
k=cats[:,:360].reshape(len(p),30,12,3).mean(1)
hist=cats-np.tile(k,(1,44,1))
df=pd.read_csv(D/'hindcasts.csv.gz')
df=df[(df.months==1)&(df.variable=='p')].copy()
def idx(a):return (a.dt.year.values-1981)*12+a.dt.month.values-1
def sample(holdout):
 z=df[(df.period=='test')==holdout];t=idx(pd.to_datetime(z.target));m=t%12
 i=idx(pd.to_datetime(z.init));s=z.site.map({v['site']:j for j,v in enumerate(S)}).to_numpy();stop=i-1
 assert (stop>=360).all() and (i<t).all() and (i+z.lead==t).all()
 y=z['class'].values; p=z[['below','near','above']].values;old=z.pick.values
 obs=np.eye(3)[y]
 b=k[s,m]
 return t,m,i,s,stop,y,p,old,obs,b
def delta(mode,km,years):
 # Table for each exclusive endpoint. No target, issue-month or last-month values.
 first=max(0,360-years*12)
 h=np.arange(first,528)
 W=np.eye(len(d)) if km==0 else np.exp(-d/km);W/=W.sum(1,keepdims=True)
 a=np.einsum('ij,jtk->itk',W,hist[:,first:])
 out=np.zeros((len(d),529,12,3))
 for j in range(12):
  distance=np.minimum((h-j)%12,(j-h)%12)
  mask={'month':distance==0,'adjacent':distance<=1,'quarter':distance<=2,'half':distance<=3,'full':distance<=6}[mode]
  x=np.cumsum(a*mask[None,:,None],axis=1)
  n=np.cumsum(mask)
  r=np.arange(360,528)-first
  l=r-years*12
  out[:,361:,j]=(x[:,r]-np.where(l[None,:,None]>=0,x[:,np.maximum(l,0)],0))/(n[r]-np.where(l>=0,n[np.maximum(l,0)],0)+18)[None,:,None]
 return out
def score(b,old,y,obs,q,mask):
 pred=q.argmax(1) if q is not orig else old
 ok=pred==y;pos=pred==2;actual=y==2
 r=lambda v:int(np.sum(v&mask))
 return [r(mask),r(ok),r(ok)/r(mask),np.mean(((q-obs)**2).sum(1)[mask]),r(actual&~pos),r(pos&~actual),r(ok&(old!=y)),r(~ok&(old==y))]
def blend(p,drift,w):
 q=p*np.exp(w*drift)
 return q/q.sum(1,keepdims=True)
holdout='--test' in sys.argv
t,m,i,s,stop,y,orig,old,obs,b=sample(holdout)
mon=(m>=5)&(m<=8)
rows=[]
splits={'dev':t<468,'check':t>=468,'combined':t>=0} if not holdout else {'review':t>=0,**{str(1981+j):t//12==j for j in range(40,44)}}
def record(key,q):
 for stage,mask in splits.items():
  for tag,sel in [('All',t>=0),('Monsoon',mon),('Outside',~mon)]:
   rows.append([key,stage,tag,*score(b,old,y,obs,q,sel&mask)])
record('TMD25',orig)
if not holdout:
 for mode in ('month','adjacent','quarter','half','full'):
  for km in (0,240,680):
   for years in (5,10,20):
    change=delta(mode,km,years)[s,stop,m]
    for w in (.5,1.,2.,3.):
     record(f'{mode}_{km}_{years}_{w}',blend(orig,change,w))
else:
 method=json.loads((D/('alternate26.json' if '--rank' in sys.argv else 'selection26.json')).read_text())
 q=orig.copy()
 for tag,sel in [('Monsoon',mon),('Outside',~mon)]:
  key=method[tag]
  if key=='TMD25':continue
  mode,km,years,w=key.split('_')
  q[sel]=blend(orig,delta(mode,int(km),int(years))[s,stop,m],float(w))[sel]
 record('Challenger',q)
table=pd.DataFrame(rows,columns='rule stage season n hits accuracy brier misses false_alarms fixed lost'.split())
table.to_csv(D/(('rank26.csv' if '--rank' in sys.argv else 'review26.csv') if holdout else 'development26.csv'),index=False)
if holdout:print(table[table.stage=='review'].round(5).to_string(index=False))
else:
 for g in ['All','Monsoon','Outside']:
  m=table[table.season==g].pivot(index='rule',columns='stage',values=['accuracy','brier','false_alarms'])
  base=m.loc['TMD25'];delta=m-base
  print(g,base.to_numpy().round(4))
  ok=(delta.accuracy.min(axis=1)>0)&(delta.brier.max(axis=1)<0)
  print('consistent',ok.sum())
  print(delta[ok].sort_values(('accuracy','combined'),ascending=False).head(5).round(5).to_string())
