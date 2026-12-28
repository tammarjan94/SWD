"""Observed positions only. Test whether a low entered the west after first appearing in an eastern box.
This trajectory summary never enters the forecast. Sampled tracks do not establish local weather."""
import pandas as pd,numpy as np,sys,json
from pathlib import Path
D=Path(__file__).resolve().parent
p=Path(sys.argv[1])
z=pd.read_parquet(p/'lps.parquet',columns=['time','track_id','lat','lon','position_source','imd_category'],filters=[('year','>=',2021),('year','<=',2024),('position_source','==','observed')])
z['pkt']=z.time+pd.Timedelta(hours=5)
z=z[z.pkt.dt.month.between(5,10)&z.lat.between(10,35)&z.lon.between(55,100)].sort_values('pkt')
pts=json.load((D.parent/'app/assets/sites.json').open());rows=[]
for id,g in z.groupby('track_id'):
 origin=g[g.lat.between(10,23)&g.lon.between(82,95)]
 t=origin.pkt.min()
 for ym,frame in g.groupby(g.pkt.dt.strftime('%Y-%m')):
  if int(ym[-2:]) not in range(6,10):continue
  frame=frame[frame.lat.between(17,35)&frame.lon.between(58,100)]
  if not len(frame):continue
  for pt in pts:
   y,x=pt['lat'],pt['lon']
   km=111*np.hypot(frame.lat-y,np.cos(np.radians(y))*(frame.lon-x))
   if km.min()>400:continue
   k=km.idxmin()
   entry=frame.loc[km<=400,'pkt'].min()
   before=g[g.pkt<=entry]
   if not pd.isnull(t) and t<entry:
    prev=g[(g.pkt>=t)&(g.pkt<=entry)]
    tag='Eastern box first'
   else:prev=before;tag='Other or unobserved origin'
   first=prev.iloc[0]
   rows.append(dict(site=pt['site'],place=pt['name'].split(' ·')[0],target=ym,track_id=id,origin=tag,first_pkt=first.pkt,first_lat=first.lat,first_lon=first.lon,
      entered_pkt=entry,closest_pkt=frame.loc[k].pkt,closest_lat=frame.loc[k].lat,closest_lon=frame.loc[k].lon,distance_km=km.min(),hours_to_area=(entry-first.pkt).total_seconds()/3600,track_points_to_area=len(prev),peak_gap_hours=prev.pkt.diff().dt.total_seconds().max()/3600))
r=pd.DataFrame(rows)
r.to_csv(D/'passages.csv',index=False,float_format='%.3f')
print('Proximity pairs',len(r),'different lows',r.track_id.nunique(),'site months',r.groupby(['site','target']).ngroups)
print(r.groupby('origin').track_id.nunique())
d=pd.read_csv(D/'cases.csv')
a=r.groupby(['site','target']).track_id.nunique()
b=d.set_index(['site','target']).low_tracks
print('Checked',sum(a.reindex(b.index,fill_value=0)==b),'of',len(b))
assert np.all(a.reindex(b.index,fill_value=0)==b)
for k,v in [('Eastern box first',r[r.origin=='Eastern box first']),('Any nearby track',r)]:
 sub=d.merge(v[['site','target']].drop_duplicates());print(k,len(sub),sum(sub.old_hit),sum(sub.new_hit),sum(sub.observed==2))
