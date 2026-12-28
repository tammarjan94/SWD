"""Past issues, previous-calendar-month lead, operational precipitation fields. Excludes current-month fields."""
from pathlib import Path
import numpy as np,pandas as pd,json,hashlib,netCDF4 as nc,eccodes as ec,calendar,sys
D=Path(__file__).resolve().parent
R=D.parent/'research'
src=Path(sys.argv[1])
sites=json.loads((D.parent/'app/assets/sites.json').read_text())
regions={'arabian':(14,23,57,71),'bay':(10,21,83,93),'corridor':(21,27,73,85),'sindh':(24,28,67,71),'north':(29,35,69,75),'pak':(24,35,62,75),'equator':(-4,4,67,90),'wpat':(12,24,115,137),'thar':(24,29,70,76),'west':(24,32,57,65),'central':(17,24,74,85),'foothills':(27,30,75,88)}
def field(p,ym,days):
 if p.suffix=='.nc':
  with nc.Dataset(p) as f:
   if 'fcst' not in f.variables:return None
   assert int(f['target'][1])==(int(ym[:4])-1960)*12+int(ym[4:])
   assert f['fcst'].units=='mm/s' and f['lat'][0]==90 and f['lon'][0]==0
   a=f['fcst'][1].astype(float).filled(np.nan)*86400*days
   return a if np.isfinite(a).all() and np.max(abs(a))>0 else None
 with p.open('rb') as data:
  while g:=ec.codes_grib_new_from_file(data):
   try:
    get=lambda k:ec.codes_get(g,k)
    if get('P1')!=1:continue
    assert get('Ni')==360 and get('Nj')==181 and get('latitudeOfFirstGridPointInDegrees')==90 and get('longitudeOfFirstGridPointInDegrees')==0
    assert get('indicatorOfUnitOfTimeRange')==3 and str(get('dataDate'))[:6]==ym and get('P2')==2 and get('shortName')=='prate'
    a=ec.codes_get_values(g).reshape(181,360)
    if not np.max(abs(a)) or get('numberOfMissing'):return None
    return a*86400*days
   finally:ec.codes_release(g)
rows=[];files=[]
for year in range(2011,2025):
 for mo in range(6,10):
  ym=f'{year}{mo-1:02}';target=f'{year}-{mo:02}'
  for label,m in [('NMME','ENSMEAN'),('CFSv2','CFSv2')]:
   file=(label+'.prate.'+ym+'.ENSMEAN.anom.nc' if year>=2020 else f'prate.{ym}0800.{m}.ensmean.anom.1x1.grb')
   p=src/file
   if not p.exists():continue
   z=field(p,ym,calendar.monthrange(year,mo)[1])
   if z is None:continue
   link=f'https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/{ym}0800/{file}'
   files.append([file,link,hashlib.sha256(p.read_bytes()).hexdigest()])
   areas={k:z[90-n:91-s,w:e+1].mean() for k,(s,n,w,e) in regions.items()}
   for pt in sites:
    i,j=[int(np.ceil(x-.5))for x in [90-pt['lat'],pt['lon']]]
    rows.append(dict(target=target,model=label,site=pt['site'],local=z[i,j],window=z[i-1:i+2,j-1:j+2].mean(),**areas))
df=pd.DataFrame(rows)
orig=pd.concat([pd.read_csv(R/(s+'nmme.csv.gz'))for s in ('','early-')]).query('lead==1')
cmp=df.merge(orig,on=['target','model','site'],validate='1:1')
print(len(cmp),len(df),(cmp.local-cmp.anomaly).abs().max())
assert len(df)==len(cmp) and (cmp.local-cmp.anomaly).abs().max()<.00051
df.to_csv(D/'cpc1.csv.gz',index=False,float_format='%.7f')
pd.DataFrame(files,columns=['file','url','sha256']).to_csv(D/'cpc-files.csv',index=False)
