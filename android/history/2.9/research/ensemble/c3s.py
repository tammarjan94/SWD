"""Version-aware CDS request plan and independent C3S evaluation. Default action is local planning."""
from pathlib import Path
import argparse,collections,calendar,hashlib,json,subprocess,sys,zipfile
import numpy as np
from evaluate import read,write,sites,keys,design,member,here,out,run,make_row,climate,legacy,lab,summarize,intervals
systems=dict(ecmwf='51',meteo_france='9',ukmo='610',dwd='22',cmcc='4',ncep='2')
needs={'single':{'variable':['total_precipitation']},'pressure':{'variable':['specific_humidity','u_component_of_wind','v_component_of_wind'],'pressure_level':['925','850','700']}}
def validate(ok,description):
    if not ok:raise ValueError(description)
def plan(catalogue=here):
    jobs=[];coverage=[]
    for level,required in needs.items():
        rules=read(catalogue/(level+'.json'))
        for centre,version in systems.items():
            months=[];code=centre+'-'+version
            for m in range(5,9):
                valid=[]
                req=dict(originating_centre=centre,system=version,month=f'{m:02d}',leadtime_month='2',product_type='monthly_mean',**required)
                for r in rules:
                    if all(set(v if type(v)==list else [v])<=set(r[k]) for k,v in req.items()):
                        valid.extend(int(y) for y in r['year'] if 1993<=int(y)<=2026)
                valid=sorted(set(valid));months+=valid
                for j in range(0,len(valid),5):
                    years=valid[j:j+5]
                    jobs.append(dict(file=f"{code}_{m:02d}_{years[0]}_{years[-1]}_{level}.nc",dataset=f'seasonal-monthly-{level}-levels',
                        request=dict(**req,year=list(map(str,years)),data_format='netcdf',area=[38,59,23,80])))
            coverage.append(dict(system=code,level=level,eligible=len(months),possible=136,unavailable=136-len(months)))
    return jobs,coverage
def download(folder,jobs):
    import cdsapi
    folder.mkdir(parents=True,exist_ok=True)
    try:client=cdsapi.Client()
    except Exception as e:raise RuntimeError('Configure CDS locally and accept the dataset terms before retrieval.') from e
    for job in jobs:
        path=folder/job['file'];part=path.with_suffix('.partial')
        if path.is_file():continue
        print('Request',path.name,flush=True)
        client.retrieve(job['dataset'],job['request'],str(part))
        if zipfile.is_zipfile(part):
            with zipfile.ZipFile(part) as z:
                files=[x for x in z.namelist() if x.endswith('.nc')]
                validate(len(files)==1,'Expected a single NetCDF per request. Inspect the archive before proceeding.')
                part.write_bytes(z.read(files[0]))
        with part.open('rb') as f:validate(f.read(3) in (b'CDF',b'\x89HD'),'Invalid NetCDF')
        part.replace(path)
def shortname(ds,options):
    for k in options:
        if k in ds.variables:return k
    raise ValueError('Missing field or coordinate '+str(options))
def checkunits(v,expected):
    u=v.attrs.get('units','').lower().replace(' ','').replace('**','').replace('^','')
    validate(u in expected,f'Check units on {v.name}: {u}')
def extract_file(path,request):
    import xarray as xr,pandas as pd
    with xr.open_dataset(path) as ds:
        names={'time':('forecast_reference_time','indexing_time','time'),'number':('number','realization'),
               'lead':('forecastMonth','forecast_month','leadtime_month'),'lat':('latitude','lat'),'lon':('longitude','lon')}
        pressure='pressure_level' in request
        if pressure:names['level']=('pressure_level','level','isobaricInhPa')
        dims={shortname(ds,alt):k for k,alt in names.items()};ds=ds.rename({k:v for k,v in dims.items() if k!=v})
        validate(list(np.atleast_1d(ds.lead.values))==[2],'Expected only forecast month 2')
        if 'lead' in ds.dims:ds=ds.isel(lead=0,drop=True)
        if 'time' not in ds.dims:ds=ds.expand_dims('time')
        times=pd.to_datetime(ds.time.values)
        validate(len(times)==len(set(times.year)) and set(times.year)==set(map(int,request['year'])),'Duplicate or missing issue years')
        validate(all(t.month==int(request['month']) for t in times),'Unexpected issue month')
        validate(len(ds.number)>1 and len(np.unique(ds.number.values))==len(ds.number),'Member count or ordering error')
        if 'valid_time' in ds:
            actual=pd.to_datetime(np.atleast_1d(ds.valid_time.values).ravel())
            validate(len(actual)==len(times) and all(t.year==v.year and t.month+1==v.month for t,v in zip(times,actual)),'Invalid target month')
        if pressure:
            validate(set(ds.level.values.tolist())=={925,850,700},'Need 925, 850 and 700 hPa')
            ds=ds.sel(level=[925,850,700])
            q,u,v=[ds[shortname(ds,op)] for op in [('q','specific_humidity'),('u','u_component_of_wind'),('v','v_component_of_wind')]]
            checkunits(q,['kgkg-1','kg/kg','1'])
            for w in (u,v):checkunits(w,['ms-1','m/s'])
        else:
            r=ds[shortname(ds,('tprate','tp','total_precipitation','avg_tprate'))]
            checkunits(r,['ms-1','m/s'])
        loc={k:xr.DataArray([p[k] for p in sites.values()],dims='site') for k in ['lat','lon']}
        interp=lambda a:a.interp(**loc)
        if pressure:
            # Trapezoidal weights for 925 to 850 (75 hPa) and 850 to 700 (150 hPa).
            weights=xr.DataArray(np.array([37.5,112.5,75.])*100/9.80665,coords={'level':ds.level},dims='level')
            water=interp(q)*weights
            z=np.hypot((water*interp(u)).sum('level',skipna=False),(water*interp(v)).sum('level',skipna=False))
        else:z=interp(r)
        z=z.transpose('time','site','number').values
        for j,t in enumerate(times):
            for i,s in enumerate(sites):
                values=z[j,i].astype(float)
                if not pressure:
                    values*=1000*86400*calendar.monthrange(t.year,t.month+1)[1]
                    validate(np.isfinite(values).all() and values.min()>=-.001 and values.max()<20000,'Invalid precipitation')
                    values=np.maximum(values,0)
                yield (t.year,t.month+1,s),{int(n):float(v) for n,v in zip(ds.number.values,values,strict=True)}
