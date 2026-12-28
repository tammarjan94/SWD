from sources import *
from scipy.signal import butter,sosfiltfilt
# Retrospective symmetric filter, deliberately excluded from predictions.
with nc.Dataset('raw/olrd.nc') as h:
 y=h['lat'][:]; x=h['lon'][:]; t=h['time']
 ts=pd.DatetimeIndex([pd.Timestamp(a.year,a.month,a.day) for a in nc.num2date(t[:],t.units)])
 z=h['olr'][:,np.flatnonzero((y>=-5)&(y<=25)),np.flatnonzero((x>=70)&(x<=95))].mean(axis=2).filled(np.nan)
 z=z[ts.year>=1979];ts=ts[ts.year>=1979];assert np.isfinite(z).all()
 z=sosfiltfilt(butter(3,[1/60,1/20],btype='bandpass',fs=1,output='sos'),z,axis=0)
 v=pd.DataFrame({'north':-z[:,:5].mean(axis=1),'equator':-z[:,-5:].mean(axis=1)},index=ts)
 v['northward']=v.north.where(v.equator.shift(10)>0,0.)
 v=v.loc['1981':'2022']
 v.to_csv(P/'summer-olr.csv.gz',float_format='%.3f')
 print(v.describe())
o=pd.concat([pd.read_csv(f'raw/oh{a}',sep=r'\s+') for a in range(1,5)]).sort_values('YEAR')
o.index=pd.DatetimeIndex([pd.Timestamp(int(y),int(y%1*12)+2,1) for y in o.YEAR])
f=pd.read_csv(P/'drivers.csv',index_col=0,parse_dates=True)
f['HeatContent']=o.NI.reindex(months).ffill(limit=2)
f['NorthOLR']=v.northward.abs().resample('MS').mean()
f.to_csv(P/'drivers.csv',float_format='%.4f')
j=json.load(open(A/'climate.json'))
for k in ['HeatContent','NorthOLR']:j['indices'][k]=clean(f[k])
write(A/'climate.json',j)
