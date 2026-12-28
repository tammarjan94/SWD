from sources import *
rows=[]
snapshot={}
for p in sorted(Path('raw').glob('*ENSMEAN.anom.nc')):
 model,var,d,*_=p.name.split('.')
 if d<'202001':continue
 with nc.Dataset(p) as h:
  a=h['fcst'][:].astype(float).filled(np.nan)
  assert h['fcst'].units==('mm/s' if var=='prate' else 'K')
  assert int(h['target'][0])==(int(d[:4])-1960)*12+int(d[4:])-1
  for j,z in enumerate(a):
   if not np.isfinite(z).any() or not np.nanmax(abs(z)):continue
   m=pd.Timestamp(int(d[:4]),int(d[4:]),1)+pd.DateOffset(months=j)
   if var=='prate':z=z*86400*m.days_in_month
   if m.year>2024 and d!='202612':continue
   values=[]
   for i,(_,x,y) in places.iterrows():
    v=z[int(np.argmin(abs(h['lat'][:]-x))),int(np.argmin(abs(h['lon'][:]-y)))]
    if d!='202612' and j>0:rows.append([model,d,str(m)[:7],i,j,round(v,3)])
    values.append(round(float(v),3))
   if d=='202612':snapshot.setdefault(model+var,{})[str(m)[:7]]=values
df=pd.DataFrame(rows,columns=['model','init','target','site','lead','anomaly'])
df.to_csv(P/'nmme.csv.gz',index=False)
print(df.groupby(['model','lead']).size())
write(A/'models.json',snapshot)
