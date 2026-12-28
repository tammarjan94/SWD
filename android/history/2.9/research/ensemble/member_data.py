"""Limited archive pilot, separate from C3S. Extract CFSv2 monthly precipitation departures."""
from probability_data import sample,getranges,sites
from pathlib import Path
import json,datetime,hashlib,calendar,concurrent.futures,sys,time,subprocess
import numpy as np
from scipy.io import netcdf_file
members=[1,6,11,16,17,22,27,32]
here=Path(__file__).resolve().parent
def url(y,m,i=None):
    key=f'{y}{m:02d}'
    root=f'https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/CFSv2/{key}0800/'
    return root+(f'CFSv2.prate.{key}.anom.nc' if i is None else f'prate.{key}0100.{i:02d}.CFSv2.anom.avrg.1x1.grb')
def download(cache,y,m,i):
    a=url(y,m,i);path=cache/a.split('/')[-1]
    if path.is_file():return path
    tmp=path.with_suffix('.part')
    assert i in members
    subprocess.run(['curl','-fsSL','--max-time','30','-r','0-268999',a,'-o',str(tmp)],check=True,capture_output=True)
    assert tmp.stat().st_size>=170000
    tmp.replace(path)
    return path
def build(cache):
    cache.mkdir(parents=True,exist_ok=True)
    def run(task):
        for t in range(3):
            try:
                download(cache,*task)
                return 1
            except Exception as e:
                if t==2:print('Missing',task,str(e)[:150],flush=True)
                time.sleep(1+t)
        return 0
    tasks=[(y,m,i) for y in range(2012,2018) for m in range(5,9) for i in members]
    tasks+=[(2018,5,i) for i in members]
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        print('Files downloaded',sum(pool.map(run,tasks)),len(tasks))
if __name__=='__main__' and sys.argv[1]=='fetch':build(Path(sys.argv[2]))

# Read all available members in the modern archive. The number differs by month.
def all_nc(cache,y,m):
    u=url(y,m)
    path=cache/u.split('/')[-1]
    if path.is_file():return path
    tmp=path.with_suffix('.partial')
    n,r=getranges(u,[(0,8191)])
    assert n<=77000000
    with tmp.open('wb') as f:
        f.write(r[0,8191]);f.truncate(n)
    with netcdf_file(tmp,'r',mmap=True) as d:
        coord=d.variables['target'][:2].copy()
        ref=(y-1960)*12+m-1
        assert d.variables['initial_time'][0]==ref and list(coord)==[ref,ref+1]
        assert d.variables['fcst'].shape[1:]==(9,181,360)
        count=d.dimensions['ensmem']
        off=d.variables['fcst'].data.ctypes.data-d._mm_buf.ctypes.data
    ranges=[]
    for j in range(count):
        start=off+(j*9+1)*181*360*4
        ranges.append((start+52*1440,start+69*1440-1))
    with tmp.open('r+b') as f:
        for k in range(0,count,12):
            sub=ranges[k:k+12]
            size,chunks=getranges(u,sub)
            assert size==n
            for (a,b),chunk in chunks.items():f.seek(a);f.write(chunk)
    tmp.replace(path)
    return path
def get_all(cache):
    cache.mkdir(exist_ok=True,parents=True)
    def work(x):
        for j in range(3):
            try:all_nc(cache,*x);return 1
            except Exception as e:
                if j==2:print('Missing',x,str(e)[:140],flush=True)
                time.sleep(j+1)
        return 0
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        print('CFSv2 complete NetCDF',sum(pool.map(work,[(y,m) for y in range(2018,2027) for m in range(5,9)])))
if __name__=='__main__' and sys.argv[1]=='full':get_all(Path(sys.argv[2]))

def nc_sample(path,y,m):
    with netcdf_file(path,'r',mmap=True) as d:
        valid=(y-1960)*12+m-1
        assert d.variables['initial_time'][0]==valid and list(d.variables['target'][:2])==[valid,valid+1]
        assert d.variables['fcst'].units==b'mm/s' and 'CFSv2 prate' in d.variables['fcst'].long_name.decode()
        assert np.array_equal(d.variables['lat'][:],np.arange(90,-91,-1)) and np.array_equal(d.variables['lon'][:],np.arange(360))
        a=d.variables['fcst'][:,1,:,:].copy()
        creation=datetime.datetime.strptime(d.creation_date.decode().strip(),'%a %b %d %H:%M:%S %Y')
        assert creation.year==y and creation.month==m
        assert np.isfinite(a[:,52:69,56:80]).all() and np.max(np.abs(a[:,52:69,56:80]))<.1
        assert len(a)==len(np.unique(d.variables['ensmem'][:]))
        return a,creation.isoformat()
