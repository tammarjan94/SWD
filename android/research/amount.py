"""Secondary point forecasts and central interval checks. Retain the probability-weighted mean as the primary amount."""
import numpy as np,pandas as pd,json
from pathlib import Path
P=Path(__file__).resolve().parent
sites=json.loads((P.parent/'app/assets/sites.json').read_text())
n=pd.read_csv(P/'hindcasts.csv.gz').query("months==1 and variable=='p'").copy()
n['mo']=n.target.str[5:].astype(int)
n['report']=np.select([n.target<'2020-01',n.target>='2021-01'],['fit','review'],default='2020')
n['regime']=np.select([n.mo.between(6,9),n.mo.between(4,5),n.mo.between(10,11)],['Monsoon','Pre','Post'],default='WD')
data={}
for site in sites:
 for m in range(12):
  a=np.sort(np.array(site['history']['p'][m:360:12]))
  def cut(p):
   u=29*p
   return a[int(u)]*(1-u%1)+a[int(u)+1]*(u%1)
  c=(a>cut(2/3)).astype(int)+1-(a<cut(1/3))
  data[site['site'],m+1]=(a,c)
for (i,m),v in n.groupby(['site','mo']):
 a,c=data[i,m]
 prob=v[['below','near','above']].to_numpy()
 weights=prob[:,c]/np.bincount(c)[c]
 assert np.max(abs((weights@a)-v.estimate))<.01
 weights/=weights.sum(1,keepdims=True)
 cdf=np.cumsum(weights,axis=1)
 for x in (10,20,50,80,90):
  n.loc[v.index,'p'+str(x)]=a[(cdf>=x/100-1e-10).argmax(1)]
 n.loc[v.index,'normMedian']=np.median(a)
n['inside']=n.actual.between(n.p20,n.p80)
n['width']=n.p80-n.p20
for v in ['estimate','p50','normal','normMedian']:
 n[v+'err']=abs(n[v]-n.actual)
 n[v+'bias']=n[v]-n.actual
r=[]
for key in ['All','Monsoon','WD','Pre','Post','Shadi Palli']:
 subset=n if key=='All' else n[n.site==0] if key=='Shadi Palli' else n[n.regime==key]
 for q,z in subset.groupby('report'):
  r.append([key,q,len(z),z.inside.mean(),z.width.mean(),*[z[v+'err'].mean() for v in ['estimate','p50','normal','normMedian']],z.estimatebias.mean(),z.p50bias.mean()])
df=pd.DataFrame(r,columns=['period','block','rows','coverage20_80','mean_width','mae_mean','mae_median','mae_fixed_mean','mae_fixed_median','bias_mean','bias_median'])
print(df.query("block=='review'").round(3).to_string(index=False))
df.to_csv(P/'amount-summary.csv',index=False,float_format='%.6f')
n.query("report=='review'")[['site','target','lead','actual','estimate','p10','p20','p50','p80','p90','inside']].to_csv(P/'intervals.csv.gz',index=False)
