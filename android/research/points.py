from sources import *
from scipy.stats import spearmanr
import warnings
warnings.filterwarnings('ignore',category=RuntimeWarning)
D=pd.read_csv(P/'days.csv.gz',index_col=0,parse_dates=True)
M=pd.read_csv(P/'rmm.csv.gz',index_col=0,parse_dates=True).reindex(dates)
F=pd.read_csv(P/'drivers.csv',index_col=0,parse_dates=True)
G=pd.read_csv(P/'gpcp.csv',index_col=0,parse_dates=True)
C=pd.read_csv(P/'chirps.csv',index_col=0,parse_dates=True).iloc[:,0]
U=pd.read_csv(P/'summer-olr.csv.gz',index_col=0,parse_dates=True).reindex(dates)
idx=months[:528]
ph=M.phase
# diagnostic only. clock angles of successive active days, not a forecast.
rot=np.angle((M.x+1j*M.y)/(M.x+1j*M.y).shift(5))*4/np.pi
enso=F.nino.shift(1).reindex(dates,method='ffill')
def rel(r):
 return r.groupby(r.index.month).transform(lambda s:s.rank(pct=True))
def diag(w):
 return w.groupby([dates.month,ph]).mean()
def refs(x):
 return np.array([x[dates.month==j].mean() for j in range(1,13)])
def daily(x):return x.resample('MS')
def runmax(t):
 v=np.diff(np.r_[0,t.to_numpy().astype(int),0])
 return (np.flatnonzero(v==-1)-np.flatnonzero(v==1)).max(initial=0)
def seasonal(g):
 s=g[(g.index.month>=6)&(g.index.month<=9)]
 w=(s.p>=1)&(s.p.rolling(7,min_periods=1).sum()>=10)&((s.p>=1).rolling(7,min_periods=1).sum()>=2)
 # wet-week completion dates used only as proxies
 q=w[w].index
 return [int((d-s.index[0]).days) for d in (q[0],q[-1])] if len(q) else [None,None]
