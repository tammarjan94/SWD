"""Pre-2021 selection. Require gains in two five-year windows, 2020 as secondary check.
Constrain high/low reversals, probability quality, wet false alarms and wet misses.
Two basin means approximate regional forecast coherence. No tracks or later observations enter."""
import numpy as np,pandas as pd,json
from dynamics import bank,D,S
from dev import summary
def run():
 x,models=bank()
 base=x[['below','near','above']].values
 groups={'first':x.year<=2015,'last':x.year>=2016,'check':x.year==2020,'total':x.year>0,**{str(y):x.year==y for y in range(2011,2021)}}
 a=x.n_local.values
 results={'TMD26':base};params={}
 for key in ['seas_shared','marine_shared','oceanEnso_shared','seas_month','marine_month']:
  z,meta=models[key]
  for weight in [0,.5,1]:
   r=weight*x.n_arabian.values+(1-weight)*x.n_bay.values
   for scale in [1,1.5,2]:
    for share in [.25,.5]:
     term=np.nan_to_num(np.clip(scale*((1-share)*a+share*r)/65-.5*np.clip(a/(20+x.normal.values),-1,1),-.16,.16))[:,None]*np.array([-1,0,1])
     for gain in [1,2,3]:
      u=base*np.exp(term+np.clip(z*gain,-.25,.25))
      name=f'{key}-{weight}-{scale}-{share}-{gain}'
      results[name]=u/u.sum(axis=1,keepdims=True)
      params[name]=dict(key=key,weight=weight,scale=scale,share=share,gain=gain)
 tab=summary(x,base,results,groups)
 tab.to_csv(D/'balance.csv',index=False)
 v=tab.pivot(index='model',columns='split',values=['hit','brier','miss','fa','reversal'])
 t=v-v.loc['TMD26']
 q=pd.DataFrame({col:t.hit[col] for col in ['first','last','check','total']})
 for k in ['brier','fa','miss','reversal']:q[k]=t[k].total
 q['years']=(t.hit[[str(y) for y in range(2011,2021)]]>0).sum(axis=1)
 q['maxBS']=t.brier[['first','last']].max(axis=1)
 q['minWin']=q[['first','last']].min(axis=1)
 q=q.query("minWin>0 and maxBS<0 and fa<=0 and miss<=0 and reversal<=0")
 print(q.sort_values(['minWin','brier'],ascending=[False,True]).head(6).to_string())
 q=q.sort_values(['minWin','brier'],ascending=[False,True]); q.to_csv(D/'screen.csv')
 if len(q):
  name=q.index[0];pars=params[name]
  meta=models[pars['key']][1]
  if pars['key'].endswith('shared'):meta['co']=meta['co'][:1]
  (D/'fit.json').write_text(json.dumps(dict(**pars,**meta,sites=[p['site']for p in S]),separators=(',',':'),allow_nan=False))
if __name__=='__main__':run()