def grib_sample(path,y,m):
    import eccodes as e
    with path.open('rb') as f:
        field=e.codes_grib_new_from_file(f)
        try:
            expected=dict(dataDate=y*10000+m*100+1,unitOfTimeRange=3,P1=1,P2=2,timeRangeIndicator=3,
                shortName='prate',units='kg m**-2 s**-1',Ni=360,Nj=181,latitudeOfFirstGridPointInDegrees=90.,
                longitudeOfFirstGridPointInDegrees=0.,iScansNegatively=0,jScansPositively=0,numberOfMissing=0)
            for k,v in expected.items():assert e.codes_get(field,k)==v,(path.name,k,e.codes_get(field,k),v)
            b=e.codes_get_array(field,'values').reshape(181,360)
            assert np.all(np.isfinite(b)) and np.max(np.abs(b))<.1
            return b
        finally:e.codes_release(field)
def extract(cache,nc,raw):
    overlap=[]
    a,dt=nc_sample(nc/url(2018,5).split('/')[-1],2018,5)
    for j in members:
        b=grib_sample(cache/url(2018,5,j).split('/')[-1],2018,5)
        scores=np.corrcoef(np.vstack([b[52:69,56:80].ravel(),a[:,52:69,56:80].reshape(len(a),-1)]))[0,1:]
        overlap.append((j,int(scores.argmax()+1),float(scores.max())))
    print('2018-05 overlap, legacy vs closest NetCDF pattern (member ordering differs, no identity assumed)',overlap)
    print('2018-05 mean labels mm/d vs member mm/s. Comparing unscaled values and using member units.')
    allrows={};counts=[];maxerr=0
    for y in range(2012,2027):
        for m in range(5,9):
            init=f'{y}{m:02d}';scale=86400*calendar.monthrange(y,m+1)[1]
            if y<2018:
                urls=[url(y,m,i) for i in members]
                a=np.stack([grib_sample(cache/u.split('/')[-1],y,m) for u in urls])
                created=None;err=None
            else:
                urls=[url(y,m)]
                a,created=nc_sample(nc/urls[0].split('/')[-1],y,m)
                meanfile=raw/f'CFSv2.prate.{init}.ENSMEAN.anom.nc'
                with netcdf_file(meanfile,'r',mmap=False) as d:
                    expected_unit=b'mm/d' if init=='201805' else b'mm/s'
                    # May 2018 mean is labelled mm/d. Its numbers equal the mean in raw
                    # mm/s and are checked before scaling. Do not change frozen 2.9 inputs.
                    assert d.variables['fcst'].units==expected_unit
                    ref=d.variables['fcst'][1,52:69,56:80].copy()
                err=float(np.max(np.abs(ref-a[:,52:69,56:80].mean(0))))*scale
                assert err<.002,(init,err)
                maxerr=max(maxerr,err)
            counts.append(len(a))
            digest=hashlib.sha256(a[:,52:69,56:80].astype('>f8').tobytes()).hexdigest()
            fields=[sample(grid.astype('float64')*scale) for grid in a]
            allrows[f'{y}-{m+1:02d}']=dict(issue=f'{y}-{m:02d}',created=created,sources=urls,
                 members=len(fields),region_sha256=digest,max_mean_difference_mm=err,
                 anomaly_mm={s['site']:[v[s['site']] for v in fields] for s in sites})
    print('Fields',len(allrows),'members',sum(counts),'site-member samples',sum(counts)*18,'min/max',min(counts),max(counts))
    print('Max netCDF raw member mean difference from independent NOAA mean in mm',maxerr)
    (here/'departures.json').write_text(json.dumps(allrows,allow_nan=False,separators=(',',':')))
if __name__=='__main__' and sys.argv[1]=='sample':extract(*map(Path,sys.argv[2:]))
