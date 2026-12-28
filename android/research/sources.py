"""Run from parent directory containing raw/ and TMD-2.5/."""
from pathlib import Path
import pandas as pd,numpy as np,json,netCDF4 as nc,calendar
P=Path(__file__).resolve().parent
A=P.parent/'app/assets'
places=pd.read_csv(P/'regions.csv',header=None,names=['name','lat','lon'])
dates=pd.date_range('1981-01-01','2024-12-31')
months=pd.date_range('1981-01-01','2026-12-01',freq='MS')
def clean(v):return json.loads(v.to_json(double_precision=3,orient='values'))
def write(p,x):p.write_text(json.dumps(x,separators=(',',':'),allow_nan=False))
def tracks():
 w=pd.read_csv('raw/wd.csv')
 w=w[w.lon.between(60,77)&w.lat.between(23,38)].copy()
 w['date']=(pd.to_datetime(w.valid_time_utc,utc=True).dt.tz_localize(None)+pd.Timedelta(hours=5)).dt.normalize()
 w=w[w.date.isin(dates)].copy()
 mag=pd.read_csv('raw/wd2.csv',usecols=['track_id','track_vorticity_450_300hpa_t42_max']).set_index('track_id').iloc[:,0]
 peak=mag.loc[w[w.date.dt.year<=2010].track_id.unique()].quantile([1/3,2/3])
 w['intensity']=np.searchsorted(peak,mag.reindex(w.track_id))
 l=pd.read_parquet('raw/lps.parquet',columns=['time','track_id','lat','lon','position_source','imd_category'])
 l['date']=(l.time+pd.Timedelta(hours=5)).dt.normalize()
 l=l[l.date.isin(dates)&l.lat.between(17,35)&l.lon.between(58,100)&(l.position_source=='observed')].copy()
 b=pd.read_csv('raw/IB.csv',usecols=['SID','LAT','LON','ISO_TIME','TRACK_TYPE','SUBBASIN'],skiprows=[1])
 b['date']=(pd.to_datetime(b.ISO_TIME)+pd.Timedelta(hours=5)).dt.normalize()
 b=b[b.date.isin(dates)&(b.TRACK_TYPE=='main')].copy()
 print('Tracks',w.track_id.nunique(),l.track_id.nunique(),b.SID.nunique(),peak.tolist())
 d=pd.DataFrame(index=dates)
 def count(s,key,col='track_id'):
  d[key]=s.groupby('date')[col].nunique().reindex(dates,fill_value=0)
 count(w,'wd')
 count(l[l.lon<=77],'lps')
 count(w[w.lat<30],'south')
 groups={'WD':w,'South':w[w.lat<30],'North':w[w.lat>=30],'Weak':w[w.intensity==0],'Medium':w[w.intensity==1],'Strong':w[w.intensity==2],'LPS':l[l.lon<=77],'Bay':l[l.lon>82],'Arabia':l[(l.lon<74)&(l.lat<=23)],'Cyclone':b[b.SUBBASIN=='AS']}
 t=pd.DataFrame(index=months[:528])
 for key,s in groups.items():
  t[key]=s.groupby(s.date.dt.to_period('M').dt.to_timestamp())['SID' if key=='Cyclone' else 'track_id'].nunique().reindex(t.index,fill_value=0)
 for i,(_,x,y) in places.iterrows():
  for key,s in [('wd',w),('low',l),('tc',b.rename(columns={'LAT':'lat','LON':'lon'}))]:
   q=s[((s.lat-x)*111)**2+((s.lon-y)*111*np.cos(np.deg2rad(x)))**2<=(650 if key=='wd' else 400)**2]
   count(q,key+str(i),'SID' if key=='tc' else 'track_id')
 t.to_csv(P/'tracks.csv');d.to_csv(P/'days.csv.gz')
 m=pd.read_csv('raw/bom',sep=r'\s+',skiprows=2,usecols=range(7),names=['year','month','day','x','y','phase','amp'])
 m.index=pd.to_datetime(m[['year','month','day']])
 m=m[(m.amp<10)&m.phase.between(1,8)]
 m.loc[m.amp<1,'phase']=0
 m.loc[:'2024-12-31',['x','y','phase','amp']].to_csv(P/'rmm.csv.gz')
 return m,t
