"""Evaluate fixed forecast variants. Read the protocol before extending a test."""
from pathlib import Path
import csv,json,math,statistics,sys
import numpy as np
from scipy.special import expit,logit
from scipy.optimize import minimize
here=Path(__file__).resolve().parent
base=here.parents[1]
out=base/'results/ensemble'
read=lambda path:json.loads(path.read_text())
sites={r['site']:r for r in read(base/'app/assets/sites.json')}
ref={(int(r['year']),int(r['month']),int(r['site'])):r for r in csv.DictReader((base/'results/2.9/Cases.csv').open())}
legacy={(int(r['target'][:4]),int(r['target'][5:]),r['site']):r for r in read(base/'results/predictions.json')}
lab={(int(r['target'][:4]),int(r['target'][5:]),r['site']):r for r in read(base/'results/2.9/Forecasts.json')}
regions=['Sindh','Punjab','KP','Balochistan'];lams=(1.,4.,16.,64.)
months=(6,7,8,9)
def cat(x,c):return 0 if x<c[0] else 2 if x>c[1] else 1
def write(path,rows):
    if not rows:raise ValueError('No rows')
    with path.open('w',newline='') as fp:
        w=csv.DictWriter(fp,fieldnames=rows[0]);w.writeheader();w.writerows(rows)
def clim(s,m):
    xs=sites[s]['history']['p'][m-1:360:12]
    c=legacy[2021,m,s]['cuts']
    assert np.allclose(c,np.quantile(xs,[1/3,2/3]))
    groups=[[x for x in xs if cat(x,c)==k] for k in range(3)]
    prior=np.array([len(g)/30 for g in groups]);assert np.allclose(prior,legacy[2021,m,s]['prior'])
    return c,prior,np.array([np.mean(g or xs) for g in groups])
climate={(s,m):clim(s,m) for s in sites for m in months}
def observed(key):
    y,m,s=key
    mm=float(ref[key]['observed_mm']) if key in ref else sites[s]['history']['p'][(y-1981)*12+m-1]
    k=cat(mm,climate[s,m][0])
    if key in ref:assert k==int(ref[key]['obs'])
    return mm,k
def period(y):
    return 'Warm-up' if y<2001 else '2001-10' if y<=2010 else '2011-20' if y<=2020 else 'Development' if y<=2024 else 'Replay'
def keys(start,stop=2026):
    return [(y,m,s) for y in range(start,stop+1) for m in months for s in sites]
def design(fb,fa,z=0.,spread=0.,mf=0.):
    fb,fa=np.clip([fb,fa],1e-6,1-1e-6)
    z,spread,mf=np.clip([z,spread,mf],-3,3)
    return np.array([[1,logit(fb),-z,-mf,spread],[1,abs(z),abs(mf),spread,max(1-fb-fa,0)],[1,logit(fa),z,mf,spread]])
def member(c,h,mc=None,mh=None):
    c=np.asarray(c,dtype=float);h=np.asarray(h,dtype=float)
    assert np.isfinite(c).all() and np.isfinite(h).all() and len(h)>=2 and len(c)>1
    q=np.quantile(h,[1/3,2/3]);sd=max(h.std(ddof=1),1.)
    fb=((c<q[0]).sum()+.5)/(len(c)+1.5);fa=((c>q[1]).sum()+.5)/(len(c)+1.5)
    mf=0.
    if mc is not None and mh is not None and len(mh)>1 and np.isfinite(mc).all() and np.isfinite(mh).all():
        mf=(np.mean(mc)-np.mean(mh))/max(np.std(mh,ddof=1),1.e-9)
    return (fb,fa,(c.mean()-h.mean())/sd,c.std()/sd,mf)
def grids():
    nm=read(here/'probabilities.json');cf=read(here/'departures.json')
    direct={};nfeatures={};cfeatures={}
    for key in keys(1982):
        y,m,s=key;t=f'{y}-{m:02d}'
        assert nm[t]['issue']==f'{y}-{m-1:02d}'
        if y>=2019:assert nm[t]['created'][:7]==nm[t]['issue']
        p=nm[t]['prob'][str(s)]
        if p is not None:
            assert math.isclose(sum(p),1) and min(p)>=0
            direct[key]=np.array(p)
            nfeatures[key]=design(p[0],p[2])
        if y<2016:continue
        src=cf[t]
        assert src['issue']==nm[t]['issue']
        past=[v for yr in range(2012,min(y,2025)) for v in cf[f'{yr}-{m:02d}']['anomaly_mm'][str(s)]]
        curr=src['anomaly_mm'][str(s)]
        assert len(curr)==src['members'] and len(curr)>=8
        cfeatures[key]=design(*member(curr,past))
    return direct,nfeatures,cfeatures
