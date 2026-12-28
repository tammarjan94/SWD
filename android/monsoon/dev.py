"""Development only. Choose a single formula on a chronological monsoon subset.
Unit is a site, target calendar month, previous calendar month issue.
Compare with rounded 2.6 ledger as a screen. The production replay uses full precision."""
import pandas as pd,numpy as np
from pathlib import Path
D=Path(__file__).resolve().parent
R=D.parent/'research'
def sample():
 x=pd.read_csv(R/'v26-hindcasts.csv.gz').query("period=='validation' and months==1 and variable=='p' and lead==1")
 x=x[pd.to_datetime(x.target).dt.month.between(6,9)].reset_index(drop=True)
 assert x.target.max()=='2020-09'
 c=pd.read_csv(D/'cpc1.csv.gz')
 for k,prefix in [('NMME','n'),('CFSv2','c')]:
  c1=c[c.model==k].set_index(['target','site']).drop(columns='model').add_prefix(prefix+'_')
  x=x.join(c1,on=['target','site'],validate='1:1')
 x['year']=x.target.str[:4].astype(int)
 x['month']=x.target.str[-2:].astype(int)
 return x
def summary(x,base,predictions,groups):
 y=x['class'].to_numpy();truth=np.eye(3)[y];old=x.pick.to_numpy()
 rows=[]
 for name,q in predictions.items():
  pick=np.argmax(q,axis=1)
  same=np.max(abs(q-base),axis=1)<.00001
  pick[same]=old[same]
  for g,ix in groups.items():
   obs=truth[ix];p=pick[ix];r=y[ix]
   rows.append((name,g,sum(ix),int(sum(p==r)),round(((q[ix]-obs)**2).sum(1).mean(),7),int(sum((r==2)&(p!=2))),int(sum((r!=2)&(p==2))),int(sum(abs(r-p)==2))))
 return pd.DataFrame(rows,columns='model split n hit brier miss fa reversal'.split())
def groups(x):
 return {'dev':x.year<=2019,'check':x.year==2020,'early':x.year<=2015,'late':(x.year>2015)&(x.year<=2019),**{str(y):x.year==y for y in range(2011,2020)}}
def run():
 x=sample()
 base=x[['below','near','above']].to_numpy()
 def col(name):return x[name].to_numpy()
 normal=col('normal')
 a=col('n_local');c=col('c_local')
 modes={'local':a,'neighbourhood':col('n_window'),'two-model':a*.75+c*.25,'cfs':c,
 'corridor':.75*a+.25*col('n_corridor'),'arabian':.75*a+.25*col('n_arabian'),'bay':.75*a+.25*col('n_bay'),'domain':.75*a+.25*col('n_pak')}
 old=np.clip(a/(20+normal),-1,1)*.5
 predictions={'TMD26':base}
 for k,u in modes.items():
  for f,unit in [('raw',np.full(len(x),65)),('climate',20+normal),('root',np.sqrt(50*(20+normal)))]:
   for scale in [.5,1,1.5,2]:
    tilt=np.clip(u/unit,-1,1)*scale
    for size in [.16,.32]:
     d=np.where(np.isfinite(tilt)&np.isfinite(old),np.clip(tilt-old,-size,size),0)
     z=base*np.exp(d[:,None]*[-1.,0.,1.]);z/=z.sum(axis=1,keepdims=True)
     predictions[f'{k}_{f}_{scale}_{size}']=z
 tab=summary(x,base,predictions,groups(x));tab.to_csv(D/'guidance.csv',index=False)
 t=tab.pivot(index='model',columns='split',values=['hit','brier','fa','miss','reversal'])
 print(t.loc['TMD26',('hit','dev')],t.loc['TMD26',('hit','check')])
 delta=t-t.loc['TMD26']
 keep=(delta.hit[['dev','check']].min(axis=1)>0)&(delta.brier[['dev','check']].max(axis=1)<0)
 print('both',keep.sum())
 def rank(d):
  r=d[[('hit','dev'),('hit','check'),('brier','dev'),('brier','check'),('fa','dev'),('miss','dev')]].copy()
  r.columns='gain2020prior gain2020 brierDev brier2020 falseDev missDev'.split()
  r['wins']=(d.hit[[str(y) for y in range(2011,2020)]]>0).sum(axis=1)
  print(r.sort_values(['gain2020prior','brierDev'],ascending=[False,True]).head(6).to_string())
 rank(delta[keep]);rank(delta)
if __name__=='__main__':run()
