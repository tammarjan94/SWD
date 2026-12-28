"""Optional independent raw-data check of every archived JJAS verification quantity, 2021–26."""
import calendar,csv,hashlib,json,subprocess,sys,urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import date,timedelta
from pathlib import Path
import netCDF4,numpy as np,rasterio
base=Path(__file__).resolve().parents[1]
root=Path(sys.argv[1]);root.mkdir(exist_ok=True,parents=True)
points=json.loads((base/'app/assets/sites.json').read_text())
def jobs():
    for y in range(2021,2027):
        for s in points:
            q=urllib.parse.urlencode(dict(latitude=s['lat'],longitude=s['lon'],start_date=f'{y}-06-01',end_date=f'{y}-09-30',
                   daily='precipitation_sum,temperature_2m_mean',models='era5',timezone='Asia/Karachi'))
            yield 'https://archive-api.open-meteo.com/v1/archive?'+q,f"era{y}-{s['site']}.json"
        for m in (6,7,8,9):
            file=f'chirps-v3.0.{y}.{m:02d}.cog'
            yield 'https://data.chc.ucsb.edu/products/CHIRPS/v3.0/monthly/global/cogs/'+file,file
    yield 'https://downloads.psl.noaa.gov/Datasets/gpcp/precip.mon.mean.nc','gpcp.nc'
def fetch(row):
    url,name=row; path=root/name
    if path.exists():return
    part=root/(name+'.part')
    subprocess.run(['curl','-fsSL','--max-time','160','--retry','3','--retry-delay','4',url,'-o',str(part)],check=True)
    assert part.stat().st_size>300
    part.replace(path)
    print(name,flush=True)
if '--download' in sys.argv:
    with ThreadPoolExecutor(max_workers=3) as t:list(t.map(fetch,jobs()))
def read(path):return json.loads((base/path).read_text())
def keyed(rows):return {(r['site'],r['target']):r for r in rows}
months=keyed(read('app/assets/trials.json'))
rain=keyed(read('research/days27.json')+read('research/observations.json'))
reference={(int(r['site']),r['target'][-2:]):r for r in csv.DictReader((base/'research/tmd27.csv').open())}
with netCDF4.Dataset(root/'gpcp.nc') as ds:
    time=ds['time']
    dates=[d.strftime('%Y-%m') for d in netCDF4.num2date(time[:],time.units)]
    assert ds['precip'].units=='mm/day'
    grid=ds['precip'][:].filled(np.nan).astype(float)
    lat,lon=ds['lat'][:],ds['lon'][:]
def wide(p,y,m):
    field=grid[dates.index(f'{y}-{m:02d}'),np.argmin(abs(lat-p['lat'])),np.argmin(abs(lon-p['lon']))]
    assert np.isfinite(field) and field>=0
    return float(field)*calendar.monthrange(y,m)[1]
def cat(x,a,b):return 0 if x<a else 2 if x>b else 1
verified=[]
for y in range(2021,2027):
    daily={}
    for s in points:
        i=s['site'];o=json.loads((root/f'era{y}-{i}.json').read_text())
        assert o['utc_offset_seconds']==18000 and o['timezone']=='Asia/Karachi' and o['daily_units']['precipitation_sum']=='mm'
        assert o['daily']['time']==[(date(y,6,1)+timedelta(j)).isoformat() for j in range(122)]
        daily[i]=dict(zip(o['daily']['time'],o['daily']['precipitation_sum'],strict=True))
    for m in [6,7,8,9]:
        when=f'{y}-{m:02d}'
        with rasterio.open(root/f'chirps-v3.0.{y}.{m:02d}.cog') as src:
            assert src.crs.to_epsg()==4326 and np.allclose(src.res,[.05,.05])
            cells=list(src.sample([(s['lon'],s['lat']) for s in points]))
        for p,ch in zip(points,cells,strict=True):
            i=p['site'];a=months[i,when];ch=float(ch[0]);g=wide(p,y,m)
            v=[x for k,x in daily[i].items() if k.startswith(when)]
            assert len(v)==calendar.monthrange(y,m)[1] and all(x is not None and np.isfinite(x) and x>=0 for x in v)
            ref=reference[i,when[-2:]];lo,hi=map(float,[ref['ch_low'],ref['ch_high']])
            cuts=np.quantile([wide(p,j,m) for j in range(1981,2011)],[1/3,2/3])
            assert np.allclose(cuts,[float(ref[k]) for k in ('gpcp_low','gpcp_high')],atol=.002)
            assert 0<=ch<10000 and np.isfinite(ch)
            verified.append(dict(target=when,site=i,days=len(v),changed_days=sum(x!=z for x,z in zip(v,rain[i,when]['rain'],strict=True)),
              era5_delta=round(sum(v)-a['observed_mm'],5),ch_delta=round(ch-a['ch_mm'],8),gpcp_delta=round(g-a['gpcp_mm'],8),
              ch_class_matches=int(cat(ch,lo,hi)==a['ch']),gpcp_class_matches=int(cat(g,*cuts)==a['gpcp'])))
assert len(verified)==432
with (base/'results/2.9/Raw-check.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=verified[0]);w.writeheader();w.writerows(verified)
print('Days:',sum(r['days'] for r in verified),'changed:',sum(r['changed_days'] for r in verified))
for k in ['era5_delta','ch_delta','gpcp_delta']:
    print(k,'max',max(abs(r[k]) for r in verified),'within 0.001 mm',sum(abs(r[k])<.001 for r in verified))
for k in ('ch','gpcp'):print(k,'classes matching',sum(r[k+'_class_matches'] for r in verified))
print('Frozen labels retained. Review differences before interpreting a refreshed archive.')
