"""Physical alternatives for the next calendar month's monsoon category.
Use 1981–2010 to estimate regional responses, then compare on unseen later seasons.
Only the four slowly changing live indices and published MJO observations can drive live corrections.
Distant index delays accommodate feed publication. No target observation is in any predictor.
"""
import numpy as np,pandas as pd,json
from dev import D,R,sample,summary,groups
from pathlib import Path
A=D.parent/'app/assets'
S=json.loads((A/'sites.json').read_text())
meteo=pd.read_csv(D/'physical.csv',index_col=0)
meteo.index=pd.to_datetime(meteo.index).to_period('M')
rmm=pd.read_csv(R/'rmm.csv.gz',index_col=0,parse_dates=True)
modes=['enso','air','rmm','rmmEarly','both','coupled','ocean','pressure','jet','land','all','marine','oceanEnso','oceanPulse','seas','remote','aloft']
def feat(t):
 issue=t-1
 def index(k,n=1):return meteo.loc[issue-n,k] if issue-n in meteo.index else np.nan
 enso=[index('nino'),index('nino')-index('nino',4),index('nino',13)]
 air=[index('dmi',8),index('ao'),index('nao',8)]
 def motion(l):
  key=issue.start_time-pd.Timedelta(days=l)
  r=rmm.loc[key-pd.Timedelta(days=9):key]
  return r[['x','y','amp']].mean().values.tolist() if len(r)==10 else [np.nan]*3
 w=motion(1);before=motion(11)
 mjo=w+[w[i]-before[i] for i in (0,1)]
 def get(names):return [index(k)for k in names.split()]
 ocean=get('Arabian BaySST IO')+[index('Arabian')-index('BaySST'),index('dmi')]
 press=get('HeatLow Mascarene Trough Tibet')+[index('Mascarene')-index('HeatLow')]
 wind=get('Somali Westerly Easterly NorthFlow Moisture')
 soil=get('Soil Snow')
 marine=get('Arabian BaySST IO seaContrast gradient')
 seas=get('Arabian BaySST IO gradient')
 aloft=get('WNP500 Tibet200 shear SomaliVector')
 return dict(marine=marine,seas=seas,oceanEnso=seas+enso,oceanPulse=seas+mjo,remote=seas+enso+mjo,aloft=aloft,enso=enso,air=air,rmm=mjo,rmmEarly=before,both=enso+mjo,coupled=enso+air+mjo,
             ocean=ocean,pressure=press,jet=wind,land=soil,all=ocean+press+wind+soil+enso+mjo)
def data():
 ts=[pd.Period(f'{y}-{m:02}')for y in range(1981,2021)for m in [6,7,8,9]]
 x=[feat(t) for t in ts];x={k:np.asarray([r[k] for r in x]).reshape(40,4,-1)for k in modes}
 p=np.array([q['history']['p'][:360]for q in S]).reshape(18,30,12)[:,:,5:9]
 c=np.quantile(p,[1/3,2/3],axis=1)
 lab=np.where(p<c[0][:,None,:],0,np.where(p>c[1][:,None,:],2,1))
 return x,lab
def bank():
 x,lab=data()
 X=sample()
 coords=np.array([[q['lat'],q['lon']*.86] for q in S])
 d=111*np.linalg.norm(coords[:,None,:]-coords[None,:,:],axis=-1)
 W=np.exp(-d/340);W/=W.sum(axis=1,keepdims=True)
 resp=np.eye(3)[lab].transpose(1,2,0,3)
 resp-=resp.mean(axis=0,keepdims=True)
 smoothed=.4*resp+.6*np.einsum('ij,ymjk->ymik',W,resp)
 j=X.site.map({s['site']:i for i,s in enumerate(S)}).values
 yr=X.year.values-1981;m=X.month.values-6
 result={}
 for k in modes:
  g=x[k]
  mu=np.nanmean(g[:30],axis=0);sd=np.nanstd(g[:30],axis=0);sd[sd<1e-7]=1
  xp=np.clip((g-mu)/sd,-2.5,2.5)
  valid=np.isfinite(xp).all(axis=-1)
  xp=np.nan_to_num(xp)
  for gran in ['shared','month']:
   coef=[]
   for mi in range(4):
    idx=np.tile(np.arange(4)==mi,(30,1)) if gran=='month' else np.ones((30,4),bool)
    idx&=valid[:30]
    a=xp[:30][idx];b=smoothed[idx].reshape(len(a),-1)
    f=np.linalg.solve(a.T@a+np.eye(a.shape[1])*(len(a)*1.5),a.T@b).reshape(a.shape[1],18,3)
    coef.append(f)
   co=np.array(coef)
   shift=np.einsum('nj,njk->nk',xp[yr,m],co[m,: ,j,:])
   shift[~valid[yr,m]]=0
   result[k+'_'+gran]=(shift,dict(mu=mu.tolist(),sd=sd.tolist(),co=co.tolist()))
 return X,result
def go():
 x,signals=bank()
 base=x[['below','near','above']].values
 pred={'TMD26':base}
 a=x.n_local.values
 d=.75*a+.25*x.n_arabian.values
 for region,val in [('none',np.zeros(len(x))),('arabian',np.clip(1.5*d/65-.5*np.clip(a/(20+x.normal.values),-1,1),-.16,.16)),('bay',np.clip(1.5*(a*.75+x.n_bay.values*.25)/65-.5*np.clip(a/(20+x.normal.values),-1,1),-.16,.16))]:
  factor=np.nan_to_num(val)[:,None]*np.array([-1,0,1])
  for key,(z,meta)in signals.items():
   for gain in [1,2,3]:
    p=base*np.exp(factor+np.clip(z*gain,-.25,.25))
    pred[f'{region}_{key}_{gain}']=p/p.sum(axis=1,keepdims=True)
 tab=summary(x,base,pred,groups(x))
 tab.to_csv(D/'dynamics.csv',index=False)
 v=tab.pivot(index='model',columns='split',values=['hit','brier','fa','miss','reversal'])
 v=v-v.loc['TMD26'];allowed=~v.index.str.contains('_ocean_|pressure|jet|land|_all|aloft')
 t=v[(v.hit[['dev','check']].min(axis=1)>0)&(v.brier[['dev','check']].max(axis=1)<0)]
 def rank(t):
  r=t[[('hit','dev'),('hit','check'),('hit','early'),('hit','late'),('brier','dev'),('brier','check'),('fa','dev'),('miss','dev')]].copy()
  r.columns='dev check early late bsDev bsCheck faDev missDev'.split()
  r['wins']=(t.hit[[str(y) for y in range(2011,2020)]]>0).sum(axis=1)
  print(r.sort_values(['dev','bsDev'],ascending=[False,True]).head(7).round(5).to_string())
 print(len(t),'pass, allowed for live:')
 rank(t.loc[t.index.intersection(v[allowed].index)])
 print('unavailable real time');rank(t.loc[t.index.intersection(v[~allowed].index)])
 print('highest classification gain before validation');rank(v[allowed])
if __name__=='__main__':go()
