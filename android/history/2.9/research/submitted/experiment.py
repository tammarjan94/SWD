"""Nested expanding-window walk-forward of new signals. Run: python3 experiment.py <handoff dir>
Test target year Y is fitted only on years < Y; hyperparameters chosen on walk-forward years Y-8..Y-1.
Climate indices are used at month issue-1 (two months before target). numpy + scikit-learn."""
import csv,json,sys,warnings
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
warnings.filterwarnings('ignore')
B=Path(sys.argv[1]);O=Path(__file__).resolve().parent/'results';O.mkdir(exist_ok=True)
S=json.loads((B/'app/assets/sites.json').read_text())
I=json.loads((B/'app/assets/climate.json').read_text())['indices']
cases=list(csv.DictReader((B/'results/2.9/Cases.csv').open()))
caseby={(int(r['year']),int(r['month']),int(r['site'])):r for r in cases}
ids=[s['site'] for s in S]; MONTHS=[6,7,8,9]; YEARS=range(1982,2027)
def ix(y,m): return (y-1981)*12+m-1
def cat(v,c): return 0 if v<c[0] else 2 if v>c[1] else 1
cuts={};Y={};prior={}
for s in S:
    for m in MONTHS:
        base=[s['history']['p'][ix(y,m)] for y in range(1981,2011)]
        c=np.quantile(base,[1/3,2/3]);cuts[s['site'],m]=c
        prior[s['site'],m]=np.bincount([cat(v,c) for v in base],minlength=3)/30
        for y in range(1981,2025): Y[y,m,s['site']]=cat(s['history']['p'][ix(y,m)],c)
for k,r in caseby.items():
    if k in Y: assert Y[k]==int(r['obs'])
    Y[k]=int(r['obs'])
GROUPS=dict(
 ocean=['nino','dmi','pdo','amo','Arabian','BaySST','Oman','IO','Med','Red','Gulf','HeatContent'],
 circ=['JetLat','Westerly','Easterly','Somali','Trough','HeatLow','Mascarene','Tibet','Iran','Siberia','wave','qbo','nao','ao'],
 land=['Soil','Snow','Moisture'],
 dry=['nino','dmi','Iran','HeatLow','Westerly','Soil'], mid=['nino','Trough','JetLat','Tibet','Mascarene'],
 wet=['nino','dmi','BaySST','Arabian','Somali','Easterly','Moisture','Trough'])
def val(name,i):
    v=I[name][i] if 0<=i<len(I[name]) else None
    return np.nan if v is None else float(v)