def fit(x,y,off,lam):
    def objective(w):
        z=off+x@w
        pen=w.copy();pen[0]=0.
        return (np.logaddexp(0,z)-y*z).sum()+.5*lam*pen@pen, x.T@(expit(z)-y)+lam*pen
    r=minimize(objective,np.zeros(x.shape[1]),jac=True,method='L-BFGS-B')
    if not r.success:raise ArithmeticError(r.message)
    return r.x
def run(features,start,minfit=10,until=2026,labels=None,freeze=2024):
    # Never read a target-year label on the prediction path.
    training=lambda k:observed(k)[1] if labels is None else labels[k]
    feats={m:sorted(k for k in features if k[1]==m) for m in months}
    cache={};weights={};settings={};pred={}
    def one(y,m,lam):
        if (y,m,lam) in cache:return cache[y,m,lam]
        train=[k for k in feats[m] if k[0]<=min(y-1,freeze)]
        test=[k for k in feats[m] if k[0]==y]
        if len({k[0] for k in train})<minfit or not test:return {}
        a=np.stack([features[k] for k in train]);b=np.stack([features[k] for k in test])
        t=np.array([training(k) for k in train],int)
        assert t.min()>=0 and t.max()<=2
        cnt={s:np.ones(3) for s in sites}
        for k,i in zip(train,t):cnt[k[-1]][i]+=1
        off={s:logit(v/v.sum()) for s,v in cnt.items()}
        xa=np.stack([off[k[2]] for k in train]);xb=np.stack([off[k[2]] for k in test])
        w=np.stack([fit(a[:,j,:],(t==j)*1.,xa[:,j],lam) for j in range(3)])
        p=expit(xb+(b*w).sum(2));p=p/p.sum(1,keepdims=True)
        weights[y,m,lam]=dict(last_train=max(k[0] for k in train),rows=len(train),classes=w.tolist(),
                               site_intercepts={i:v.tolist() for i,v in off.items()})
        cache[y,m,lam]=dict(zip(test,p))
        return cache[y,m,lam]
    for y in range(start,until+1):
        end=min(y,freeze+1)
        for m in months:
            inner=[v for v in range(end-6,end) if one(v,m,lams[0])]
            if not inner:continue
            def score(l):
                return np.mean([np.sum((p-np.eye(3)[training(k)])**2) for v in inner for k,p in one(v,m,l).items()])
            lam=min(lams,key=score)
            vals=one(y,m,lam)
            if not vals:continue
            settings[f'{y}-{m:02d}']=dict(lam=lam,inner=inner,**weights[y,m,lam])
            pred.update(vals)
    return pred,settings
