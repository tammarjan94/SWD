"""Reproduce 2.6 from the independent unrounded Python probabilities in 2.5.
Use the JavaScript linear interpolation expression, including its behaviour for ties."""
import pandas as pd,numpy as np,json
from pathlib import Path
D=Path(__file__).parent
assets=D.parent/'app/assets'
S=json.loads((assets/'sites.json').read_text())
history=np.array([a['history']['p'][:528] for a in S])
clim=np.sort(history[:,:360].reshape(len(S),30,12),axis=1)
def cuts(f):
 j=29*f
 return clim[:,int(j)]*(1-j%1)+clim[:,int(j)+1]*(j%1)
lower,upper=cuts(1/3),cuts(2/3)
cat=np.where(history<np.tile(lower,44),0,np.where(history>np.tile(upper,44),2,1))
labels=np.eye(3)[cat]
prior=labels[:,:360].reshape(len(S),30,12,3).mean(axis=1)
resid=labels-np.tile(prior,(1,44,1))
coord=np.array([[r['lat'],.86*r['lon']]for r in S])
w=np.exp(-111*np.linalg.norm(coord[:,None,:]-coord[None,:,:],axis=-1)/240);w/=w.sum(axis=1,keepdims=True)
def read(name):return pd.read_csv(D/(name+'hindcasts.csv.gz')).query("period=='test' and variable=='p' and months==1").reset_index(drop=True)
before=read('');after=read('v26-')
q=pd.read_csv(D/'python-reference.csv.gz').to_numpy()
assert len(after)==len(q)==9504
cols=['init','site','target','lead','months','actual','class'];assert before[cols].equals(after[cols])
def idx(t):return (int(t[:4])-1981)*12+int(t[-2:])-1
sites={s['site']:i for i,s in enumerate(S)}
for (issue,key),indices in before.groupby(['init','target']).groups.items():
 m=idx(key)%12
 if 5<=m<=8:continue
 stop=idx(issue)-1
 t=np.arange(stop-60,stop)
 t=t[np.minimum((t-m)%12,(m-t)%12)<=2]
 drift=w@resid[:,t].sum(1)/(len(t)+18)
 allow=json.loads((D/'gate26.json').read_text())
 indices=[k for k in indices if allow[int(before.site[k])//5]]
 if not indices:continue
 z=before.site.loc[indices].map(sites).values
 raw=q[indices]*np.exp(drift[z])
 q[indices]=raw/raw.sum(axis=1,keepdims=True)
err=np.abs(q-after[['below','near','above']].values).max()
print('Maximum absolute error against unrounded independent probabilities',err)
assert err<.0000051
region=after.site.map(lambda n:['Sindh','Punjab','Khyber Pakhtunkhwa','Balochistan'][n//5])
months=pd.to_datetime(after.target).dt.month
mon=months.between(6,9)
assert before[mon].equals(after[mon])
assert np.array_equal(q.argmax(axis=1),after.pick)
g=after[cols].copy();g['region']=region;g['before']=before.pick;g['after']=after.pick
g['corrected']=((g.before!=g['class'])&(g.after==g['class'])).astype(int)
g['regressed']=((g.before==g['class'])&(g.after!=g['class'])).astype(int)
g['old_mm']=before.estimate;g['new_mm']=after.estimate
g.to_csv(D/'paired26.csv.gz',index=False)
print('Verified all',len(q),'rain classifications and probabilities. Corrected',sum(g.corrected),'lost',sum(g.regressed),'changed pick',(g.before!=g.after).sum())
print('Month, lead and site pairs',g.groupby(['target','site']).size().size)
for name,mask in [('All',months>0),('Monsoon',mon),('Lahore',after.site==6),*[(s,region==s) for s in region.unique()]]:
 a=before[mask];b=after[mask]
 print(name,len(a),*[((x.pick==x['class']).sum(),((x.pick==2)&(x['class']!=2)).sum(),((x.pick!=2)&(x['class']==2)).sum()) for x in [a,b]])