def trail(y,m,s,w):
    """class frequency in previous w years, same site+month, blended with province pool and 1981-2010 prior"""
    yrs=range(max(1981,y-w),y)
    a=np.bincount([Y[t,m,s] for t in yrs],minlength=3)/len(yrs)
    prov=[i for i in ids if i//5==s//5]
    b=np.bincount([Y[t,m,i] for t in yrs for i in prov],minlength=3)/(len(yrs)*len(prov))
    return .35*a+.45*b+.2*prior[s,m]
def X(y,m,s,names):
    i=ix(y,m)-2   # complete month before the issue month
    v=[val(n,i) for n in names]+[val('nino',i)-val('nino',i-3)]
    return v+list(np.eye(4)[s//5])+list(trail(y,m,s,12))
def design(names): return {m:(np.array([X(y,m,s,names) for y in YEARS for s in ids]),
                              np.array([Y[y,m,s] for y in YEARS for s in ids])) for m in MONTHS}
D={k:design(v) for k,v in GROUPS.items()}; D['all']=design(GROUPS['ocean']+GROUPS['circ']+GROUPS['land'])
def scale(tr,te):
    mu=np.nanmean(tr,0);mu=np.where(np.isfinite(mu),mu,0);tr=np.where(np.isfinite(tr),tr,mu);te=np.where(np.isfinite(te),te,mu)
    sd=tr.std(0);sd[sd<1e-6]=1
    return np.clip((tr-mu)/sd,-3,3),np.clip((te-mu)/sd,-3,3)
def split(key,m,y):
    x,t=D[key][m];n=len(ids);a=(min(y,2025)-1982)*n;b=(y-1982)*n   # training frozen at end-2024
    return x[:a],t[:a],x[b:b+n]
def full(model,x):
    p=np.full((len(x),3),1e-9);p[:,model.classes_]=model.predict_proba(x);return p/p.sum(1,keepdims=True)
def multi(key,C):
    def f(m,y):
        a,t,b=split(key,m,y);a,b=scale(a,b)
        return full(LogisticRegression(C=C,max_iter=3000).fit(a,t),b)
    return f
def three(C):
    def f(m,y):
        p=[]
        for k,key in enumerate(['dry','mid','wet']):
            a,t,b=split(key,m,y);a,b=scale(a,b)
            p.append(LogisticRegression(C=C,max_iter=3000).fit(a,(t==k).astype(int)).predict_proba(b)[:,1])
        p=np.array(p).T;return p/p.sum(1,keepdims=True)
    return f
def forest(leaf):
    def f(m,y):
        a,t,b=split('all',m,y);a,b=scale(a,b)
        return full(RandomForestClassifier(150,min_samples_leaf=leaf,max_features='sqrt',random_state=0,n_jobs=-1).fit(a,t),b)
    return f
def clim(m,y): return np.array([prior[s,m] for s in ids])
def moving(w):
    return lambda m,y: np.array([trail(min(y,2025),m,s,w) for s in ids])
FAMILIES={'climatology_1981_2010':[clim],'trailing_climatology':[moving(w) for w in (5,10,15,20)],
 'ocean_logit':[multi('ocean',C) for C in (.003,.02,.1)],'circulation_logit':[multi('circ',C) for C in (.003,.02,.1)],
 'land_moisture_logit':[multi('land',C) for C in (.003,.02,.1)],'all_signals_logit':[multi('all',C) for C in (.003,.02,.1)],
 'three_class_specific':[three(C) for C in (.003,.02,.1)],'random_forest':[forest(n) for n in (10,30)]}
cache={}
def pred(fam,j,y):
    if (fam,j,y) not in cache: cache[fam,j,y]=np.vstack([FAMILIES[fam][j](m,y) for m in MONTHS])
    return cache[fam,j,y]
def truth(y): return np.array([Y[y,m,s] for m in MONTHS for s in ids])
def brier(p,t): return ((p-np.eye(3)[t])**2).sum(1)
TEST=range(2001,2027);out={};chosen={}
for fam,opts in FAMILIES.items():
    out[fam]={}
    for y in TEST:
        inner=range(max(1993,min(y,2025)-8),min(y,2025))
        j=0 if len(opts)==1 else min(range(len(opts)),key=lambda j:np.mean([brier(pred(fam,j,v),truth(v)).mean() for v in inner]))
        out[fam][y]=pred(fam,j,y);chosen[f'{fam}:{y}']=j
    print('done',fam,flush=True)
periods={'long_2001_2020':range(2001,2021),'development_2021_2024':range(2021,2025),'replay_2025_2026':range(2025,2027)}
lines=['period,model,n,hits,accuracy_pct,brier,below_hits,below_n,near_hits,near_n,above_hits,above_n,year_block_boot_lo,year_block_boot_hi']
rng=np.random.default_rng(0)
def report(name,label,P,years):
    t=np.concatenate([truth(y) for y in years]);p=np.vstack([P[y] for y in years]);c=p.argmax(1)
    yr=np.array([(c[i*72:(i+1)*72]==t[i*72:(i+1)*72]).mean() for i in range(len(years))])
    bs=[rng.choice(yr,len(yr)).mean() for _ in range(5000)]
    lines.append(','.join(map(str,[name,label,len(t),int((c==t).sum()),round(100*(c==t).mean(),1),round(float(brier(p,t).mean()),4),
      *[v for k in range(3) for v in (int(((t==k)&(c==k)).sum()),int((t==k).sum()))],
      *( [round(100*np.quantile(bs,.025),1),round(100*np.quantile(bs,.975),1)] if len(years)>2 else ['NA','NA'])])))
# fixed 50/50 blend of TMD 2.x probabilities with 10-year-capable trailing climatology (no tuning)
for name,years in periods.items():
    for fam in FAMILIES: report(name,fam,out[fam],years)
    if years[0]>=2021:
        for v in ('27','28','29'):
            P={y:np.array([[float(caseby[y,m,s][k+v]) for k in ('below','near','above')] for m in MONTHS for s in ids]) for y in years}
            report(name,'TMD'+v,P,years)
            report(name,f'blend_TMD{v}_trailing',{y:(P[y]+out['trailing_climatology'][y])/2 for y in years},years)
(O/'walkforward_scores.csv').write_text('\n'.join(lines)+'\n')
with (O/'walkforward_predictions.csv').open('w',newline='') as f:
    w=csv.writer(f);w.writerow(['model','year','month','site','obs','call','p_below','p_near','p_above','hyper_index'])
    for fam in FAMILIES:
        for y in TEST:
            for k,(m,s) in enumerate([(m,s) for m in MONTHS for s in ids]):
                p=out[fam][y][k];w.writerow([fam,y,m,s,Y[y,m,s],int(p.argmax()),*np.round(p,4),chosen[f'{fam}:{y}']])
print('\n'.join(lines))