def inputs(folder,jobs):
    records=collections.defaultdict(dict);manifest=[]
    for job in jobs:
        source=folder/job['file'];r=job['request'];system=r['originating_centre']+'-'+r['system']
        field='flux' if 'pressure_level' in r else 'rain'
        if not source.exists():raise FileNotFoundError(f'Missing planned file {source}. No C3S score computed.')
        h=hashlib.sha256()
        with source.open('rb') as f:
            for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
        manifest.append({'filename':source.name,'sha256':h.hexdigest()})
        for key,vs in extract_file(source,r):
            d=records[system,key];validate(field not in d,'Duplicate system/site/month')
            d[field]=vs
    return records,manifest
def feature_table(data):
    features={};sources={}
    for key in keys(1993):
        y,m,s=key;parts=[];used=[]
        for centre,ver in systems.items():
            system=centre+'-'+ver
            now=data.get((system,key),{})
            if 'rain' not in now:continue
            history=[data.get((system,(yr,m,s)),{}) for yr in range(1993,min(y,2025))]
            past=[h for h in history if 'rain' in h]
            if len(past)<10:continue
            def vals(x,k):return [x[k][i] for i in sorted(x[k])]
            c=vals(now,'rain');h=[v for a in past for v in vals(a,'rain')]
            available=all('flux' in a and a['flux'].keys()==a['rain'].keys() for a in [now]+past)
            if available:
                cz=vals(now,'flux');hz=[v for a in past for v in vals(a,'flux')]
                available=np.isfinite(cz).all() and np.isfinite(hz).all()
            parts.append(member(c,h,cz if available else None,hz if available else None))
            used.append(system+(' + flux' if available else ' rain only'))
        if parts:
            features[key]=design(*np.mean(parts,axis=0));sources[key]=' | '.join(used)
    return features,sources
def evaluate(folder,jobs,output):
    data,manifest=inputs(folder,jobs)
    features,src=feature_table(data)
    p,fitted=run(features,1993)
    validate(len(p)>0,'No fit available. No C3S skill can be reported.')
    rows=[]
    for key in keys(1993):
        y,m,s=key
        rows.append(make_row(key,'TMD3-C3S',p.get(key),src.get(key,'unavailable')))
        rows.append(make_row(key,'Climatology',climate[s,m][1],'fixed prior'))
        if y>=2021:
            for v in ['27','28','29']:
                r=lab[key] if v=='29' else legacy[key]
                rows.append(make_row(key,'2.'+v[-1],r['prob'+v],'locked archive',r['mm'+v]))
    output.mkdir(parents=True,exist_ok=False)
    write(output/'Files.csv',manifest);write(output/'Cases.csv',rows)
    write(output/'Scores.csv',summarize(rows))
    # Keep initial uncalibrated years in the ledger and isolate the fitted era for uncertainty.
    start=min(k[0] for k in p)
    scored=[r for r in rows if r['year']>=start]
    write(output/'From-first-fit.csv',summarize(scored));write(output/'Uncertainty.csv',intervals(scored))
    (output/'Fitted.json').write_text(json.dumps(fitted,allow_nan=False))
    print('First fitted season',start,'Fitted cases',len(p),'Total ledger',len(keys(1993)))
if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('mode',choices=['plan','fetch','score'],nargs='?',default='plan')
    cli.add_argument('--raw',type=Path)
    cli.add_argument('--output',type=Path)
    args=cli.parse_args();jobs,cov=plan()
    if args.mode=='plan':
        write(out/'C3S-availability.csv',cov)
        (out/'C3S-requests.json').write_text(json.dumps(jobs,indent=1))
        print('Prepared',len(jobs),'version-specific requests. No download or score inferred.')
    elif args.mode=='fetch' and args.raw:download(args.raw,jobs)
    elif args.mode=='score' and args.raw and args.output:evaluate(args.raw,jobs,args.output)
    else:cli.error('Use --raw for fetch and both --raw and --output for score.')
