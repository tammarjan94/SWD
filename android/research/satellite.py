"""Recheck local half-hour retrievals. Reads only through 2024."""
from sources import *
tj=Path('tj/work56/docs')
s=pd.read_csv(tj/'frames.csv')
s.index=pd.to_datetime(s.PKT)
assert s.index.is_unique and s.index.equals(pd.DatetimeIndex(pd.to_datetime(s.UTC,utc=True).dt.tz_localize(None)+pd.Timedelta(hours=5)))
s['date']=s.index.normalize()
counts=s.groupby('date')[['ir','h','cm','im']].count()
i=s.dropna(subset=['im','cm']).copy()
i['CM']=i.cm>=.05
i['IM']=~i.im.str.startswith('[-INF')
for k in ['cm20','cm','im','im20']:assert i[k].notna().all()
i['nearby']=(i.cm20>=.05)&~i.CM
i['outside']=(~i.im20.str.startswith('[-INF'))&~i.IM
e=i.groupby('date')[['CM','IM','nearby','outside']].sum()
e['cm_sum_mm']=i.cm.groupby(i.date).sum()
c=pd.read_csv(tj/'TJ-Rain-1981-2024.csv',index_col=0,parse_dates=True).iloc[:,0]
assert c.index.equals(dates)
c.to_csv(P/'chirps.csv')
e['CHIRPS_product_date_mm']=c
e['ERA5_PKT_mm']=pd.Series(json.load(open('raw/0'))['daily']['precipitation_sum'],index=dates)
e.join(counts).to_csv(P/'satellite-days.csv')
print(counts.sum(),len(e),'local cm/im activity cross-tab at >=.1 mm/h',pd.crosstab(i.CM,i.IM), 'near-only half-hours',i.nearby.sum(),i.outside.sum())
print(e.loc['2024-08-27'])
print('CHIRPS ERA5 GPCP monthly rank')
print(pd.DataFrame({'CHIRPS':c.resample('MS').sum(),'ERA5':pd.Series(json.load(open('raw/0'))['daily']['precipitation_sum'],index=dates).resample('MS').sum(),'GPCP':pd.read_csv(P/'gpcp.csv',index_col=0,parse_dates=True)['0']}).corr(method='spearman'))
