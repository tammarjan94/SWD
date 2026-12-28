"""Extract validated NOAA CPC forecast anomalies. No outcomes enter the grids."""
from pathlib import Path
import calendar,sys,hashlib,json,re
from datetime import datetime
import numpy as np
from scipy.io import netcdf_file
here=Path(__file__).resolve().parent
root=here.parents[1]; out=root/'results/experts'
boxes=dict(Sindh=[24,28,67,71],Punjab=[29,33,71,75],KP=[32,36,70,74],Balochistan=[25,31,62,67],
 north=[30,36,65,77],south=[23,29,65,76],sea=[14,23,57,71],bay=[10,21,83,93],gujarat=[20,24,69,74],rajasthan=[24,28,72,77])
groups={'NCEP':['CFSv2'],'Canada':['CMC1','CMC2','CanCM4i','GEM_NEMO','GEM5_NEMO','GEM5.2_NEMO','CanESM5'],
 'GFDL':['GFDL','GFDL_FLOR','GFDL_SPEAR'],'NASA':['NASA_GEOS5v2'],'NCAR':['NCAR_CCSM4','NCAR_CESM1'],'aggregate':['NMME']}
lookup={m:g for g,v in groups.items()for m in v}
def check(q,msg):
 if not q: raise ValueError(msg)
def sample(z,p):
 x,y=p['lon'],90-p['lat'];i,j=int(y),int(x);v,u=y-i,x-j
 a=z[i:i+2,j:j+2]
 return float((1-v)*((1-u)*a[0,0]+u*a[0,1])+v*((1-u)*a[1,0]+u*a[1,1]))
def field(path,ym,sites,seasonal=()):
 m=path.name.split('.prate.')[0]
 check(m in lookup and path.name==f'{m}.prate.{ym}.ENSMEAN.anom.nc','Unknown model, issue or field')
 yr,mo=int(ym[:4]),int(ym[-2:]);ref=(yr-1960)*12+mo-1
 check(yr>=2019 and mo in [5,6,7,8],'Issue outside allowed months')
 with netcdf_file(path,'r',mmap=False)as src:
  v=src.variables;f=v['fcst']; d=datetime.strptime(src.creation_date.decode().strip(),'%a %b %d %H:%M:%S %Y')
  check(d.strftime('%Y%m')==ym and v['initial_time'][0]==ref,'Incorrect issue date')
  leads=4 if seasonal and mo==5 else 1
  check(np.array_equal(v['target'][:leads+1],np.arange(ref,ref+leads+1)),'Incorrect lead dates')
  check(f'{m} prate {ym} ensemble mean anomaly'==f.long_name.decode().strip()and f.units==b'mm/s','Unexpected variable or rate')
  check(np.array_equal(v['lat'][:],np.arange(90,-91,-1)) and np.array_equal(v['lon'][:],np.arange(360)) and f.shape[1:]==(181,360),'Unexpected grid')
  a=f[1:leads+1].astype(float);u=a[:,52:82,55:96]
  check(np.isfinite(u).all() and np.max(abs(u))<.001 and np.all(np.max(abs(u),axis=(1,2))>1e-9),'Invalid or blank grid in study region')
  for i in range(leads):a[i]*=86400*calendar.monthrange(yr,mo+i+1)[1]
  z=a[0]
  res={'date':d.date().isoformat(),'group':lookup[m],'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),
       'point':{str(p['site']):sample(z,p)for p in sites},
       'area':{k:float(z[90-n:91-s,w:e+1].mean()) for k,(s,n,w,e)in boxes.items()}}
  if leads==4:
   z=a.sum(axis=0);res['season']=[sample(z,p)for p in seasonal]
  return res
def extract(lists,dirs):
 sites=json.loads((root/'app/assets/sites.json').read_text())
 people=json.loads((here/'outlook2024.json').read_text())['sites'];series={};files=[]
 for y in range(2019,2027):
  for m in range(5,9):
   ym=f'{y}{m:02d}';key=f'{y}-{m+1:02d}';row={}
   idx=(lists/ym).read_text()
   products=sorted(re.findall(r'href="([\w.-]+)\.prate\.'+ym+r'\.ENSMEAN\.anom\.nc"',idx))
   assert 'NMME' in products and len(products)==len(set(products)) and len(products)>=5
   for name in products:
    fn=f'{name}.prate.{ym}.ENSMEAN.anom.nc'
    path=next(d/fn for d in dirs if (d/fn).is_file())
    row[name]=field(path,ym,sites,people if y>=2021 else ())
    files.append(row[name]['sha256']+'  https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+ym+'0800/'+fn)
   assert len(set(s['group'] for s in row.values())-{'aggregate'})>=4
   if m==5 and y==2024:assert all(s['date']<='2024-05-25'for s in row.values())
   series[key]=row
 assert len(series)==32
 print('Validated',len(files),'grids over',len(series),'issues, individual model fields',len(files)-len(series))
 print('Creation dates of the May 2024 forecasts',set(r['date']for r in series['2024-06'].values()))
 (here/'forecast.json').write_text(json.dumps(series,separators=(',',':'),allow_nan=False))
 (here/'forecast.sha256').write_text('\n'.join(files)+'\n')
if __name__=='__main__':extract(Path(sys.argv[1]),[Path(d)for d in sys.argv[2:]])
