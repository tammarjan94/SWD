"""A separate sub-seasonal analogue. RMM is lagged 3 days and never extrapolated."""
from sources import *
m=pd.read_csv(P/'rmm.csv.gz',index_col=0,parse_dates=True).reindex(dates)
# As of D, use phase D-3 to predict risk for D+1 onward.
x=m.phase.shift(3).fillna(-1).astype(int).to_numpy()
sites=json.load(open(A/'sites.json'))
year=np.asarray(dates.year)
month=np.asarray(dates.month)-1
data=np.column_stack([pd.read_csv(P/('era'+str(s['site'])+'.csv.gz')).p for s in sites])
out=[];details=[]
for lag,span in [(1,7),(8,7),(15,7),(22,7),(1,30)]:
 end=dates+pd.Timedelta(days=lag+span-1)
 a=pd.DataFrame(data).rolling(span).sum().shift(-lag-span+1).to_numpy()
 a=(a>=1).astype(float) if span==7 else (a>=10).astype(float)
 bysite=[]
 for j,s in enumerate(sites):
  series=[]
  for b in range(12):
   tr=(end.year<=2010)&(x>=0)&(month==b)
   va=(year>=2011)&(end.year<=2020)&(month==b)
   te=(year>=2021)&(end.year<=2024)&(month==b)
   y=a[:,j]
   base=np.mean(y[tr]);freq=[]
   for phase in range(9):
    u=tr&(x==phase)
    freq.append((y[u].sum()+90*base)/(u.sum()+90))
   q=np.array(freq)[x]
   def score(mask,use):
    bs=np.sum(((q if use else base)-y)[mask]**2);ref=np.sum((base-y[mask])**2)
    return [int(mask.sum()),float(bs),float(ref),float(1-bs/ref) if ref>0 else None]
   # Mask unknown first three dates. The gate uses only 2011–2020.
   val=score(va,True)
   wins=sum(score(va&(year==yr),True)[1]<score(va&(year==yr),True)[2] for yr in range(2011,2021))
   gate=bool(val[1]<val[2] and wins>=6)
   test=score(te,gate)
   details.append([s['site'],b+1,lag,span,base,wins,gate,*val,*test])
   series.append([round(base,4),gate,[round(float(v),4) for v in freq],None if test[-1] is None else round(test[-1],4)])
  bysite.append(series)
 out.append(bysite)
write(A/'weekly.json',out)
df=pd.DataFrame(details,columns='site month lag span eventRate wins use valN valError valReference valSkill testN testError testReference testSkill'.split())
df.to_csv(P/'weekly.csv',index=False,float_format='%.6f')
for k,g in df.groupby(['lag','span']):
 print(k,'allowed',g.use.sum(),len(g),'BSS',round(1-g.testError.sum()/g.testReference.sum(),5))
