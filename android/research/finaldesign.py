"""Assess chosen blend and sensitivity to external guidance. Repeated forecasts share outcomes."""
from borrow import *
pool=earlier()['rolling']
select=v.season.isin(['Monsoon','WD'])
q=np.where(select.to_numpy()[:,None],pred*.75+pool*.25,pred)
h=pd.read_csv(P/'v24/hindcasts.csv.gz').query("variable=='p' and months==1").reset_index(drop=True)
inc=pd.read_csv(P/'early-nmme.csv.gz').query("model=='NMME'")
inc['target']=(inc.target.str[:4].astype(int)-1981)*12+inc.target.str[-2:].astype(int)-1
val=v[['step','target','site']].merge(inc.rename(columns={'lead':'step'}),how='left',validate='1:1').anomaly.fillna(h.nmme_mm_delta)
ix=val.notna()&(v.step<=5)&(v.season=='Monsoon')
combined=q.copy()
combined[ix]*=np.exp((.5*np.clip(val[ix]/(20+h.normal[ix]),-1,1)).to_numpy()[:,None]*np.array([-1,0,1]))
combined/=combined.sum(1)[:,None]
if __name__=='__main__':
 rows=[]
 for name,forecast in [('stack',pred),('pooled',q),('plus-nmme',combined)]:
  for g,filter in [('fit',mask),('review',v.yr>=2021)]:
   for s in ['All','Monsoon','WD','Pre','Post']:
    rows.append([name,g,s,*score(forecast,filter&((v.season==s)|(s=='All')))])
   rows.append([name,g,'Monsoon 1–5 paired',*score(forecast,filter&ix)])
 data=pd.DataFrame(rows,columns=['forecast','segment','season','n','hit','bss','wet_hits','false','miss'])
 data.to_csv(P/'external.csv',index=False)
 print(data[data.season.isin(['All','Monsoon','Monsoon 1–5 paired','WD'])].round(5).to_string(index=False))
 i=(v.yr>=2021)
 pd.DataFrame(combined[i],columns=['below','near','above']).to_csv(P/'python-reference.csv.gz',index=False)
 np.savez_compressed(P.parent/'out/reference.npz',live=combined[i],core=q[i])
