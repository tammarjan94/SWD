"""Forecast-origin ensemble fit. No inputs from 2020+ in the stack weights."""
from pathlib import Path
import pandas as pd,numpy as np,json
from scipy.optimize import minimize
P=Path(__file__).resolve().parent
v=pd.read_csv(P/'challengers.csv.gz')
t=np.eye(3)[v.y];d=np.load(P.parent/'out/trials.npz')
k=d['prior'];mask=v.yr<=2019
# Use short/medium/long lead segments, shrunk toward the all-lead season fit.
names=['prior','shift','local','recent10','recent30','machine','enso','air','ocean','persistence']
d=dict(d);d['machine']=.5*(d['cat']+d['logit'])
allx=np.stack([d[a] for a in names],axis=2)
def weights(g,ref,cost):
 x=allx[g].reshape(-1,len(names));y=t[g].ravel()
 M=x.T@x/g.sum();b=x.T@y/g.sum()
 def fun(w):return w@M@w-2*w@b+cost*((w-ref)**2).sum()
 res=minimize(fun,ref,method='SLSQP',bounds=[(.10,1), (0,.5),(0,.5),(0,.35),(0,.35),(0,.35),*[(0,.12)]*4],constraints=[{'type':'eq','fun':lambda w: w.sum()-1}],options=dict(ftol=1e-12,maxiter=500))
 assert res.success
 return res.x
def fit(mask=mask):
 coeff={}
 anchor=np.array([.25,.2,.10,.07,.10,.18,.025,.025,.025,.025])
 full=weights(mask,anchor,.01)
 for season in ['Monsoon','Pre','Post','WD']:
  s=(v.season==season)&mask
  ref=weights(s,full,.02)
  coeff[season]=[weights(s&v.step.between(l,h),ref,.06).tolist() for l,h in [(1,2),(3,5),(6,11)]]
 return coeff
def predict(coeff):
 z=k.copy()
 for season,w in coeff.items():
  for (l,h),row in zip([(1,2),(3,5),(6,11)],w):
   i=(v.season==season)&v.step.between(l,h)
   z[i]=allx[i]@row
 return z
def score(z,subset):
 x=z[subset];yy=t[subset];true=yy.argmax(1);pk=x.argmax(1)
 return [len(yy),np.mean(true==pk),1-((x-yy)**2).sum()/((k[subset]-yy)**2).sum(),sum((true==2)&(pk==2)),sum((true!=2)&(pk==2)),sum((true==2)&(pk!=2))]
if __name__=='__main__':
 coeff=fit()
 print(names)
 for a,b in coeff.items():print(a,np.round(b,3))
 json.dump(dict(features=names,mix=coeff),open(P/'weights.json','w'),indent=1)
 pred=predict(coeff)
 tab=[]
 for j,x in [('2011-19',mask),('2020',v.yr==2020),('2021-24',v.yr>=2021)]:
  for s in ['All','Monsoon','WD','Pre','Post']:
   g=x&((v.season==s)|(s=='All'))
   tab.append([j,s,*score(pred,g)])
 print(pd.DataFrame(tab).round(4).to_string(index=False))
 pd.DataFrame(tab,columns=['years','period','n','hit','bss','wet_hits','false','miss']).to_csv(P/'stack-summary.csv',index=False)
 # diagnostic: external anomaly tilt, same dates, only where available
 cpc=pd.read_csv(P/'early-nmme.csv.gz')
 cpc['target']=(cpc.target.str[:4].astype(int)-1981)*12+cpc.target.str[-2:].astype(int)-1
 norm=pd.read_csv(P/'v24/hindcasts.csv.gz').query("months==1 and variable=='p'").normal.values
 m=v[['target','site','step']]
 cpc=cpc.pivot(index=['target','site','lead'],columns='model',values='anomaly').reset_index().rename(columns={'lead':'step'})
 pair=m.merge(cpc,how='left',validate='1:1')
 result=[]
 for method in ['CFSv2','NMME','Both']:
  val=.5*(pair.CFSv2+pair.NMME) if method=='Both' else pair[method]
  for odds in [0,.25,.5,1]:
   prob=pred*np.exp((odds*np.clip(val/(20+norm),-1,1)).to_numpy()[:,None]*np.array([-1,0,1]))
   prob=prob/prob.sum(1)[:,None]
   for s in ['All','Monsoon','WD','Pre','Post']:
    for lo,hi in [(1,11),(1,2),(3,5),(6,11)]:
     g=(mask&((v.season==s)|(s=='All'))&val.notna()&v.step.between(lo,hi))
     result.append([method,odds,s,lo,hi,*score(prob,g)])
 out=pd.DataFrame(result,columns=['model','log_shift','season','min_lead','max_lead','n','hit','bss','wet_hits','false','miss'])
 out.to_csv(P/'cpc-test.csv',index=False)
 print(out.query("season=='Monsoon' and min_lead==1 and max_lead==11").round(4))
