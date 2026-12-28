"""Optional extraction of distinct local tracks from the already downloaded catalogues."""
from sources import *
w=pd.read_csv('raw/wd.csv')
w=w[w.lon.between(60,77)&w.lat.between(23,38)].copy()
w['date']=pd.to_datetime(w.valid_time_utc,utc=True).dt.tz_localize(None)+pd.Timedelta(hours=5)
l=pd.read_parquet('raw/lps.parquet',columns=['time','track_id','lat','lon','position_source'])
l=l[l.lat.between(17,35)&l.lon.between(58,100)&(l.position_source=='observed')].copy()
l['date']=l.time+pd.Timedelta(hours=5)
b=pd.read_csv('raw/IB.csv',usecols=['SID','LAT','LON','ISO_TIME','TRACK_TYPE'],skiprows=[1])
b=b[b.TRACK_TYPE=='main'].rename(columns={'SID':'track_id','LAT':'lat','LON':'lon'})
b['date']=pd.to_datetime(b.ISO_TIME)+pd.Timedelta(hours=5)
full=[]
for key,frame in [('wd',w),('low',l),('tc',b)]:
 a=frame[frame.date.dt.year.between(1981,2024)].copy()
 a['month']=a.date.dt.strftime('%Y-%m')
 for i,(_,x,y) in places.iterrows():
  if not (P/f'era{i}.csv.gz').exists():continue
  d=((a.lat-x)*111)**2+((a.lon-y)*111*np.cos(np.deg2rad(x)))**2
  matching=a[d<=(650 if key=='wd' else 400)**2]
  counts=matching.groupby('month').track_id.nunique()
  full.append(pd.DataFrame({'site':i,'target':months[:528].strftime('%Y-%m'),'system':key,'count':counts.reindex(months[:528].strftime('%Y-%m'),fill_value=0).values}))
pd.concat(full).pivot(index=['site','target'],columns='system',values='count').reset_index().to_csv(P/'counts.csv.gz',index=False)
