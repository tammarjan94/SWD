"""Issue-time monthly model. Keeps the legacy engines and all source records intact."""
import json,hashlib
import numpy as np
from scipy.special import expit
from grids import here,root,out,check
def read(p):return json.loads(p.read_text())
def save(p,data):p.write_text(json.dumps(data,allow_nan=False,separators=(',',':'))+'\n')
def baseinfo():
 # The fixed histories end in December 2024. No later labels are needed.
 return {s['site']:s for s in read(root/'app/assets/sites.json')}
def reference(s,mo):
 a=np.array(s['history']['p'][mo-1:360:12],float)
 cuts=np.quantile(a,[1/3,2/3]); y=np.where(a<cuts[0],0,np.where(a>cuts[1],2,1))
 return float(a.mean()),cuts,np.bincount(y,minlength=3)/30,np.array([a[y==k].mean()if np.any(y==k)else 0. for k in range(3)])
def classify(rain,cuts):return 0 if rain<cuts[0] else 2 if rain>cuts[1] else 1
def group_values(row,fn):
 g={}
 for name,r in row.items():
  if r['group']!='aggregate':g.setdefault(r['group'],[]).append(fn(r))
 check(len(g)>=4,'Need forecasts from at least four model groups')
 return np.array([np.mean(g[k],axis=0) for k in sorted(g)])
def design(row,s,mo):
 norm,_,prior,_=reference(s,mo);id=s['site'];region=['Sindh','Punjab','KP','Balochistan'][id//5]
 fields=[region,'south','north','sea','bay','gujarat','rajasthan']
 z=group_values(row,lambda r:[r['point'][str(id)]]+[r['area'][k]for k in fields])
 check(np.isfinite(z).all(),'Invalid values')
 # Account for both local climatology and the wider scales of regional variability.
 point,prov,sou,nor,sea,bay,guj,raj=np.clip(z/[12+.22*norm,18,16,16,20,30,24,22],-2,2).T
 # Latitude is a continuous weight. There are no exceptions for named cities.
 south=np.clip((34.-s['lat'])/8.,0,1)
 local=(point+prov)*.5; zone=south*sou+(1-south)*nor
 corridor=(sea+guj+raj)/3
 route=(1-south)*(.5*nor+.5*raj)+south*corridor
 balance=(sou-nor)*(south-.5)
 med=lambda a:float(np.median(a))
 mag=med(local);q=med(zone);r=med(route);b=med(bay);c=med(balance)
 w=np.mean(local>0);d=np.mean(local<0);split=abs(w-d)
 spread=float(np.std(local));wide=float(np.std(route))
 below=[1,-mag,-q,-r,-c,d-w,np.mean((local<0)&(zone<0)),max(0,-q)*max(0,-mag),-med(sea)]
 near=[1,abs(mag),abs(q),abs(r),spread,wide,split,abs(q-mag),abs(med(sou)-med(nor)),max(0,-mag*q)]
 above=[1,mag,q,r,c,w-d,np.mean((local>0)&(route>0)),max(0,r)*max(0,b),b,med(sea)]
 return [np.array(x) for x in (below,near,above)],prior,dict(groups=len(z),wet_share=float(w),local=float(mag),region=q,route=r,spread=spread)
def fit(fields,sites,through):
 check(2020<=through<=2024,'Historical training must end by 2024')
 rows=[]
 for y in range(2019,through+1):
  for m in range(6,10):
   key=f'{y}-{m:02d}'
   for s in sites.values():
    x,p,_=design(fields[key],s,m)
    observed=s['history']['p'][(y-1981)*12+m-1]
    rows.append((x,p,classify(observed,reference(s,m)[1])))
 def one(k):
  subset=[(x[k],np.log(p[k]/(1-p[k])),int(y==k)) for x,p,y in rows if 0<p[k]<1]
  x,o,y=map(np.array,zip(*subset));a=np.zeros(x.shape[1])
  for _ in range(40):
   p=expit(x@a+o);g=x.T@(y-p)-24*a
   h=x.T@((p*(1-p))[:,None]*x)+np.eye(len(a))*24
   u=np.linalg.solve(h,g);a+=u
   if np.max(np.abs(u))<1e-11:return a.tolist()
  raise RuntimeError('No convergence')
 return {'through':through,'n':len(rows),'coef':[one(k)for k in range(3)]}
def forecast(fields,s,key,model,main,trial,amount):
 year,mo=map(int,key.split('-')); issue=f'{year}-{mo-1:02d}'
 check(6<=mo<=9 and model['through']==min(year-1,2024),'Unexpected month or training vintage')
 check(all(r['date'][:7]==issue for r in fields.values()),'Forecast date mismatch')
 p,q=np.array(main),np.array(trial)
 for a in [p,q]:check(a.shape==(3,) and np.isfinite(a).all() and min(a)>=0 and max(a)<=1 and abs(sum(a)-1)<1e-7,'Invalid probabilities')
 p=p/p.sum();q=q/q.sum()
 _,_,prior,means=reference(s,mo)
 if len(set(t['group']for t in fields.values())-{'aggregate'})<4:
  return dict(raw=p.tolist(),prob=p.tolist(),mm=float(amount),reason='Unavailable',groups=0)
 x,_,stats=design(fields,s,mo)
 odds=np.exp([u@v for u,v in zip(x,model['coef'],strict=True)])
 r=prior*odds/(1-prior+prior*odds);r/=r.sum()
 blend=.50*p+.25*q+.25*r
 call=int(np.argmax(blend));main_call=int(np.argmax(p))
 if call!=main_call and not(call==int(np.argmax(q))==int(np.argmax(r))):
  blend=p;val=amount;reason='Kept by agreement rule'
 else:
  reason='Supported change' if call!=main_call else 'Same class'
  val=float(blend@means)
 check(np.isfinite(blend).all() and min(blend)>=0 and abs(sum(blend)-1)<1e-8,'Invalid result')
 return dict(raw=r.tolist(),prob=blend.tolist(),mm=float(val),reason=reason,**stats)
def run():
 sites=baseinfo();fields=read(here/'forecast.json')
 control=read(root/'results/predictions.json');prior29=read(root/'results/2.9/Forecasts.json')
 fits={y:fit(fields,sites,y)for y in range(2020,2025)}
 save(out/'Fits.json',fits);rows=[]
 for old,t in zip(control,prior29,strict=True):
  i=old['site'];key=old['target'];yy=min(int(key[:4])-1,2024)
  assert i==t['site'] and key==t['target'] and old['issue']==t['issue'] and yy==t['through']
  f=forecast(fields[key],sites[i],key,fits[yy],old['prob27'],t['prob29'],old['mm27'])
  rows.append(dict(site=i,issue=old['issue'],target=key,through=yy,**f))
 assert len(rows)==len({(r['site'],r['target']) for r in rows})==432
 save(out/'Issued.json',rows)
 print('Forecasts',len(rows),'from five past-only fits, before scoring')
if __name__=='__main__':run()
