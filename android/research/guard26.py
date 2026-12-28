"""Protect provincial performance against pooling where the probability score degrades.
Gates read validation data only. Design was reviewed after examining recent regressions.
The 2021–24 assessment must not be treated as a blind validation.
"""
import pandas as pd,numpy as np,json
from pathlib import Path
D=Path(__file__).parent
def read(f):
 df=pd.read_csv(f).query("period=='validation' and variable=='p' and months==1")
 df=df[~pd.to_datetime(df.target).dt.month.between(6,9)].copy()
 df['hit']=df.pick==df['class']
 df['bs']=sum((df[label]-(df['class']==i))**2 for i,label in enumerate(['below','near','above']))
 return df
z=read(D/'hindcasts.csv.gz')
x=read(D.parent/'out/ungated.gz')
cols=['init','target','site','lead','class']
assert z[cols].equals(x[cols]) and max(x.target)<'2021-01'
scores=[];allow=[]
for region in range(4):
 ok=True
 for early in [True,False]:
  mask=(z.site//5==region)&((z.target<'2020-01')==early)
  a=z[mask];b=x[mask]
  supported=bool(b.hit.sum()>a.hit.sum() and b.bs.mean()<a.bs.mean())
  scores.append((region,'2011-19' if early else '2020',len(a),a.hit.sum(),b.hit.sum(),a.bs.mean(),b.bs.mean(),supported))
  ok=ok and supported
 allow.append(ok)
pd.DataFrame(scores,columns='region years n before_hits pooled_hits before_brier pooled_brier supported'.split()).to_csv(D/'province26.csv',index=False)
(D/'gate26.json').write_text(json.dumps(allow))
print('Allowed regions [Sindh, Punjab, KP, Balochistan]',allow)
