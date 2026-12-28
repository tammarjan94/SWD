"""TMD3 candidate: three independent one-vs-rest ensemble-member algorithms.
Input CSVs
  members.csv: system,site,year,month,member,rain_mm,mflux   (mflux = northward+eastward 925-700 hPa moisture
               flux magnitude toward the site, any consistent unit; leave blank if unavailable)
  obs.csv:     site,year,month,obs_mm,low,high                (frozen ERA5 1981-2010 cuts)
Run:  python3 forecast3.py members.csv obs.csv predictions.csv
      python3 forecast3.py --selftest        (synthetic data; checks code and no-future-leak only)"""
import sys,numpy as np,pandas as pd
from scipy.optimize import minimize
LAMBDAS=[1.,4.,16.,64.]; MIN_TRAIN=10; INNER=6
def features(mem,site,year,month):
    """Model climatology from hindcast years strictly BEFORE the target year, same system/site/month."""
    cur=mem[(mem.site==site)&(mem.year==year)&(mem.month==month)]
    past=mem[(mem.site==site)&(mem.month==month)&(mem.year<year)]
    per=[]
    for system,c in cur.groupby('system'):
        h=past[past.system==system]
        if h.year.nunique()<MIN_TRAIN: continue
        q1,q2=np.quantile(h.rain_mm,[1/3,2/3]); mu,sd=h.rain_mm.mean(),max(h.rain_mm.std(),1.)
        n=len(c); fb=(int((c.rain_mm<q1).sum())+.5)/(n+1.5); fa=(int((c.rain_mm>q2).sum())+.5)/(n+1.5)
        z=(c.rain_mm.mean()-mu)/sd; s=c.rain_mm.std(ddof=0)/sd
        mf=0.
        if 'mflux' in c and c.mflux.notna().all() and h.mflux.notna().any():
            mf=(c.mflux.mean()-h.mflux.mean())/max(h.mflux.std(),1e-9)
        per.append((fb,fa,z,s,mf))
    if not per: return None
    fb,fa,z,s,mf=np.clip(np.mean(per,0),-3,3)          # equal weight per system, not per member
    logit=lambda p:np.log(p/(1-p))
    return (np.array([1,logit(fb),-z,-mf,s]),
            np.array([1,abs(z),abs(mf),s,max(1-fb-fa,0)]),
            np.array([1,logit(fa),z,mf,s]))
def fit(X,y,offset,lam):
    def f(w):
        e=offset+X@w
        pen=np.r_[0,w[1:]]                               # intercept not penalised
        return (np.logaddexp(0,e)-y*e).sum()+.5*lam*pen@pen, X.T@(1/(1+np.exp(-e))-y)+lam*pen
    return minimize(f,np.zeros(X.shape[1]),jac=True,method='L-BFGS-B').x
def prior_of(tr):
    # class frequency of the training labels, add-one smoothed
    return (np.bincount(tr,minlength=3)+1)/(len(tr)+3)
def predict_year(table,month,year,lam):
    """table rows: (year,month,site,X3,label). Fit on years < year, one set of weights per calendar month."""
    tr=[r for r in table if r[1]==month and r[0]<year]
    te=[r for r in table if r[1]==month and r[0]==year]
    if len({r[0] for r in tr})<MIN_TRAIN or not te: return None
    y=np.array([r[4] for r in tr]); P=np.zeros((len(te),3)); W=[]
    for k in range(3):
        pi={s:prior_of(np.array([r[4] for r in tr if r[2]==s],dtype=int))[k] for s in {r[2] for r in tr+te}}
        off=lambda rows:np.array([np.log(pi[r[2]]/(1-pi[r[2]])) for r in rows])
        X=np.array([r[3][k] for r in tr]); w=fit(X,(y==k).astype(float),off(tr),lam); W.append(w)
        P[:,k]=1/(1+np.exp(-(off(te)+np.array([r[3][k] for r in te])@w)))
    return te,P/P.sum(1,keepdims=True),W
def run(mem,obs):
    cat=lambda r:0 if r.obs_mm<r.low else 2 if r.obs_mm>r.high else 1
    table=[]
    for r in obs.itertuples():
        x=features(mem,r.site,r.year,r.month)
        if x is not None: table.append((r.year,r.month,r.site,x,cat(r) if np.isfinite(r.obs_mm) else -1))
    out=[]
    for year in sorted({r[0] for r in table}):
        for month in (6,7,8,9):
            inner=[v for v in range(year-INNER,year) if predict_year(table,month,v,LAMBDAS[0])]
            if not inner: continue
            def score(lam):
                s=[]
                for v in inner:
                    te,P,_=predict_year(table,month,v,lam)
                    s+=[((P[i]-np.eye(3)[r[4]])**2).sum() for i,r in enumerate(te)]
                return np.mean(s)
            lam=min(LAMBDAS,key=score)
            res=predict_year(table,month,year,lam)
            if not res: continue
            te,P,W=res
            for i,r in enumerate(te):
                out.append(dict(site=r[2],year=year,month=month,p_below=P[i,0],p_near=P[i,1],p_above=P[i,2],
                    call=int(P[i].argmax()),obs=r[4],lam=lam,**{f'w{k}_{j}':W[k][j] for k in range(3) for j in range(5)}))
    return pd.DataFrame(out)
def selftest():
    g=np.random.default_rng(0);m=[];o=[]
    for y in range(1993,2021):
        for mo in (6,7,8,9):
            for s in range(4):
                sig=g.normal(); val=max(0,50+20*(sig+g.normal()))
                o.append((s,y,mo,val,40,60))
                m+=[('toy',s,y,mo,i,max(0,60+20*(.7*sig+g.normal())),g.normal()) for i in range(15)]
    mem=pd.DataFrame(m,columns='system,site,year,month,member,rain_mm,mflux'.split(','))
    obs=pd.DataFrame(o,columns='site,year,month,obs_mm,low,high'.split(','))
    a=run(mem,obs); hacked=obs.copy(); hacked.loc[hacked.year>=2015,'obs_mm']=999
    b=run(mem,hacked); cols=['p_below','p_near','p_above','lam']
    # forecasts for years <= 2015 must not move when labels from 2015 on are altered
    assert np.allclose(a[a.year<=2015][cols],b[b.year<=2015][cols])
    assert np.allclose(a[cols[:3]].sum(1),1)
    print('PASS selftest (synthetic data, not a skill result). rows',len(a))
if __name__=='__main__':
    if '--selftest' in sys.argv: selftest()
    else: run(pd.read_csv(sys.argv[1]),pd.read_csv(sys.argv[2])).to_csv(sys.argv[3],index=False)
