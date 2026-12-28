"""raw/*.nc from download_c3s.py -> members.csv (+obs.csv from your frozen labels).
NOT RUN ON REAL C3S FILES: check variable/dimension names with xarray first. Needs xarray, netCDF4.
Usage: python3 extract_members.py sites.json raw members.csv"""
import sys,json,glob,calendar,pathlib
import numpy as np, pandas as pd, xarray as xr
def pick(ds,*names):
    for n in names:
        if n in ds.variables or n in ds.dims: return n
    raise KeyError(f'none of {names} in {list(ds.variables)}')
sites=json.load(open(sys.argv[1])); rows=[]
for path in sorted(glob.glob(sys.argv[2]+'/*_sfc.nc')):
    system=pathlib.Path(path).name.rsplit('_',2)[0]
    sf=xr.open_dataset(path); pl_path=path.replace('_sfc','_pl')
    pl=xr.open_dataset(pl_path) if pathlib.Path(pl_path).exists() else None
    tname=pick(sf,'forecast_reference_time','time')
    for t in np.atleast_1d(sf[tname].values):
        init=pd.Timestamp(t); year,month=init.year,init.month+1; days=calendar.monthrange(year,month)[1]
        for s in sites:
            def at(ds):
                d=ds.sel({tname:t}).interp(latitude=s['lat'],longitude=s['lon'])   # bilinear
                return d.squeeze([x for x in ('forecastMonth','leadtime_month') if x in d.dims],drop=True)
            r=at(sf)['tprate']*86400*days*1000                                     # m s-1 -> mm per month
            flux=None
            if pl is not None:
                p=at(pl); lev=pick(p,'pressure_level','level','isobaricInhPa')
                w=xr.DataArray([75.,112.5,75.] if float(p[lev][0])==925 else [75.,112.5,75.][::-1],
                               coords={lev:p[lev]},dims=lev)*100/9.81               # Pa / g
                qu=(p['q']*p['u']*w).sum(lev); qv=(p['q']*p['v']*w).sum(lev)
                flux=np.hypot(qu,qv)                                               # kg m-1 s-1
            for n in r['number'].values:
                rows.append((system,s['site'],year,month,int(n),max(float(r.sel(number=n)),0.),
                             '' if flux is None else float(flux.sel(number=n))))
pd.DataFrame(rows,columns='system,site,year,month,member,rain_mm,mflux'.split(',')).to_csv(sys.argv[3],index=False)
