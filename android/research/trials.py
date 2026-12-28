"""Rolling-origin challenger analysis. Always score fixed 1981–2010 classes."""
from learn import *
from functools import lru_cache
base=pd.read_csv(P/'v24/hindcasts.csv.gz')
base=base[(base.months==1)&(base.variable=='p')].reset_index(drop=True)
v=pd.read_csv(P/'challengers.csv.gz')
assert len(v)==len(base) and (v.y==base['class']).all() and (v.site==base.site).all() and (v.step==base.lead).all()
v['band']=np.where(v.step<=2,'1-2',np.where(v.step<=5,'3-5','6-11'))
ss=np.array(SEASONS)
k=prior[v.i,v.month]; yy=eye[v.y]
raw=base[['below','near','above']].values
probs={'prior':k}; amounts={'prior':base.normal.values}
for name in ['rf','xgb','cat','logit']:
 z=v[[name+str(j) for j in range(3)]].values
 z[k==0]=0
 probs[name]=z/z.sum(1,keepdims=True)
probs['trees']=(probs['rf']+probs['xgb']+probs['cat'])/3
def data():
 cols=['nino','nino3','nino_mean','ao','nao','dmi','ninoYear','ocean','oceanAir']
 idx=np.arange(13,528)
 n,a,b,d=[np.array(indices[a],float) for a in ['nino','ao','nao','dmi']]
 nn=n[idx-1]
 w=np.zeros((528,9));w[idx]=np.stack([nn,nn-n[idx-4],(nn+n[idx-2]+n[idx-3])/3,a[idx-1],b[idx-8],d[idx-8],nn-n[idx-13],nn*d[idx-8],nn*a[idx-1]],axis=-1)
 qlabels=eye[y].transpose(1,2,0,3).reshape(528,18,3)
 pp=r.transpose(1,2,0).reshape(528,18)
 ctr=np.arange(528)
 results={}; values={}
 for (t,l),df in v.groupby(['target','step']):
  m=t%12; issue=t-l;i=df.index
  def store(name,mat,c):
   if name not in results:results[name]=np.zeros_like(k);values[name]=np.zeros(len(k))
   results[name][i]=mat; values[name][i]=c
  # Observed months available by issue. Same lag, same target calendar month.
  ts=ctr[(ctr%12==m)&(ctr-l>=13)&(ctr<=issue-2)]
  Y=qlabels[ts]; P0=prior[:,m];norm0=norm[:,m]
  R=pp[ts]
  ex=np.exp((ts-issue)/120);ex/=ex.sum()
  for name,d in [('recent10',ex),('recent30',np.array([0.]*(len(ts)-min(30,len(ts)))+[1.]*min(30,len(ts)))),('history',np.ones(len(ts)))]:
   d=d/d.sum();store(name,(d[:,None,None]*Y).sum(0),d@R)
  # decayed posterior, centred against each point's own frequency to handle zero lower terciles
  isreg=ss[ctr%12]==ss[m]
  past=ctr[isreg&(ctr<=issue-2)&(ctr>=360)]
  for name,sel in [('shift',past),('local',past[past%12==m])]:
   z=qlabels[sel]-prior.transpose(1,0,2)[sel%12]
   scale=31 if name=='shift' else 12
   v0=P0+z.sum(0)/(scale+len(sel));v0[P0==0]=0
   s0=np.maximum(v0,0)
   store(name,s0/s0.sum(1,keepdims=True),norm0)
  X=w[ts-l]
  mu=X.mean(0);sd=X.std(0);diff=(np.clip((X-mu)/sd,-2.5,2.5)-np.clip((w[issue]-mu)/sd,-2.5,2.5))**2
  defs={'enso':[0,1],'persistence':[2,6],'air':[0,1,3,4],'ocean':[0,1,5,7], 'deep':[0,1,2,3,4,5,6],'old':[0,1,3,8] if ss[m]=='WD' else ([0,1,5,7] if ss[m]=='Monsoon' else [0,1,3,5])}
  for key,a in defs.items():
   d=diff[:,a].mean(1)
   ker=np.exp(-1.45*d); mass=ker.sum(); ker=ker/mass
   store(key,(ker[:,None,None]*Y).sum(0),ker@R)
   if key=='old':
    ka=min(.4,mass/21)*np.exp(-l/7);weights=ka*ker+.12*ex
    store('v24raw',(weights[:,None,None]*Y).sum(0)+(1-ka-.12)*P0,weights@R+(1-ka-.12)*norm0)
   if key in ['enso','deep','air','ocean']:
    # Bayesian kernel with climatological prior, borrowing strength across sparse outcomes.
    dw=np.exp(-d); sm=np.minimum(.45,dw.sum()/(dw.sum()+22))*np.exp(-l/12)
    weights=dw*(sm/dw.sum())+.12*ex
    store(key+'mix',(weights[:,None,None]*Y).sum(0)+(1-sm-.12)*P0,weights@R+(1-sm-.12)*norm0)
 return results,values
def frames():
 for j in ['All','Monsoon','WD','Pre','Post']:
  for k1 in ['ALL','1-2','3-5','6-11']:
   sel=v[(v.yr<=2019)&((v.season==j)|(j=='All'))&((v.band==k1)|(k1=='ALL'))]
   yield j,k1,sel
def run():
 res,values=data()
 probs.update(res);amounts.update(values)
 (P.parent/'out').mkdir(exist_ok=True)
 np.savez_compressed(P.parent/'out/trials.npz',**probs)
 scores=[]
 for j,l,df in frames():
  ix=df.index
  for name,pr in probs.items():
   for a in [1] if name in ['prior','v24raw'] else [.25,.5,1]:
    p=(1-a)*k[ix]+a*pr[ix]
    score=stats(df,p)
    mae=np.mean(abs((1-a)*base.normal.values[ix]+a*amounts[name][ix]-base.actual.values[ix])) if name in amounts else None
    scores.append([j,l,name,a,*score,mae])
 out=pd.DataFrame(scores,columns=['season','band','model','weight','n','hit','brier','recall','false','calls','mae'])
 out.to_csv(P/'selection.csv',index=False)
 print(out[out.band=='ALL'].sort_values('brier').groupby('season').head(5).round(5).to_string(index=False))
if __name__=='__main__':run()
