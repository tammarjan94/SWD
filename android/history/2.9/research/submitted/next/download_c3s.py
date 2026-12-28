"""Fetch C3S member hindcasts/forecasts. NOT RUN (no network here). Needs: pip install cdsapi, a CDS key,
and the dataset licence accepted. Verify each 'system' code on the CDS form before use.
Issue month M-1 initialisation, target month M  =>  leadtime_month = 2."""
import cdsapi, pathlib
SYSTEMS={'ecmwf':'51','meteo_france':'9','ukmo':'610','dwd':'22','cmcc':'4','ncep':'2'}
YEARS=[str(y) for y in range(1993,2027)]
AREA=[40,50,5,100]                       # N, W, S, E
c=cdsapi.Client(); out=pathlib.Path('raw'); out.mkdir(exist_ok=True)
for centre,system in SYSTEMS.items():
    for init in ['05','06','07','08']:
        common=dict(originating_centre=centre,system=system,year=YEARS,month=init,leadtime_month='2',
                    area=AREA,data_format='netcdf',product_type='monthly_mean')
        jobs=[('seasonal-monthly-single-levels',dict(common,variable=['total_precipitation']),f'{centre}_{init}_sfc.nc'),
              ('seasonal-monthly-pressure-levels',dict(common,variable=['specific_humidity','u_component_of_wind','v_component_of_wind'],
                     pressure_level=['925','850','700']),f'{centre}_{init}_pl.nc')]
        for ds,req,name in jobs:
            if (out/name).exists(): continue
            try: c.retrieve(ds,req,str(out/name))
            except Exception as e: print('MISSING',name,e)   # record gaps; never fill with later data
