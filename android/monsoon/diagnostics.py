"""Mechanism checks, separated by target month and province. Never added as future information.
A province means the equal-point average of its sample, not an area mean."""
from pathlib import Path
import pandas as pd,numpy as np,json,sys,hashlib
D=Path(__file__).resolve().parent;R=D.parent/'research';A=D.parent/'app/assets'
S=json.load((A/'sites.json').open())
months=pd.date_range('1981-01','2024-12',freq='MS')
features=pd.read_csv(D/'physical.csv',index_col=0,parse_dates=True)
rmm=pd.read_csv(R/'rmm.csv.gz',index_col=0,parse_dates=True)
olr=pd.read_csv(R/'summer-olr.csv.gz',index_col=0,parse_dates=True)
b=D/'bsiso-monthly.csv'
if len(sys.argv)>1:
 p=Path(sys.argv[1]);f=pd.read_csv(p/'bsobs',sep=r'\s+');f.index=pd.to_datetime(f.YEAR.astype(str)+'-01-01')+pd.to_timedelta(f.DAY-1,unit='D')
 assert f.index.is_unique and f.index.max()<=pd.Timestamp('2013-06-30')
 agg={}
 for phase in [1,2]:
  for part in [1,2]:
   k=f'BSISO{phase}-{part}';df=f[k].where(abs(f[k])<10)
   g=df.resample('MS');z=g.mean()
   agg[k]=z.where(g.count()==z.index.days_in_month)
 pd.DataFrame(agg).to_csv(b,float_format='%.6f')
 hashes=[]
 for k in ['bsobs','hgt.nc','uwnd.nc','vwind.nc']+[str(y)+'.asc' for y in [2014,2020,2021,2022,2023,2024,2025,2026]]:
  if k.endswith('asc'):url='https://www.ncei.noaa.gov/pub/data/cmb/ersst/v5/ascii/ersst.v5.'+k
  elif k=='bsobs':url='https://iprc.soest.hawaii.edu/users/jylee/bsiso/data/BSISO.INDEX.NORM.data'
  else:url='https://downloads.psl.noaa.gov/Datasets/ncep.reanalysis.derived/pressure/'+k.split('.')[0].replace('vwind','vwnd')+'.mon.mean.nc'
  if (p/k).exists():hashes.append([k,url,hashlib.sha256((p/k).read_bytes()).hexdigest()])
 pd.DataFrame(hashes,columns=['file','url','sha256']).to_csv(D/'reference-files.csv',index=False)
bs=pd.read_csv(b,index_col=0,parse_dates=True)
features=features.join(bs).join(olr.northward.resample('MS').sum(min_count=27))
for k in ['x','y','amp']:
 g=rmm[k].resample('MS');q=g.mean()
 features['RMM_'+k]=q.where(g.count()==q.index.days_in_month)
features=features.shift(2)
factors='nino ao dmi Arabian BaySST IO gradient seaContrast HeatLow Trough MonsoonPressureGradient ZonalTrough SomaliVector NorthFlow Moisture ArabianEast shear Tibet200 WNP500 Soil Snow OLR RMM_x RMM_y RMM_amp northward BSISO1-1 BSISO1-2 BSISO2-1 BSISO2-2'.split()
def rho(x,y,good):
 a=(x[good].notna()&y[good].notna());u=x[good][a];v=y[good][a]
 return len(u),float(u.rank().corr(v.rank())) if len(u)>=8 and u.nunique()>1 and v.nunique()>1 else np.nan
rows=[]
for j,region in enumerate(['Sindh','Punjab','KP','Balochistan']):
 sites=[s for s in S if s['site']//5==j]
 for m in range(6,10):
  def signal(k):
   vals=[]
   for site in sites:
    v=np.array(site['history'][k][m-1::12])
    vals.append((v-v[:30].mean())/max(v[:30].std(),.1))
   return pd.Series(np.mean(vals,axis=0),index=months[months.month==m])
  grid=signal('p');wide=signal('gpcp')
  ix=grid.index.year
  for k in factors:
   x=features[k].loc[grid.index]
   (n,r),(a,u),(c,v),(d,w),(e,t)=[rho(x,z,mask)for z,mask in [(grid,ix<=2010),(grid,(ix>=2011)&(ix<=2020)),(wide,ix<=2010),(wide,(ix>=2011)&(ix<=2020)),(grid,ix<=2020)]]
   flag='insufficient' if not np.isfinite([r,u,v,w]).all() else ('same direction' if min(r,u,v,w)>.1 or max(r,u,v,w)<-.1 else 'weak or unstable')
   rows.append([region,m,k,n,r,a,u,c,v,d,w,e,t,flag])
df=pd.DataFrame(rows,columns='region target_month lag2_input n1 early n2 late g1 gpcp_early g2 gpcp_late n_all pooled_rho stability'.split())
df.to_csv(D/'drivers-by-month.csv',index=False,float_format='%.5f');print(df.stability.value_counts())
print(df.query('stability=="same direction"').groupby('lag2_input').size())
print('BSISO full months',bs['BSISO1-1'].count(),bs['BSISO1-1'].last_valid_index())
