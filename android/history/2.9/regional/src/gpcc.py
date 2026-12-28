"""Extract the gridded June-September gauge analysis for the study area."""
import gzip,shutil,sys,hashlib
import netCDF4 as nc,numpy as np
from pathlib import Path
def extract(g,dirs):
 name='gpcc_precipitation_analysis_monthly_'+g+'_v2025_025.nc.gz'
 p=next(d/name for d in dirs if (d/name).exists())
 url='https://opendata.dwd.de/climate_environment/GPCC/GPCC_Precipitation_Analysis_Monthly/Version_2025/025_degree/'+name
 with p.open('rb') as fh:row=hashlib.file_digest(fh,'sha256').hexdigest()+'  '+url
 tmp=dirs[0]/'dwd-extract.nc'
 try:
  with gzip.open(p,'rb') as raw,tmp.open('wb')as out:shutil.copyfileobj(raw,out,2**20)
  with nc.Dataset(tmp) as ds:
   tt=nc.num2date(ds['time'][:],ds['time'].units)
   inds=[i for i,t in enumerate(tt)if t.month in range(6,10)];dates=[tt[i].strftime('%Y-%m')for i in inds]
   assert np.allclose(ds['lat'][204:270],38.875-np.arange(66)*.25) and np.allclose(ds['lon'][960:1036],60.125+np.arange(76)*.25)
   v=ds['precip'];a=v[inds,204:270,960:1036].astype(float).filled(np.nan)
   assert 'mm'in v.units.lower() and np.nanmin(a)>=0 and np.nanmax(a)<15000
   print(g,v.units,dates[0],dates[-1],np.nanmax(a),flush=True)
   return row,dates,a
 finally:tmp.unlink(missing_ok=True)
def build(dirs):
 seq=[str(y)+'_'+str(min(y+4,2024))for y in range(1981,2025,5)]+[str(y)+'_0'+str(m) for y in [2025,2026]for m in range(6,10)]
 rows,dates,a=zip(*[extract(g,dirs)for g in seq])
 assert sum(dates,[])==[f'{y}-0{m}'for y in range(1981,2027) for m in range(6,10)]
 np.save(dirs[0]/'gpcc.npy',np.concatenate(a))
 Path('data/gpcc.sha256').write_text('\n'.join(rows)+'\n')
if __name__=='__main__':build([Path(x)for x in sys.argv[1:]])
