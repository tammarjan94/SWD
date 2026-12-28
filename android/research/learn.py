"""Out-of-time seasonal challengers. Only forecast-time fields, never realised weather or tracks.
Run with OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 research/learn.py.
"""
from pathlib import Path
import json, sys
import numpy as np, pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from catboost import CatBoostClassifier
from xgboost import XGBClassifier
P=Path(__file__).resolve().parent
A=P.parent/'app/assets'
points=json.loads((A/'sites.json').read_text())
indices=json.loads((A/'climate.json').read_text())['indices']
s=np.array([z['site'] for z in points])
r=np.array([z['history']['p'] for z in points]).reshape(-1,44,12)
norm=r[:,:30].mean(1)
def quant(a):
 # Same floating-point operation order as Outlook.quant, including boundary ties.
 b=np.sort(a,axis=1)
 def single(p):
  j=(b.shape[1]-1)*p
  return b[:,int(np.floor(j))]*(1-(j%1))+b[:,int(np.ceil(j))]*(j%1)
 return np.array([single(1/3),single(2/3)])
cut=quant(r[:,:30])
y=(r>cut[1][:,None,:]).astype(int)+1-(r<cut[0][:,None,:]).astype(int)
eye=np.eye(3)
prior=eye[y[:,:30]].mean(1)
SEASONS=['WD','WD','WD','Pre','Pre','Monsoon','Monsoon','Monsoon','Monsoon','Post','Post','WD']
def panel():
 # The rolling forecast issue is after input publication. Actual publication lags are an assumption.
 i,l,t=np.indices((18,11,504)).reshape(3,-1)
 t=t+24;l=l+1; issue=t-l; m=t%12; z=prior[i,m].T
 at=lambda k,d:np.array(indices[k],float)[issue-d]
 n=at('nino',1); d=at('dmi',8); a=at('ao',1); na=at('nao',8)
 N=np.array([at('nino',j) for j in [1,2,3]]).mean(axis=0)
 reg=np.array(SEASONS)[m]
 df=pd.DataFrame(dict(i=i,site=s[i],issue=issue,step=l,target=t,month=m,yr=t//12+1981,
                     region=s[i]//5,season=reg,y=y[i,t//12,m]))
 x=pd.DataFrame(dict(lat=np.array([v['lat'] for v in points])[i],lon=np.array([v['lon'] for v in points])[i],
                     month=m,season=np.array([0,0,0,1,1,2,2,2,2,3,3,0])[m],lead=l,normal=np.log1p(norm[i,m]),
                     dry=z[0],near=z[1],above=z[2],nino=n,change=n-at('nino',4),n3=N,
                     annual=n-at('nino',13),ao=a,nao8=na,dmi=d,deltaDmi=d-at('dmi',11),
                     action=n*np.where(reg=='WD',a,d)))
 assert np.isfinite(x.values).all()
 return df,x
def models():
 return {
  'logit':make_pipeline(StandardScaler(),LogisticRegression(C=.001,max_iter=500)),
  'rf':RandomForestClassifier(max_depth=7,n_estimators=64,min_samples_leaf=240,n_jobs=3,random_state=85),
  'xgb':XGBClassifier(max_depth=3,n_estimators=56,learning_rate=.055,subsample=.8,colsample_bytree=.8,reg_lambda=25,min_child_weight=90,random_state=85,n_jobs=3,tree_method='hist'),
  'cat':CatBoostClassifier(iterations=65,depth=5,learning_rate=.08,l2_leaf_reg=30,random_seed=85,thread_count=3,allow_writing_files=False,verbose=False)
 }
def stats(z,pr):
 tr=z.y.to_numpy()
 pk=pr.argmax(1)
 return [len(z),np.mean(pk==tr),((eye[tr]-pr)**2).sum(1).mean(),np.sum((pk==2)&(tr==2))/max(1,sum(tr==2)),np.sum((pk==2)&(tr!=2)),int(sum(pk==2))]
def train():
 df,x=panel()
 print('Rows',len(x),' Predictors',x.columns.tolist(),flush=True)
 # Three calendar blocks before 2020. A block beginning in Jan of year Y has its
 # first 11-month-ahead issue in Feb Y-1, so fit ends no later than Dec Y-2.
 allrows=[]
 for year,until in [(2011,2013),(2014,2016),(2017,2019),(2020,2020),(2021,2024)]:
  train=df.yr<=year-2
  test=df.yr.between(year,until)&(df.issue>=361)
  assert df[train].target.max()<=df[test].issue.min()-2
  zz=df.loc[test].copy();zz['trained_through']=year-2
  for name,model in models().items():
   model.fit(x[train],df.y[train])
   z=model.predict_proba(x[test])
   for k in range(3):zz[name+str(k)]=z[:,k]
  allrows.append(zz)
  print(year,len(zz),flush=True)
 v=pd.concat(allrows).sort_values(['target','step','site']).reset_index(drop=True)
 v.to_csv(P/'challengers.csv.gz',index=False,float_format='%.9g')
 print('scored only to 2019')
 g=v[v.yr<=2019]
 tab=[]
 for name in [*models(),'ensemble']:
  for shift in [0.25,0.5,1]:
   for season in ['All','Monsoon','Pre','Post','WD']:
    h=g if season=='All' else g[g.season==season]
    k=prior[h.i,h.month]
    prob=np.mean([h[[o+str(i) for i in range(3)]].values for o in (models().keys() if name=='ensemble' else [name])],axis=0)
    pr=(1-shift)*k+shift*prob
    pr[k==0]=0; pr/=pr.sum(1,keepdims=True)
    tab.append([name,shift,season,*stats(h,pr)])
 val=pd.DataFrame(tab,columns=['model','weight','season','n','hit','brier','recall','false','calls'])
 val.to_csv(P/'selection-ml.csv',index=False)
 print(val.sort_values('brier').groupby('season').head(3).round(5).to_string(index=False))
if __name__=='__main__':train()
