"""Read the first two dated CPC fields. Keep compact samples so replay works offline."""
from pathlib import Path
from calendar import monthrange
from datetime import datetime
import json,sys,subprocess,hashlib
import numpy as np
from scipy.io import netcdf_file
here=Path(__file__).resolve().parent
sites=json.loads((here.parent/'app/assets/sites.json').read_text())
areas=json.loads(subprocess.check_output(['node','-p',"JSON.stringify(require('./domains.js'))"],cwd=here))
def points(a):
    if not np.isfinite(a[52:96,57:96]).all() or np.max(np.abs(a[52:96,57:96]))>5000: raise ValueError('unavailable grid')
    v=[None]*20
    for s in sites:
        j=int(np.ceil(s['lon']-.5))
        i=int(np.ceil(90-s['lat']-.5))
        v[s['site']]=a[i,j]
    def mean(s,n,w,e):return a[90-n:91-s,w:e+1].mean()
    return {'local':v,'box':{k:mean(*b) for k,b in areas.items()}}
def sea(raw,y,m):
    a=np.fromstring((raw/f'{y}.asc').read_text(),sep=' ').reshape(-1,180,89)[m-2]
    def mean(s,n,w,e):
        z=a[w//2:e//2+1,-(-s//2)+44:n//2+45]; return np.mean(z[z!=-9999])/100
    return [mean(15,24,58,72),mean(10,20,82,94),mean(-20,20,40,110),mean(-10,10,50,70)-mean(-10,0,90,110)]
def sample(raw):
    rows={}
    for y in range(2018,2027):
        for m in (5,6,7,8):
            ym=f'{y}{m:02d}'; row={'issue':f'{y}-{m:02d}','sea':sea(raw,y,m),'sha256':{}}
            for model,var in [('NMME','prate'),('NMME','tmp2m'),('CFSv2','prate')]:
                path=raw/f'{model}.{var}.{ym}.ENSMEAN.anom.nc'
                if not path.exists():raise FileNotFoundError(path)
                with netcdf_file(path,'r',mmap=False) as z:
                    v=z.variables
                    assert datetime.strptime(z.creation_date.decode(),"%a %b %d %H:%M:%S %Y").strftime("%Y%m")==ym
                    n=(y-1960)*12+m-1
                    assert v['initial_time'][0]==n and (v['target'][:2]==[n,n+1]).all()
                    assert (v['lon'][:]==np.arange(360)).all() and (v['lat'][:]==np.arange(90,-91,-1)).all()
                    assert f'{model} {var} {ym}' in v['fcst'].long_name.decode()
                    assert v['fcst'].units in ((b'mm/s', b'mm/d') if var=='prate' else (b'K',))
                    row[model+var]=[points(v['fcst'][j].astype(float)*((86400 if v['fcst'].units==b'mm/s' else 1)*monthrange(y,m+j)[1] if var=='prate' else 1)) for j in [0,1]]
                row['sha256'][path.name]=hashlib.sha256(path.read_bytes()).hexdigest()
            rows[f'{y}-{m+1:02d}']=row
    return rows
if __name__=='__main__':
    rows=sample(Path(sys.argv[1]))
    print({k:sum(k in r for r in rows.values()) for k in ('NMMEprate','NMMEtmp2m','CFSv2prate')})
    (here/'fields.json').write_text(json.dumps(rows,allow_nan=False,separators=(',',':')))