def make_row(key,name,p,origin,mmhat=None):
    y,m,s=key;mm,k=observed(key);x=ref.get(key)
    if p is None:p=climate[s,m][1];origin='climatology fallback'
    p=np.array(p);assert p.shape==(3,) and np.isfinite(p).all() and np.isclose(sum(p),1.) and min(p)>=0
    hit=int(p.argmax());e=p-np.eye(3)[k]
    if mmhat is None:mmhat=float(p@climate[s,m][2])
    return dict(period=period(y),model=name,year=y,month=m,site=s,region=regions[s//5],place=sites[s]['name'],
                issue=f'{y}-{m-1:02d}',target=f'{y}-{m:02d}',source=origin,obs=k,mm=mm,below=p[0],near=p[1],above=p[2],
                call=hit,correct=int(hit==k),brier=float(e@e),rps=float((e.cumsum()[:2]**2).sum()),estimate=mmhat,ae=abs(mmhat-mm),
                ch=int(x['ch']) if x else '',gpcp=int(x['gpcp']) if x else '',vs27=int(hit==k)-int(x['hit27']) if x else '')
def summarize(rows):
    def group(a,key,val):
        n=len(a);count=lambda f:sum(f(r) for r in a)
        first=a[0]
        hits=count(lambda r:r['correct']);need=(9*n+9)//10
        d=dict(period=first['period'],model=first['model'],group=key,value=val,n=n,
            fallbacks=count(lambda r:r['source']=='climatology fallback'),hits=hits,need=need,gap=max(0,need-hits),
            accuracy_pct=round(100*hits/n,3),brier=round(statistics.mean(r['brier'] for r in a),6),
            rps=round(statistics.mean(r['rps'] for r in a),6),mae=round(statistics.mean(r['ae'] for r in a),4))
        d.update({'obs'+str(i)+'_call'+str(j):count(lambda r:r['obs']==i and r['call']==j) for i in range(3) for j in range(3)})
        d['wet_miss']=count(lambda r:r['obs']==2 and r['call']!=2)
        d['wet_false']=count(lambda r:r['obs']!=2 and r['call']==2)
        for refname in ['ch','gpcp']:d[refname+'_hits']=count(lambda r:r[refname]==r['call']) if first['ch']!='' else ''
        for key,v in [('recovered',1),('lost',-1)]:d[key]=count(lambda r:r['vs27']==v) if first['vs27']!='' else ''
        return d
    from collections import defaultdict
    groups=defaultdict(list)
    for r in rows:
        for k,v in [('overall','JJAS'),('year',r['year']),('region',r['region']),('month',r['month']),('region_month',r['region']+' '+str(r['month']))]:
            groups[r['period'],r['model'],k,v].append(r)
    return [group(a,k,v) for (_,_,k,v),a in groups.items()]
def intervals(rows):
    # Resample paired whole seasons. Six-or-fewer years have very coarse uncertainty.
    result=[];rng=np.random.default_rng(29)
    for v in ['NMME-direct','NMME-calibrated','CFS-pilot','TMD3-C3S']:
        a={(r['year'],r['month'],r['site']):r for r in rows if r['model']==v and r['year']>=2011}
        for control in ['Climatology','2.7']:
            by={}
            for r in rows:
                key=r['year'],r['month'],r['site']
                if r['model']==control and key in a:by.setdefault(key[0],[]).append(r['brier']-a[key]['brier'])
            if not by:continue
            assert all(len(x)==72 for x in by.values())
            vls=np.array([np.mean(b) for b in by.values()])
            b=rng.choice(vls,(10000,len(vls))).mean(1)
            result.append(dict(model=v,control=control,years=f'{min(by)}-{max(by)}',n=72*len(vls),
                brier_improvement=vls.mean(),lo95=np.quantile(b,.025),hi95=np.quantile(b,.975)))
    return result
def main():
    direct,nf,cf=grids()
    calibrated,fits=run(nf,1993);cfs,short=run(cf,2021,4)
    assert len(cfs)==432
    (out/'coefficients.json').write_text(json.dumps(dict(nmme=fits,cfs=short),allow_nan=False,separators=(',',':')))
    allrows=[]
    for key in keys(1993):
        y,m,s=key
        src='CPC reforecast' if y<2019 else 'CPC issue file'
        allrows.append(make_row(key,'Climatology',climate[s,m][1],'fixed prior'))
        allrows.append(make_row(key,'NMME-direct',direct.get(key),src))
        allrows.append(make_row(key,'NMME-calibrated',calibrated.get(key),src))
        if y>=2021:
            allrows.append(make_row(key,'CFS-pilot',cfs.get(key),'CFSv2 departures'))
            for v in ['27','28','29']:
                r=lab[key] if v=='29' else legacy[key]
                allrows.append(make_row(key,'2.'+v[-1],r['prob'+v],'locked archive',r['mm'+v]))
    write(out/'Predictions.csv',allrows)
    summary=summarize(allrows)
    write(out/'Performance.csv',summary)
    write(out/'Uncertainty.csv',intervals(allrows))
    for r in summary:
        if r['group']=='overall':print(*[r[k] for k in ('period','model','n','fallbacks','hits','accuracy_pct','brier','rps','ch_hits','gpcp_hits')])
    print('Strict TMD3 C3S unscored. Strict CFSv2 lacks enough years. No skill inferred from climatology-only fallbacks.')
if __name__=='__main__':main()
