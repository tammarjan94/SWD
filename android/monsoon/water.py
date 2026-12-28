"""Gauge-adjusted satellite estimates. Product clocks stay separate."""
from pathlib import Path
import json,sys,datetime as dt,numpy as np,pandas as pd,netCDF4 as nc,hashlib
from noaa import url,dates
D=Path(__file__).resolve().parent
b=Path(sys.argv[1])
pts=json.load((D.parent/'app/assets/sites.json').open())
c=[];files=[]
for day in sorted(dates):
 p=b/'cmorph'/(str(day)+'.nc')
 if not p.is_file():continue
 files.append([day,'CMORPH',url(day),hashlib.sha256(p.read_bytes()).hexdigest()])
 with nc.Dataset(p) as f:
  t=f['time_bounds'][0].data
  assert t[1]-t[0]==86399 and t[0]==dt.datetime.combine(day,dt.time.min,tzinfo=dt.timezone.utc).timestamp()
  assert f['cmorph'].units=='mm/day'
  y,x=f['lat'][:].data,f['lon'][:].data
  grid=f['cmorph'][0,332:392,240:312].astype(float).filled(np.nan)
  for pt in pts:
   la,lo=pt['lat'],pt['lon']
   i,j=np.argmin(abs(y-la)),np.argmin(abs(x-lo))
   assert abs(y[i]-la)<=.1251 and abs(x[j]-lo)<=.1251
   v=grid[i-332,j-240];assert np.isnan(v) or v>=0
   c.append([pt['site'],day,day.isoformat()[:7],y[i],x[j],v])
df=pd.DataFrame(c,columns=['site','utc_day','target','grid_lat','grid_lon','cmorph_mm'])
df.to_csv(D/'cmorph-daily.csv.gz',index=False,float_format='%.5f')
print('CMORPH',len(df),df.cmorph_mm.describe(),flush=True)
rows=[]
for p in sorted((b/'chirps').glob('*.json')):
 ym=p.stem.replace('.','-'); obj=json.loads(p.read_text())
 files.append([ym,'CHIRPS3 window',obj['url'],obj['window_sha256']])
 for k,v in obj['samples'].items():
  rows.append((int(k),ym,*v))
df=pd.DataFrame(rows,columns=['site','target','chirps3_mm','patch_mm','pixels'])
df.to_csv(D/'chirps3.csv.gz',index=False,float_format='%.7f')
print('CHIRPS3',df.describe(),flush=True)
pd.DataFrame(files,columns=['time','source','url','sha256']).to_csv(D/'monthly-sources.csv',index=False)
