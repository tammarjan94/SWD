"""Pool small seasonal samples using a partial, geography-aware rate adjustment."""
from stack import *
ss=['WD','WD','WD','Pre','Pre','Monsoon','Monsoon','Monsoon','Monsoon','Post','Post','WD']
sites=json.load(open(P.parent/'app/assets/sites.json'))
arr=np.array([s['history']['p'] for s in sites]).reshape(18,44,12)
from learn import quant
low,high=quant(arr[:,:30])
cls=(arr>high[:,None,:]).astype(int)+1-(arr<low[:,None,:])
allp=np.eye(3)[cls]
pr=allp[:,:30].mean(1)
delta=allp.transpose(1,2,0,3).reshape(-1,18,3)-pr.transpose(1,0,2)[np.arange(528)%12]
regions=np.array([o['site']//5 for o in sites])
dist=np.array([[111*np.hypot(a['lat']-b['lat'],(a['lon']-b['lon'])*.86) for a in sites] for b in sites])
W=np.exp(-dist/340);W/=W.sum(1,keepdims=True)
R=(regions[:,None]==regions[None,:]).astype(float);R/=R.sum(1,keepdims=True)
pred=predict(fit())
def earlier():
 out={name:k.copy() for name in ['area','province','montharea','country','rawarea','rolling']}
 idx=np.arange(528);reg=np.array(ss)[idx%12]
 # 31-month prior count. Pool deviations rather than the classes themselves.
 for (tg,lead),df in v.groupby(['target','step']):
  issue=tg-lead; m=tg%12;s=ss[m];g=df.index
  T=(reg==s)&(idx<=issue-2)&(idx>=360)
  Tm=T&(idx%12==m)
  # common cut-off so all issue leads can use it, no post-2024 outcomes
  Tr=(reg==s)&(idx<=issue-2)&(idx>=issue-121)
  def adj(A,pseudo):
   return delta[A].sum(0)/(A.sum()+pseudo)
  shift=adj(T,31)
  dev={'area':W@shift,'province':R@shift,'montharea':W@adj(Tm,12),'country':shift.mean(0)[None,:],'rawarea':shift,'rolling':W@adj(Tr,31)}
  for name,a in dev.items():
   v0=np.maximum(pr[:,m]+a,0);v0[pr[:,m]==0]=0
   out[name][g]=v0/v0.sum(1,keepdims=True)
 return out
def review():
 adj=earlier();rows=[]
 for s in ['All','Monsoon','WD','Pre','Post']:
  for name,p in adj.items():
   for weight in [.25,.50,.75,1]:
    q=pred*(1-weight)+p*weight
    rows.append([s,name,weight,*score(q,mask&((v.season==s)|(s=='All')))])
  rows.append([s,'stack',0,*score(pred,mask&((v.season==s)|(s=='All')))])
 out=pd.DataFrame(rows,columns=['season','group','share','n','hit','bss','wet_hits','false','miss'])
 out.to_csv(P/'pool-test.csv',index=False)
 print(out.sort_values('bss',ascending=False).groupby('season').head(3).round(4))
if __name__=='__main__':review()
