"""Model-mean rainfall departures and independent comparison using the previous 2.9.1 design."""
import calendar,sys,json,datetime,hashlib,re
from pathlib import Path
import numpy as np
from scipy.io import netcdf_file
sys.path.insert(0,str(Path('../research/experts').resolve()))
from grids import lookup,boxes,here
work,*others=map(Path,sys.argv[1:])
def save(k,v):Path('data/'+k+'.json').write_text(json.dumps(v,separators=(',',':'),allow_nan=False)+'\n')
def load(k):return json.loads(Path('data/'+k+'.json').read_text())
R=load('regions');Q=load('guidance')
rows={};meta=[];allseries={}
for ym,z in Q.items():
 dec=ym.endswith('12')
 page=Path('data/archive')/('dec'+ym[:4])if dec else here/'index'/ym
 model=sorted(set(re.findall(r'href="([\w.-]+)\.prate\.'+ym+r'\.ENSMEAN\.anom\.nc"',page.read_text()))-{'NMME'})
 assert len(model)>=4
 allseries[ym]={};series=allseries[ym]
 for m in model:
  file=m+'.prate.'+ym+'.ENSMEAN.anom.nc'
  path=next(d/file for d in [work/'multi',work]+others if (d/file).is_file())
  meta.append(hashlib.sha256(path.read_bytes()).hexdigest()+'  https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+ym+'0800/'+file)
  with netcdf_file(path,mmap=False)as ds:
   dt=datetime.datetime.strptime(ds.creation_date.decode(),'%a %b %d %H:%M:%S %Y').date()
   X=ds.variables;f=X['fcst'];ref=(dt.year-1960)*12+dt.month-1
   assert dt.strftime('%Y%m')==ym and X['initial_time'][0]==ref and np.array_equal(X['target'][:9],np.arange(ref,ref+9))
   assert np.array_equal(X['lat'][:],np.arange(90,-91,-1)) and np.array_equal(X['lon'][:],np.arange(360))
   assert f.units==b'mm/s' and f.long_name.decode().strip()==m+' prate '+ym+' ensemble mean anomaly'
   series[m]=dict(date=dt.isoformat(),group=lookup[m],values={})
   for mon in map(int,z['fc']):
    j=mon if dec else mon-dt.month
    a=f[j].astype('float64')*86400*calendar.monthrange(dt.year+int(dec),mon)[1]
    assert .00001<np.abs(a[52:82,55:96]).max()<2200,(ym,m,mon)
    g=a.ravel()
    values=[round(float(sum(g[k]*w for k,w in r['weights'])),6) for r in R]
    series[m]['values'][mon]=values
    if not dec and j==1:
     key=ym[:4]+'-0'+str(mon)
     rows.setdefault(key,{})[m]=dict(group=lookup[m],date=dt.isoformat(),point={str(i):v for i,v in enumerate(values)},area={k:float(a[90-n:91-s,w:e+1].mean())for k,(s,n,w,e)in boxes.items()})
 print(ym,len(series),len({r['group']for r in series.values()}),flush=True)
save('spread',allseries);save('member-monthly',rows)
Path('data/members.sha256').write_text('\n'.join(meta)+'\n')
