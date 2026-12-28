"""Fetch independent verification data after freezing both sets of forecasts."""
from pathlib import Path
import sys,subprocess,urllib.parse,json
from concurrent.futures import ThreadPoolExecutor
here=Path(__file__).resolve().parent
root=Path(sys.argv[1]);root.mkdir(exist_ok=True,parents=True)
sites=json.loads((here.parent/'app/assets/sites.json').read_text())
def fetch(item):
    url,key=item; dest=root/key
    if dest.exists():return
    part=root/(key+'.part')
    r=subprocess.run(['curl','-fsSL','--retry','2','--max-time','120',url,'-o',str(part)],capture_output=True)
    if r.returncode:print(key,r.stderr.decode()[:140],flush=True);return
    if part.stat().st_size<300:raise ValueError(key)
    part.replace(dest);print(key,dest.stat().st_size,flush=True)
def jobs():
    for y in (2024,2025,2026):
        for s in sites:
            query=urllib.parse.urlencode(dict(latitude=s['lat'],longitude=s['lon'],start_date=f'{y}-06-01',
                end_date=f'{y}-09-30',daily='precipitation_sum,temperature_2m_mean',models='era5',timezone='Asia/Karachi'))
            yield 'https://archive-api.open-meteo.com/v1/archive?'+query,f"era{y}-{s['site']}.json"
    for year in (2024,2025,2026):
        for month in ((6,) if year==2024 else (6,7,8,9)):
            key=f'chirps-v3.0.{year}.{month:02d}.cog'
            yield 'https://data.chc.ucsb.edu/products/CHIRPS/v3.0/monthly/global/cogs/'+key,key
    yield 'https://downloads.psl.noaa.gov/Datasets/gpcp/precip.mon.mean.nc','gpcp.nc'
with ThreadPoolExecutor(max_workers=3) as pool:list(pool.map(fetch,jobs()))