def fields():
 f=pd.DataFrame(index=months)
 for k in ['nino','dmi','nao','ao','pdo','amo','qbo']:
  lines=open('raw/'+k).readlines()
  a,z=map(int,lines[0].split())
  bad=float(lines[z-a+2].strip().split()[0])
  v=[float(o) for line in lines[1:z-a+2] for o in line.split()[1:]]
  f[k]=pd.Series(v,index=pd.date_range(f'{a}-01-01',periods=len(v),freq='MS')).replace(bad,np.nan)
 def box(file,var,s,n,w,e,level=None,method='mean'):
  with nc.Dataset('raw/'+file+'.nc') as h:
   t=h['time'];ts=nc.num2date(t[:],t.units)
   sl=slice(next(i for i,v in enumerate(ts) if v.year==1981),None)
   x=h['lon'][:].data;y=h['lat'][:].data
   def sel(ids):return slice(ids[0],ids[-1]+1)
   u=sel(np.flatnonzero((x>=w)&(x<=e)));v=sel(np.flatnonzero((y>=s)&(y<=n)))
   inds=(sl,v,u) if level is None else (sl,int(np.argmin(abs(h['level'][:]-level))),v,u)
   data=np.ma.filled(h[var][inds].astype(float),np.nan)
   if method=='latitude':val=y[v][np.nanargmax(np.nanmean(data,axis=2),axis=1)]
   else:val=np.nanmean(data,axis=(1,2))
   return pd.Series(val,index=months[:len(val)])
 for k,boxcoords in {'Arabian':[15,24,58,72],'BaySST':[10,20,82,94],'Oman':[22,26,56,61],'Med':[32,40,15,35],'IO':[-20,20,40,110],'Red':[14,26,35,43],'Gulf':[24,30,48,56]}.items():
  f[k]=box('sst','sst',*boxcoords)
 for k,coords in {'HeatLow':[25,30,67,73],'Mascarene':[-35,-25,50,80],'Siberia':[45,60,80,110],'Trough':[20,26,75,90]}.items():
  f[k]=box('mslp','slp',*coords)
 for k,coords in {'Iran':[25,35,45,60,500],'PK':[24,36,62,76,500],'Ural':[50,65,50,70,500],'Tibet':[25,35,80,100,200],'Europe':[45,60,5,25,500],'ME':[20,32,35,50,500]}.items():f[k]=box('hgt','hgt',*coords)
 f['wave']=f.Iran-(f.PK+f.ME)/2
 f['JetLat']=box('uwnd','uwnd',15,52,52,75,200,'latitude')
 f['Westerly']=box('uwnd','uwnd',25,35,55,75,200)
 f['Easterly']=box('uwnd','uwnd',5,15,60,90,150)
 f['Somali']=box('uwnd','uwnd',5,15,52,65,850)
 f['EQUINOOproxy']=-box('uwnd','uwnd',-2.5,2.5,60,90,1000)
 f['Polar']=box('uwnd','uwnd',60,60,0,360,10)
 f['Moisture']=box('prw','pr_wtr',22,30,62,74)
 f['NorthFlow']=box('vwind','vwnd',20,25,60,72,850)
 f['OLR']=box('olr','olr',-5,5,75,95)
 f['Soil']=box('soil','soilw',25,34,67,75)
 f['Snow']=box('snow','weasd',32,40,67,85)
 f.to_csv(P/'drivers.csv',float_format='%.4f')
 with nc.Dataset('raw/gpcp.nc') as h:
  sat=pd.DataFrame(index=months[:528])
  for i,(_,x,y) in places.iterrows():
   yi=int(np.argmin(abs(h['lat'][:]-x)));xi=int(np.argmin(abs(h['lon'][:]-y)))
   sat[i]=h['precip'][24:552,yi,xi]*sat.index.days_in_month
  sat.to_csv(P/'gpcp.csv',float_format='%.3f')
 with nc.Dataset('raw/sst.nc') as h:
  a=h['sst'][(1981-1854)*12:,24:52,18:56].astype(float).filled(np.nan)
  base=np.nanmean(a[:360].reshape(30,12,*a.shape[1:]),axis=0)
  tiles=[{'date':str(months[i])[:7],'v':clean(pd.DataFrame((a[i]-base[i%12]).round(1)))} for i in range(len(a)-12,len(a))]
  write(A/'oceans.json',tiles)
 print(f.tail(2).T)
 return f
if __name__=='__main__':
 m,t=tracks(); f=fields()
 write(A/'climate.json',dict(indices={k:clean(f[k]) for k in f},mjo=[[str(i)[:10],round(v.x,3),round(v.y,3),int(v.phase),round(v.amp,3)] for i,v in m.tail(60).iterrows()],tracks={k:clean(t[k]) for k in t}))
