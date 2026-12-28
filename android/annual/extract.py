"""Extract annual NMME guidance and references on the same district areas as TMD 2.9.2.
Run each product separately. Archive dry-season gaps are never filled with zero.
"""
import numpy as np,calendar,hashlib,datetime as dt,gzip,shutil,json,tempfile,sys
from scipy.io import netcdf_file
import netCDF4 as nc
from pathlib import Path
D=Path(__file__).resolve().parent/'data';F=sys.argv[1];dirs=list(map(Path,sys.argv[2:]))
load=lambda name: json.loads((D/(name+'.json')).read_text())
def get(f):return next(d/f for d in dirs if (d/f).is_file())
def save(name,v):(D/(name+'.json')).write_text(json.dumps(v,separators=(',',':'),allow_nan=False))
W=np.load(D/'weights.npz');R=load('regions');boxes=load('boxes');ocean=load('ocean');src={}
def add(p,u):
 with p.open('rb')as f:src[u]=hashlib.file_digest(f,'sha256').hexdigest()
from functools import lru_cache
@lru_cache(None)
def weights(key):
 w=W[key];s=w.sum(0)>0
 return s,w[:,s]
def area(field,key='noaa'):
 s,w=weights(key)
 v=np.asarray(field,dtype=float).ravel()[s];ok=np.isfinite(v)&(np.abs(v)<15000)
 if key!='noaa':ok&=v>=0
 c=w[:,ok].sum(1);assert np.min(c/w.sum(1))>.8
 if key=='noaa':assert ok.all() and max(abs(v))<2500
 z=w[:,ok]@v[ok]/c;assert np.isfinite(z).all()
 return z.round(7).tolist()
def box(g,k,water=False):
 if water:
  idx=np.array(ocean[k]);v=g.ravel()[idx];lats=90-idx//360;assert np.max(abs(v))<20
  return round(float(np.average(v,weights=np.cos(np.deg2rad(lats)))),4)
 s,n,w,e=boxes[k];a=g[90-n:91-s,w:e+1];assert np.isfinite(a).all()and np.max(abs(a))<2000
 return round(float(np.average(np.mean(a,axis=1),weights=np.cos(np.deg2rad(np.arange(n,s-1,-1))))),4)
def read(key,var,model='NMME'):
 name=model+'.'+var+'.'+key+'.ENSMEAN.anom.nc'
 p=get(name);add(p,'https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+key+'0800/'+name)
 with netcdf_file(p,mmap=False) as ds:
  date=dt.datetime.strptime(ds.creation_date.decode(),'%a %b %d %H:%M:%S %Y').date()
  x=ds.variables;f=x['fcst'];ref=(date.year-1960)*12+date.month-1
  assert date.strftime('%Y%m')==key and x['initial_time'][0]==ref and np.array_equal(x['target'][:9],np.arange(ref,ref+9))
  assert np.array_equal(x['lat'][:],np.arange(90,-91,-1)) and np.array_equal(x['lon'][:],np.arange(360))
  assert f.units==({'prate':b'mm/s','z200':b'm'}.get(var,b'K')) and f.long_name.decode().strip()==model+' '+var+' '+key+' ensemble mean anomaly'
  return date.isoformat(),f[:].astype(float)
def cpc():
 out={}
 for y in range(2018,2027):
  for m in range(1,13):
   if(y,m)<(2018,12)or((y,m)>(2026,8)and m!=12):continue
   key=f'{y}{m:02}';date,P=read(key,'prate');out[key]={'date':date,'months':{}}
   if key=='202612':
    extra={v:read(key,v)[1]for v in ['tmp2m','tmpsfc','z200']}
    models={k:read(key,'prate',k)[1]for k in ['CFSv2','CanESM5','GEM5.2_NEMO','NCAR_CCSM4','NCAR_CESM1']}
    assert (P[9:,52:68,61:78]==0).all()
   for j in (range(1,9) if m==12 else [1]):
    month=(m+j-1)%12+1;factor=86400*calendar.monthrange(y+int(m==12),month)[1]
    a=P[j]*factor
    assert .001<np.max(abs(a[52:68,61:78]))<2500
    rec={'r':area(a)};out[key]['months'][month]=rec
    if key=='202612':
     s=extra['tmpsfc'][j];z=extra['z200'][j]
     rec.update(t=area(extra['tmp2m'][j]),marine={b:box(s,b,True)for b in ocean},west=box(z,'Zwest'),east=box(z,'Zeast'),models={b:area(g[j]*factor)for b,g in models.items()})
 print(len(out),'issues',sum(len(q['months']) for q in out.values()),'month leads',out['202612']['date'])
 save('predictors',out)
def refs(k):
 old=load('summer')[k]
 obs={f'{y}-{m:02}':old[4*(y-1981)+m-6]for y in range(1981,2027)for m in [6,7,8,9]}
 years=[*range(1981,2011),*range(2019,2027)]
 targets=[f'{y}-{m:02}'for y in years for m in (1,2,3,4,5,10,11,12)if(y,m)<=(2026,9)]
 if k=='GPCC':
  keys=[str(y)+'_'+str(min(y+4,2024))for y in range(1981,2025,5)]+[m.replace('-','_')for m in targets if m[:4]>='2025']
  for key in keys:
   p=get('gpcc_precipitation_analysis_monthly_'+key+'_v2025_025.nc.gz');add(p,'https://opendata.dwd.de/climate_environment/GPCC/GPCC_Precipitation_Analysis_Monthly/Version_2025/025_degree/'+p.name)
   with tempfile.TemporaryDirectory()as work:
    path=Path(work)/'gp.nc'
    with gzip.open(p,'rb')as f,path.open('wb')as t:shutil.copyfileobj(f,t,2**20)
    with nc.Dataset(path)as ds:
     dates=nc.num2date(ds['time'][:],ds['time'].units)
     assert np.allclose(ds['lat'][204:270],38.875-np.arange(66)*.25)and np.allclose(ds['lon'][960:1036],60.125+np.arange(76)*.25)
     assert 'mm'in ds['precip'].units.lower()
     for d,a in zip(dates,ds['precip'][:,204:270,960:1036].astype(float).filled(np.nan)):
      name=d.strftime('%Y-%m');ref=area(a,'gpcc')
      if name in obs:assert np.allclose(obs[name],ref,atol=1e-6)
      obs[name]=ref
   print(key,len(obs),flush=True)
 elif k=='GPCP':
  p=get('precip.mon.mean.nc');add(p,'https://downloads.psl.noaa.gov/Datasets/gpcp/precip.mon.mean.nc')
  with nc.Dataset(p)as ds:
   assert np.allclose(ds['lat'][:],np.arange(-88.75,90,2.5)) and np.allclose(ds['lon'][:],np.arange(1.25,360,2.5))and ds['precip'].units=='mm/day'
   for i,d in enumerate(nc.num2date(ds['time'][:],ds['time'].units)):
    name=d.strftime('%Y-%m')
    if name in targets:obs[name]=area(ds['precip'][i].astype(float).filled(np.nan)*calendar.monthrange(d.year,d.month)[1],'gpcp')
 elif k=='CHIRPS':
  for name in targets:
   p=get('slices/'+name.replace('-','')+'.npy');add(p,'slices/'+p.name);obs[name]=area(np.load(p),'chirps')
 assert not set(targets)-set(obs)
 save(k,obs);print(k,len(obs))
if F=='CPC':cpc()
else:refs(F)
(D/(F+'.sha256')).write_text(''.join(v+'  '+u+'\n'for u,v in src.items()))
