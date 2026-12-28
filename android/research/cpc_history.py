"""Optional rebuild of the 2011–19 US CPC archive. Run from the directory with raw/."""
from pathlib import Path
import numpy as np,pandas as pd, eccodes as ec,netCDF4 as nc,hashlib
P=Path(__file__).resolve().parent
s=pd.read_csv(P/'regions.csv',header=None,names=['name','lat','lon'])
ii=(90-s.lat).round().astype(int).values;jj=s.lon.round().astype(int).values
tables=[];manifest=[]
for f in sorted(Path('raw').glob('prate.*.1x1.grb')):
 _,run,model,*_=f.name.split('.')
 if model not in ('CFSv2','ENSMEAN'):continue
 model='NMME' if model=='ENSMEAN' else model
 init=pd.Timestamp(run[:4]+'-'+run[4:6]+'-01')
 if init.year>=2020:continue
 manifest.append([f.name,hashlib.sha256(f.read_bytes()).hexdigest(),'https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+run+'/'+f.name])
 with f.open('rb') as stream:
  while g:=ec.codes_grib_new_from_file(stream):
   try:
    get=lambda k: ec.codes_get(g,k)
    assert get('Ni')==360 and get('Nj')==181 and get('latitudeOfFirstGridPointInDegrees')==90 and get('longitudeOfFirstGridPointInDegrees')==0
    assert get('shortName')=='prate' and get('indicatorOfUnitOfTimeRange')==3 and str(get('dataDate'))[:6]==run[:6]
    lead=get('P1')
    if lead==0:continue # current month is excluded
    assert get('P2')==lead+1 and 1<=lead<=12
    grid=ec.codes_get_values(g).reshape(181,360)
    if not np.max(abs(grid)) or get('numberOfMissing')!=0: continue
    t=init+pd.DateOffset(months=lead)
    for a,x in enumerate(grid[ii,jj]*86400*t.days_in_month):
     tables.append([model,run[:6],str(t)[:7],a,lead,round(x,3)])
   finally:ec.codes_release(g)
z=pd.DataFrame(tables,columns=['model','init','target','site','lead','anomaly'])
assert not z.duplicated(subset=['model','init','site','lead']).any() and z.anomaly.abs().max()<1000
# Check historical GRIB lead, units and orientation against overlapping netCDF.
res=[]
for name,run in z[['model','init']].drop_duplicates().values:
 f=Path(f'raw/{name}.prate.{run}.ENSMEAN.anom.nc')
 if not f.exists(): continue
 with nc.Dataset(f) as n:
  if 'fcst' not in n.variables or n['fcst'].units!='mm/s':continue
  manifest.append([f.name,hashlib.sha256(f.read_bytes()).hexdigest(),'https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+run+'0800/'+f.name])
  assert int(n['target'][0])==(int(run[:4])-1960)*12+int(run[4:])-1
  grids=n['fcst'][:]
  for l,a in z[(z.model==name)&(z.init==run)].groupby('lead'):
   if l>=len(grids):continue
   target=pd.Timestamp(a.target.iloc[0]+'-01')
   other=np.array(grids[l])[ii,jj]*86400*target.days_in_month
   res.extend([(name,run,l,j,orig,x) for j,(orig,x) in enumerate(zip(a.anomaly,other))])
h=pd.DataFrame(res,columns=['model','init','lead','site','grib','nc'])
h.to_csv(P/'grib-match.csv.gz',index=False,float_format='%.4f')
for name,b in h.groupby('model'):
 print(name,len(b),b.grib.corr(b.nc),abs(b.grib-b.nc).quantile([.5,.95,1]))
print(z.groupby('model').size())
print(z.groupby(['model','lead']).size())
pd.DataFrame(manifest).to_csv(P/'grib-sources.tsv',sep='\t',header=False,index=False)
z.to_csv(P/'early-nmme.csv.gz',index=False)
