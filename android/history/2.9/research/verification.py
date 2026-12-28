"""Verify month completeness. Use the original grid and cutoff definitions."""
import calendar,csv,datetime as dt,json,sys,hashlib
from pathlib import Path
import netCDF4 as nc,numpy as np,rasterio
root=Path(sys.argv[1])
here=Path(__file__).resolve().parent
points=json.loads((here.parent/'app/assets/sites.json').read_text())
cases=list(csv.DictReader((here/'tmd27.csv').open()))
ref={(int(x['site']),x['target']):x for x in cases}
def daily(s,y):
    obj=json.loads((root/f"era{y}-{s['site']}.json").read_text())
    assert obj['timezone']=='Asia/Karachi' and obj['utc_offset_seconds']==18000
    assert obj['daily_units']['precipitation_sum']=='mm'
    d=obj['daily'];days=[(dt.date(y,6,1)+dt.timedelta(i)).isoformat() for i in range(122)]
    assert d['time']==days and len(d['precipitation_sum'])==122
    assert all(v is not None and np.isfinite(v) and v>=0 for v in d['precipitation_sum'])
    return dict(zip(days,d['precipitation_sum']))
with nc.Dataset(root/'gpcp.nc') as ds:
    tt=ds['time'];dates=[t.strftime('%Y-%m') for t in nc.num2date(tt[:],tt.units)]
    assert ds['precip'].units=='mm/day'
    a=ds['precip'][:].filled(np.nan).astype(float)
    lat=ds['lat'][:];lon=ds['lon'][:]
def wide(s,date):
    v=a[dates.index(date),np.argmin(abs(lat-s['lat'])),np.argmin(abs(lon-s['lon']))]
    assert v>=0 and np.isfinite(v)
    return float(v*calendar.monthrange(*map(int,date.split('-')))[1])
def chirps(year,month):
    with rasterio.open(root/f'chirps-v3.0.{year}.{month:02d}.cog') as src:
        assert src.crs.to_epsg()==4326 and np.allclose(src.res,[.05,.05])
        samples=[float(z[0]) for z in src.sample([(s['lon'],s['lat']) for s in points])]
        assert len(samples)==18 and all(np.isfinite(z) and z>=0 for z in samples)
        return samples
def cat(x,a,b):return 0 if x<a else 2 if x>b else 1
results=[]
for year in (2024,2025,2026):
    data=[daily(s,year) for s in points]
    for m in (6,7,8,9):
        date=f'{year}-{m:02d}'
        c=chirps(year,m) if year!=2024 or m==6 else None
        for j,s in enumerate(points):
            k=s['site'];v=[a for key,a in data[j].items() if key.startswith(date)]
            n=calendar.monthrange(year,m)[1]
            assert len(v)==n
            total=round(sum(v),1);product=wide(s,date)
            cuts=ref[k,f'2024-{m:02d}']
            if year==2024:
                assert total==float(cuts['actual'])
                if c is not None: assert abs(c[j]-float(cuts['chirps3_mm']))<.001
                assert abs(product-float(cuts['gpcp_value']))<.001
                continue
            gc=np.quantile([wide(s,f'{y}-{m:02d}') for y in range(1981,2011)],[1/3,2/3])
            assert np.allclose(gc,[float(cuts['gpcp_low']),float(cuts['gpcp_high'])],atol=.002)
            near=[float(cuts[k]) for k in ('ch_low','ch_high')]
            beta=float(c[j])
            results.append(dict(site=k,target=date,actual=total,rain=v,chirps=beta,ch_class=cat(beta,*near),ch_cuts=near,
              gpcp=product,gpcp_class=cat(product,*gc),gpcp_cuts=gc.tolist()))
assert len(results)==144
print('PASS exact PKT dates, daily values and units. 2024 controls 72/72 ERA5, 72/72 GPCP and 18/18 June CHIRPS within 0.001 mm.')
print('PASS 144 new point-months with CHIRPS and GPCP. ERA5 daily records',sum(len(r['rain']) for r in results))
(here/'observations.json').write_text(json.dumps(results,separators=(',',':'),allow_nan=False))