def prepare(i,site):
 source=P/('era'+str(i)+'.csv.gz')
 if source.exists():d=pd.read_csv(source,index_col=0,parse_dates=True)
 else:
  r=json.load(open('raw/'+str(i)))
  d=pd.DataFrame(r['daily']).set_index('time')
  d.index=pd.to_datetime(d.index)
  d=d[['precipitation_sum','temperature_2m_mean','temperature_2m_max','temperature_2m_min','wind_speed_10m_max','snowfall_sum']]
  d.columns=['p','t','hi','lo','wind','snow']
  assert d.index.equals(dates) and not d.isna().any().any() and d.p.min()>=0
  d.to_csv(source)
 rain=d.p
 g=daily(d)
 a=pd.DataFrame({'p':g.p.sum().round(1),'t':g.t.mean().round(2),'wet':daily((rain>=1).astype(int)).sum(),'peak':g.p.max(),'max':g.hi.max(),'min':g.lo.min(),'snow':g.snow.sum().round(2),'wind':g.wind.max(),'dry':daily(rain<1).apply(runmax),'spell':daily(rain>=1).apply(runmax),'wd':daily(D['wd'+str(i)]>0).sum(),'low':daily(D['low'+str(i)]>0).sum(),'tc':daily(D['tc'+str(i)]>0).sum()})
 # three-day local hot/cold events relative to same calendar month in development period
 for k,v in [('hot',d.hi),('cold',-d.lo)]:
  high=v[v.index.year<=2010].groupby(lambda z:z.month).quantile(.9)
  a[k]=(daily(v>np.asarray(high.loc[dates.month])).apply(runmax)>=3).astype(int)
 a['floodrain']=(a.peak>=50).astype(int)
 a['gusty']=(a.wind>=40).astype(int)
 a['deficit']=(a.p<a.index.month.map(a.p[:360].groupby(idx[:360].month).mean())*.5).astype(int)
 a['dual']=daily((D['wd'+str(i)]>0)&(D['low'+str(i)]>0)).sum()
 a['gpcp']=G[str(i)]
 if i==0:a['chirps']=daily(C).sum().round(2)
 # origin phase month. Future wet-day fraction over 7 days at each lead.
 y=pd.DataFrame(index=dates)
 y['rain']=(rain>=1).astype(float)
 y['wd']=(D['wd'+str(i)]>0).astype(float)
 y['low']=(D['low'+str(i)]>0).astype(float)
 y['joint']=y.rain*y.wd
 y['lowrain']=y.rain*y.low
 if i==0:y['chirps']=(C>=1).astype(float)
 out=[];matrix=[]
 for lag in (0,1,8,15,22):
  z=y if not lag else y.rolling(7).mean().shift(-lag-6)
  st=diag(z)
  by=diag(z.mask(pd.Series(dates.year>2010,index=dates)))
  test=diag(z.mask(pd.Series(dates.year<=2010,index=dates)))
  cnt=z.rain.groupby([dates.month,ph]).count()
  yrs=z.rain.groupby([dates.month,ph]).agg(lambda q:q.dropna().index.year.nunique())
  norm=z.groupby(dates.month).mean()
  db=st.join(cnt.rename('days')).join(yrs.rename('years')).join(by.rain.rename('early')).join(test.rain.rename('late'))
  db['base']=norm.rain.loc[db.index.get_level_values(0)].values
  db['lag']=lag;db['site']=i
  out.append(db)
  matrix.append([clean(db.loc[j].reindex(range(9))[['days','years','rain','base','wd','low','early','late']]) for j in range(1,13)])
 # Only descriptive interaction results. Same-day / same-month diagnostics.
 conditions={'amp1':M.amp.between(1,1.5,inclusive='left'),'amp1.5':M.amp.between(1.5,2,inclusive='left'),'amp2':M.amp.between(2,3,inclusive='left'),'amp3':M.amp>=3,'forward':(rot>=1)&(ph.shift(5)>0),'slow':(np.abs(rot)<1)&(ph.shift(5)>0),'warm':enso>=.5,'cold':enso<=-.5,'northOLR':U.northward>5}
 detail=[]
 for q,mask in conditions.items():
  x=y.where(mask)
  u=diag(x);u['n']=x.rain.groupby([dates.month,ph]).count();u['group']=q;u['site']=i;detail.append(u)
 # Correlations only within each calendar month for both dry and wet regions
 rank=rel(a.p);sr=rel(G[str(i)])
 rr=[]
 for j in range(1,13):
  isj=idx.month==j
  corr=lambda f,g: f.rank().corrwith(g.rank(),axis=0)
  for lag in [0,1,2,4,7,12]:
   x=F.shift(lag).iloc[:528].loc[isj]
   m=rank[isj]
   v=pd.DataFrame(dict(era=corr(x,m),gpcp=corr(x,sr[isj]),early=corr(x.iloc[:30],m.iloc[:30]),late=corr(x.iloc[30:],m.iloc[30:]),n=x.count()))
   v['month']=j;v['lag']=lag;v['site']=i
   rr.append(v)
 s={'site':i,'name':site['name'],'lat':site.lat,'lon':site.lon,'history':{k:clean(a[k]) for k in a},'onset':[seasonal(v) for _,v in d.groupby(d.index.year)],'phases':matrix}
 return s,pd.concat(out),pd.concat(detail),pd.concat(rr)
if __name__=='__main__':
 result=[]
 for i,row in places.iterrows():
  if not Path('raw/'+str(i)).exists() and not (P/('era'+str(i)+'.csv.gz')).exists():continue
  print(i,flush=True)
  result.append(prepare(i,row))
 sites,phase,details,corr=zip(*result)
 write(A/'sites.json',sites)
 for x,name,ix in [(phase,'phases',['month','phase']),(details,'groups',['month','phase']),(corr,'relations','factor')]:
  pd.concat(x).to_csv(P/(name+'.csv.gz'),index_label=ix,float_format='%.4f')
