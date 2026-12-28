"""Area means and month-specific benchmarks. Raw measurements are kept separate from operational inputs."""
from pathlib import Path
import pandas as pd,numpy as np,netCDF4 as nc,sys,hashlib,json
D=Path(__file__).resolve().parent
P=Path(sys.argv[1]);R=Path(sys.argv[2])
months=pd.date_range('1981-01','2024-12',freq='MS')
a=pd.read_csv(D.parent/'research/drivers.csv',index_col=0,parse_dates=True).loc[months]
def active(f):
 t=f['time'];ts=nc.num2date(t[:],t.units)
 first=next(i for i,u in enumerate(ts) if u.year==1981 and u.month==1)
 assert [(u.year,u.month)for u in ts[first:first+528]]==[(u.year,u.month)for u in months]
 return slice(first,first+528)
def box(v,y,x,s,n,w,e):
 sel=v[:,(y>=s)&(y<=n),:][:,:,(x>=w)&(x<=e)]
 return np.nanmean(sel,axis=(1,2))
boxes={'Arabian':(15,24,58,72),'BaySST':(10,20,82,94),'IO':(-20,20,40,110),'westIO':(-10,10,50,70),'eastIO':(-10,0,90,110)}
with nc.Dataset(R/'sst.nc')as f:
 y,x=f['lat'][:].data,f['lon'][:].data
 arr=f['sst'][active(f)].astype(float).filled(np.nan)
 arr=np.round(arr,2)
 for key,b in boxes.items():a[key]=box(arr,y,x,*b)
 a['gradient']=a.westIO-a.eastIO
 a['seaContrast']=a.Arabian-a.BaySST
 for year in [2014,2020,2021,2022,2023,2024]:
  obs=np.loadtxt(P/f'{year}.asc').reshape(12,180,89)[:,:,::-1].transpose(0,2,1)
  obs=np.where(obs==-9999,np.nan,obs*.01)
  for k,b in boxes.items():
   z=box(obs,y,x,*b)
   delta=np.max(abs(a.loc[str(year),k].values-z))
   assert delta<.02,(year,k,delta)
   a.loc[str(year),k]=z
 a['gradient']=a.westIO-a.eastIO;a['seaContrast']=a.Arabian-a.BaySST
a[list(boxes)+['gradient','seaContrast']].to_csv(D/'ocean.csv',float_format='%.8f')
print('SST feed checked',flush=True)
lev={}
for filename,variable,levels in [('uwnd','uwnd',[850,200]),('vwind','vwnd',[850,200]),('hgt','hgt',[500,200])]:
 with nc.Dataset(P/(filename+'.nc'))as f:
  y,x=f['lat'][:].data,f['lon'][:].data
  span=active(f)
  for l in levels:
   j=np.where(f['level'][:].data==l)[0][0]
   grid=f[variable][span,j,:,:].astype(float).filled(np.nan)
   if variable=='hgt':
    if l==500:a['WNP500']=box(grid,y,x,15,30,115,145)
    else:a['Tibet200']=box(grid,y,x,25,35,80,100)
   else:lev[(variable,l)]=grid
du=lev['uwnd',200]-lev['uwnd',850];dv=lev['vwnd',200]-lev['vwnd',850]
a['shear']=box(np.hypot(du,dv),y,x,22,32,60,78)
a['SomaliVector']=box(np.hypot(lev['uwnd',850],lev['vwnd',850]),y,x,5,15,52,65)
a['ArabianEast']=box(lev['uwnd',850],y,x,10,22,56,70)
a['MonsoonPressureGradient']=a.Mascarene-a.HeatLow
a['ZonalTrough']=a.Trough-a.HeatLow
a.to_csv(D/'physical.csv',float_format='%.7f')
print('Physical fields',a.shape)
