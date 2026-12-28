"""TMD 2.9.5 calendar forecasts. Verification is intentionally external."""
from pathlib import Path
import calendar,math,json,functools
import numpy as np
D=Path(__file__).resolve().parent/'data'
load=lambda s:json.loads((D/(s+'.json')).read_text())
R=load('regions');C=load('predictors');G=load('GPCC')
LABEL=['Below normal','Near normal','Above normal']
WINDOWS={0:list(range(1,13)),**{m:[m]for m in range(1,13)},13:[1,2],14:[3,4,5],15:[6,7,8,9],16:[10,11]}
NAMES=['Calendar year']+list(calendar.month_name)[1:]+['January–February','Pre-monsoon','Monsoon','Post-monsoon']
def group(m):
 if m in [1,2,12,13]:return 'Western disturbances'
 if m in [3,4,5,14]:return 'Pre-monsoon'
 if m in [6,7,8,9,15]:return 'Monsoon'
 if m==0:return NAMES[0]
 return 'Post-monsoon'
def total(obs,y,period,i):return sum(obs[f'{y}-{m:02}'][i]for m in WINDOWS[period])
def cat(x,l,h):return 0 if x<l else 2 if x>h else 1
def ref(obs,period,i):
 a=np.array([total(obs,y,period,i) for y in range(1981,2011)])
 l,h=np.quantile(a,[1/3,2/3]);bins=np.array([cat(x,l,h) for x in a])
 am=[float(a[bins==k].mean()) if (bins==k).any()else 0.0 for k in range(3)]
 return dict(lo=float(l),hi=float(h),normal=float(a.mean()),sd=float(a.std()),base=np.bincount(bins,minlength=3)/30,amount=am)
@functools.lru_cache(None)
def climate(p,i):return ref(G,p,i)
NINO={}
for line in (D/'nino').read_text().splitlines():
 v=line.split()
 if len(v)==13 and v[0].isdigit():
  s=list(map(float,v[8:11]))
  if max(map(abs,s))<9:NINO[int(v[0])]=[float(np.mean(s)),s[-1]-s[0]]
@functools.lru_cache(None)
def nearest(y):
 a,b=NINO[y-1]
 def dist(j):
  c,d=NINO[j-1];return (a-c)**2+0.5*(b-d)**2
 years=sorted(range(1981,y-1),key=lambda j:(dist(j),j))[:10]
 assert max(years)<=y-2 and len(years)==10
 return years
def scores(prior,local,parent,share,lead):
 x=.8*local+.2*parent
 scale=share/(1+.1*(lead-1))
 dry=scale*(.60*max(-x,0)-.32*max(x,0))
 mid=scale*(.10-.32*abs(x)-.10*abs(local-parent))
 wet=scale*(.55*max(x,0)-.38*max(-x,0))
 def head(p,b):
  u=p*math.exp(b);return u/(1-p+u)
 a=np.array([head(p,b)for p,b in zip(prior,[dry,mid,wet])])
 return a/a.sum()
def forecast(y,p,i,monthly=False,analog=False):
 assert y>=2012 and (not monthly or 1<=p<=12)
 key=f'{y}{p-1:02}' if monthly and p>1 else str(y-1)+'12'
 f=C[key] if y>=2019 and not analog else None
 if monthly:assert f
 months=WINDOWS[p];z=climate(p,i);parent=R[i].get('parent',i)
 cm=climate(p,parent)
 known=[] if f is None else [m for m in months if str(m)in f['months']]
 if monthly:assert known==months
 if f is not None:assert f['date']<f'{y}-{months[0]:02}-01'
 if monthly:
  prior=z['base'];years=[];counts=[]
 else:
  years=nearest(y)
  counts=np.bincount([cat(total(G,j,p,i),z['lo'],z['hi'])for j in years],minlength=3)
  prior=(counts+10*z['base'])/20;counts=counts.tolist()
 share=len(known)/len(months)
 raw=sum(f['months'][str(m)]['r'][i]for m in known)
 broad=sum(f['months'][str(m)]['r'][parent]for m in known)
 clip=lambda v:max(-2.5,min(2.5,v))
 lead=1 if monthly or not known else sum(known)/len(known)
 w=scores(prior,clip(raw/max(z['sd'],5)),clip(broad/max(cm['sd'],5)),share,lead)
 assert np.isfinite(w).all()and abs(w.sum()-1)<1e-9
 order=sorted(range(3),key=lambda j:(-w[j],abs(j-1),j));k=order[0]
 source='NMME'if monthly else 'Statistical' if not known else 'Hybrid' if share<1 else 'NMME + history'
 return dict(k=k,p=w.tolist(),gap=float(w[k]-w[order[1]]),mm=float(np.dot(w,z['amount'])),normal=z['normal'],lo=z['lo'],hi=z['hi'],sd=z['sd'],base=z['base'].tolist(),amount=z['amount'],raw=raw if known else None,broad=broad if known else None,known=known,counts=counts,years=years,source=source,issue=f['date']if f else str(y-1)+'-12')
