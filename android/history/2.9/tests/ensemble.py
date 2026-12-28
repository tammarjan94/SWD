"""Regression, fixed-case ledger and time boundary checks. No live services."""
import numpy as np,sys,csv,hashlib,tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(root/'research/ensemble'),str(root/'research/submitted/next')]
from evaluate import *
from c3s import plan,extract_file,feature_table,inputs
import forecast3 as submitted
import pandas as pd
def assert_fails(fn):
    try:fn()
    except (ValueError,FileNotFoundError):return
    raise AssertionError('A malformed input was accepted')
def check():
    direct,n,c=grids()
    assert len(n)==len(direct)==(45*72-294)
    assert len(c)==11*72
    rows=list(csv.DictReader((out/'Predictions.csv').open()))
    for name in ['NMME-direct','NMME-calibrated','CFS-pilot','2.7','2.8','2.9']:
        a=[r for r in rows if r['model']==name and int(r['year'])>=2021]
        assert len(a)==len({(r['site'],r['target']) for r in a})==432
        assert all(int(x['correct'])==int(x['call']==x['obs']) for x in a)
        for z in a:
            q=[float(z[k]) for k in ('below','near','above')]
            assert abs(sum(q)-1)<1e-9 and q.index(max(q))==int(z['call'])
            if name in ('2.7','2.8','2.9'):
                key=tuple(int(z[k]) for k in ('year','month','site'))
                assert int(z['call'])==int(ref[key]['call'+name.replace('.','')])
    print('PASS all 432 comparisons for each model, including missing-grid fallbacks and unchanged baseline calls.')
    assert len([x for x in rows if x['model']=='NMME-direct' and x['period']=='Replay' and x['source']=='climatology fallback'])==80
    # The forecast must be invariant to all outcome revisions after 2024.
    for source,start,size in [(n,1993,10),(c,2021,4)]:
        pred,_=run(source,2025,size)
        past={k:observed(k)[1] for k in source if k[0]<2025}
        test,_=run(source,2025,size,labels=past)
        assert test.keys()==pred.keys() and all(np.array_equal(pred[k],test[k]) for k in pred)
    p,_=run(c,2021,10)
    assert len(p)==0
    print('PASS no 2025–26 labels required, both NOAA models. Strict CFS member-only fit reports insufficient training.')
    # Full 1993-onward pipeline is exercised only on controlled generated fields.
    import xarray as xr
    with tempfile.TemporaryDirectory() as tmp:
        pth=Path(tmp)/'toy.nc';jobs,cov=plan()
        assert len(jobs)==292
        assert_fails(lambda:inputs(Path(tmp),jobs))
        coord=dict(forecast_reference_time=[np.datetime64('2020-05-01')],forecastMonth=[2],latitude=[39.,21.],longitude=[58.,81.],number=[1,2])
        dim=list(coord);shape=[len(coord[v]) for v in dim]
        ds=xr.Dataset({'tprate':(dim,np.full(shape,1e-8),{'units':'m s**-1'})},coords=coord)
        req={'month':'05','year':['2020']}
        def records(d,r):
            d.to_netcdf(pth,engine='scipy')
            return list(extract_file(pth,r))
        rain=records(ds,req)
        assert len(rain)==18 and abs(rain[0][1][1]-25.92)<1e-6
        assert_fails(lambda:records(ds.assign_coords(forecastMonth=[3]),req))
        ds.tprate.attrs['units']='mm/s'
        assert_fails(lambda:records(ds,req))
        coord['pressure_level']=[850,700,925];dim=list(coord);shape.append(3)
        req['pressure_level']=['925','850','700']
        pl=xr.Dataset({k:(dim,np.full(shape,v),{'units':u}) for k,v,u in
                       [('q',.01,'kg kg**-1'),('u',3.,'m s**-1'),('v',4.,'m s**-1')]},coords=coord)
        flux=records(pl,req)
        assert abs(flux[0][1][2]-22500*.01*5/9.80665)<1e-5
        assert_fails(lambda:records(pl.isel(pressure_level=[0,1]),req))
    print('PASS fixtures only. Lead, month, units, rainfall, unordered pressure layers, quadrature and absent archive rejection.')
    rng=np.random.default_rng(21);d={};test=[]
    for key in keys(1993):
        y,m,s=key
        a=rng.uniform(0,300,5);b=rng.uniform(1,500,5)
        d['ecmwf-51',key]=dict(rain=dict(enumerate(a)),flux=dict(enumerate(b)))
        if s==0 and m==6:test.extend([('ecmwf-51',s,y,m,i,u,v) for i,(u,v) in enumerate(zip(a,b))])
    ft,_=feature_table(d)
    raw=pd.DataFrame(test,columns='system site year month member rain_mm mflux'.split())
    assert np.allclose(submitted.features(raw,0,2015,6),ft[2015,6,0])
    pred,params=run(ft,1993)
    assert min(k[0] for k in pred)==2014 and len(pred)==936
    assert len(keys(1993))==2448
    assert all(v['last_train']<=2024 for v in params.values())
    print('PASS generated complete 1993–2026 member inputs, feature parity with supplied TMD3, 2014 first fit, 2448 rows retained. No real C3S skill estimated.')
if __name__=='__main__':check()
