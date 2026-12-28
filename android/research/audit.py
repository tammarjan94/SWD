"""Independent cross-product and reversal checks on stored summaries."""
from sources import *
from scipy.stats import spearmanr
Z=json.load(open(A/'sites.json'))
r=pd.read_csv(P/'relations.csv.gz')
print('Rows of within-month rank comparisons (includes missing)',len(r))
valid=r[(r.lag==2)&(r.n>=36)].dropna()
print('2 months ahead, |development rho| >= .3')
q=valid[valid.early.abs()>=.30]
print('eligible, reversed in later years, full-period GPCP opposes ERA5',len(q),sum(q.early*q.late<0),sum(q.era*q.gpcp<0))
stats=[]; monthly=[]
for z in Z:
 i=z['site'];h=z['history'];e=np.array(h['p']).reshape(-1,12)
 g=np.array(h['gpcp']).reshape(-1,12)
 c=np.array(h.get('chirps',[])).reshape(-1,12)
 for m in range(12):
  cor=spearmanr(e[:,m],g[:,m]).statistic
  cp=spearmanr(e[:,m],c[:,m]).statistic if i==0 else None
  stats.append([i,m+1,cor,cp])
  bounds=np.quantile(e[:30,m],[1/3,2/3])
  for j in range(40,44):
   monthly.append([i,str(1981+j)+'-'+f'{m+1:02}',*bounds,g[j,m]-g[:30,m].mean(),e[j,m]-e[:30,m].mean()])
stats=pd.DataFrame(stats,columns='site month era5_gpcp_rank era5_chirps_rank'.split())
stats.to_csv(P/'satellite-months.csv',index=False,float_format='%.4f')
print('Same-calendar-month median rank correlation',stats.iloc[:,2:].median())
targets=pd.DataFrame(monthly,columns='site target lo hi gpcp_delta era_delta'.split())
print('2021–24 same sign departures',sum(targets.gpcp_delta*targets.era_delta>0),'of',len(targets))
q=pd.read_csv(P/'hindcasts.csv.gz')
z=q[(q.period=='test')&(q.months==1)&(q.variable=='p')&(q.lead<=8)].merge(targets,on=['site','target'],validate='many_to_one')
assert len(z)==len(Z)*48*8 and z.nmme_mm_delta.notna().all() and z.cfs_mm_delta.notna().all()
for k,v in {'CFSv2':z.normal+z.cfs_mm_delta,'NMME':z.normal+z.nmme_mm_delta,'TMD':z.estimate}.items():
 v=v.clip(lower=0)
 z[k]=np.where(v<z.lo,0,np.where(v>z.hi,2,1))
 z[k+'flip']=abs(z[k]-z['class'])==2
 print(k,'opposite categories',sum(z[k+'flip']),'out of',len(z))
z[z.CFSv2flip|z.NMMEflip|z.TMDflip].to_csv(P/'reversals.csv.gz',index=False,float_format='%.5f')
for name in ['CFSv2','NMME']:
 print(name,'reversals where TMD amount class correct',sum(z[name+'flip']&(z.TMD==z['class'])), 'reverse',sum(z.TMDflip&(z[name]==z['class'])))
print('Largest errors by CFSv2 with opposite rainfall category')
q=z[z.CFSv2flip & (z.gpcp_delta*z.era_delta>0)].copy()
q['error']=abs(q.actual-(q.normal+q.cfs_mm_delta).clip(lower=0))
print(q.sort_values('error',ascending=False).drop_duplicates('site').iloc[:5][['site','target','lead','actual','normal','estimate','cfs_mm_delta','nmme_mm_delta']].to_string(index=False))
for site in [0,5,10,15]:
 d=pd.read_csv(P/('era'+str(site)+'.csv.gz'),parse_dates=True,index_col=0)
 tr=pd.read_csv(P/'days.csv.gz',parse_dates=True,index_col=0)
 ph=pd.read_csv(P/'rmm.csv.gz',parse_dates=True,index_col=0).reindex(d.index)
 for m,track in [(1,'wd'),(7,'low'),(8,'low')]:
  x=(tr[track+str(site)]>0)
  pick=(d.index.month==m)
  print('Site/month',site,m,'wet day rate (system nearby / absent)',round((d.p[pick&x]>=1).mean(),3),round((d.p[pick&~x]>=1).mean(),3),'n nearby',sum(pick&x))
