"""Binary event verification. Indicator-only readout of conditional 1981–2010 calendar sequences."""
from pathlib import Path
import numpy as np, pandas as pd,json
P=Path(__file__).resolve().parent
A=P.parent/'app/assets'
sites=json.load(open(A/'sites.json'))
events=['wet','spell','strong','intense','wd','low','dual','tc','deficit']
out=[]
for site in sites:
 h=site['history']
 for m in range(12):
  x={k:np.array(a)[m::12] for k,a in h.items()}
  p=x['p'][:30]
  def q(t):
   i=t*29
   return np.sort(p)[int(i)]*(1-i%1)+np.sort(p)[int(i)+1]*(i%1)
  labels=(p>q(2/3)).astype(int)+1-(p<q(1/3))
  cols=[x['wet']>=1,x['spell']>=2,x['peak']>=25,x['peak']>=50,x['wd']>0,x['low']>0,x['dual']>0,x['tc']>0,x['deficit']>0]
  z=np.array(cols).astype(float).T
  prior=z[:30].mean(0)
  coef=np.array([z[:30][labels==i].mean(0) if sum(labels==i) else np.zeros(len(cols)) for i in range(3)])
  for i in range(30,44):
   out.append([site['site'],f'{1981+i}-{m+1:02}',*z[i],*prior,*coef.ravel()])
cols=events+[k+'_prior' for k in events]+[k+str(j) for j in range(3) for k in events]
t=pd.DataFrame(out,columns=['site','target',*cols])
base=pd.read_csv(P/'hindcasts.csv.gz').query("variable=='p' and months==1").merge(t,on=['site','target'],validate='m:1')
base['stage']=np.where(base.target.str[5:].astype(int).between(6,9),'Monsoon','Other')
s=[]
for key in events:
 g=base.copy()
 g['forecast']=sum(g[k]*g[key+str(i)] for i,k in enumerate(['below','near','above']))
 g['prior']=g[key+'_prior']
 g['truth']=g[key]
 for stage in ['All','Monsoon','Other']:
  for era,f in [('fit',g.target<'2020-01'),('review',g.target>='2021-01')]:
   u=g[f&((stage=='All')|(g.stage==stage))]
   b=(u.prior-u.truth).pow(2).mean()
   v=(u.forecast-u.truth).pow(2).mean()
   s.append([key,era,stage,len(u),u.truth.sum(),u.prior.mean(),u.forecast.mean(),b,v,1-v/b if b else np.nan])
a=pd.DataFrame(s,columns=['event','block','season','n','positives','prior','forecast','baseline_bs','model_bs','bss'])
print(a.query("block=='review' and season=='Monsoon'").round(4).to_string(index=False))
a.to_csv(P/'activity-check.csv',index=False,float_format='%.7g')
