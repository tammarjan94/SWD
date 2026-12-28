"""Build compact area observations and uncalibrated guidance. No target observations go into guidance."""
import datetime as dt,sys,calendar,json,hashlib
import netCDF4 as nc,numpy as np
from scipy.io import netcdf_file
from pathlib import Path
root=Path('data')
work,*others=map(Path,sys.argv[1:])
def get(name):return next(d/name for d in [work]+others if (d/name).is_file())
def save(name,d):(root/name).write_text(json.dumps(d,allow_nan=False,separators=(',',':'),ensure_ascii=False)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
W=np.load(work/'weights.npz')
dates=[dt.date(y,m,1)for y in range(1981,2027)for m in (6,7,8,9)]
def average(k,a):
 w=W[k];sel=w.sum(0)>0;w=w[:,sel]
 v=a.reshape((184,-1))[:,sel]
 ok=np.isfinite(v)&(v>=0)
 coverage=ok.astype('float64')@w.T
 print(k,'min/max ground coverage',np.min(coverage/w.sum(1)),np.max(coverage/w.sum(1)),flush=True)
 assert np.min(coverage/w.sum(1))>.80
 z=(np.where(ok,v,0)@w.T)/coverage
 assert np.isfinite(z).all() and z.min()>=0 and np.max(z)<5000 and np.unique(z,axis=0).shape[0]==184
 print(k,'mm',z.min(),z.max())
 return z.round(7).tolist()
obs={'GPCC':average('gpcc',np.load(work/'gpcc.npy'))}
months=[work/'slices'/d.strftime('%Y%m.npy')for d in dates]
obs['CHIRPS']=average('chirps',np.asarray([np.load(f)for f in months]))
(root/'chirps-slices.sha256').write_text(''.join(sha(f)+'  slices/'+f.name+'\n'for f in months))
gp=get('gpcp.nc')
with nc.Dataset(gp)as f:
 assert np.allclose(f['lat'][:],np.arange(-88.75,90,2.5))and np.allclose(f['lon'][:],np.arange(1.25,360,2.5))and f['precip'].units=='mm/day'
 keys=[a.strftime('%Y-%m')for a in nc.num2date(f['time'][:],f['time'].units)]
 a=np.array([f['precip'][keys.index(d.strftime('%Y-%m'))].astype(float).filled(np.nan)*calendar.monthrange(d.year,d.month)[1]for d in dates])
 obs['GPCP']=average('gpcp',a)
save('observed.json',obs)
source=[sha(gp)+'  https://downloads.psl.noaa.gov/Datasets/gpcp/precip.mon.mean.nc']
regions=json.loads((root/'regions.json').read_text())
boxes={'Arabian':[14,20,59,68],'Bay':[10,18,85,92],'Gujarat':[20,24,69,74],'Rajasthan':[24,28,72,77],'Plains':[29,33,71,75],'West':[25,29,62,67],'Nino':[-5,5,190,240],'WIO':[-10,10,50,70],'EIO':[-10,0,90,110],'Zwest':[28,35,65,80],'Zeast':[28,35,85,100]}
save('boxes.json',boxes)
# Fixed ocean support from the earliest available issue. Discard fills such as -999 as well as large sentinels.
with netcdf_file(get("NMME.tmpsfc.201812.ENSMEAN.anom.nc"),mmap=False) as fh:
 raw=fh.variables["fcst"][6:9]
 keep=np.isfinite(raw).all(0)&(np.abs(raw)<20).all(0)
ocean={}
for key in ['Arabian','Bay','Nino','WIO','EIO']:
 s,n,w,e=boxes[key]
 ocean[key]=[int((90-lat)*360+lon)for lat in range(n,s-1,-1)for lon in range(w,e+1)if keep[90-lat,lon]]
save("ocean.json",ocean)
def box(grid,k,ocean_field=False):
 s,n,w,e=boxes[k];a=grid[90-n:91-s,w:e+1]
 w=np.broadcast_to(np.cos(np.deg2rad(np.arange(n,s-1,-1)))[:,None],a.shape);valid=np.isfinite(a)&(np.abs(a)<1e4)
 if ocean_field:
  valid=valid & keep[90-n:91-s,int(boxes[k][2]):e+1] & (np.abs(a)<20)
  assert valid.sum()/len(ocean[k])>.9,(k,valid.sum(),len(ocean[k]))
 else:assert valid.mean()>.85
 return round(float(np.average(a[valid],weights=w[valid])),7)
def area(a):
 z=a.flatten();out=[]
 for r in regions:
  v=np.asarray([z[k]for k,w in r['weights']])
  assert np.isfinite(v).all() and np.max(abs(v))<1000
  out.append(round(float(sum(z[k]*w for k,w in r['weights'])),7))
 return out
def read(key,var):
 path=get('NMME.'+var+'.'+key+'.ENSMEAN.anom.nc')
 source.append(sha(path)+'  https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+key+'0800/'+path.name)
 with netcdf_file(path,mmap=False)as ds:
  stamp=dt.datetime.strptime(ds.creation_date.decode(),'%a %b %d %H:%M:%S %Y').date()
  assert stamp.strftime('%Y%m')==key
  X=ds.variables;v=X['fcst'];g=v[:].astype('float64');ref=(stamp.year-1960)*12+stamp.month-1
  assert X['initial_time'][0]==ref and np.array_equal(X['target'][:],np.arange(ref,ref+12))
  assert np.array_equal(X['lat'][:],np.arange(90,-91,-1)) and np.array_equal(X['lon'][:],np.arange(360))
  assert g.shape==(12,181,360)and v.units==(b'mm/s'if var=='prate'else b'm'if var=='z200'else b'K')and v.long_name.decode()=='NMME '+var+' '+key+' ensemble mean anomaly'
  return stamp.isoformat(),g
def context(key):
 y,m=int(key[:4]),int(key[-2:])
 def lag(name,months):
  y2,m2=divmod(y*12+m-1-months,12)
  for line in (Path('data/archive')/name).read_text().splitlines():
   p=line.split()
   if len(p)>=13 and p[0]==str(y2):
    v=float(p[m2+1])
    if abs(v)<9:return v
  return None
 last=(dt.date(y,m,1)-dt.timedelta(1))
 mj=mjo[last]
 return [lag('nino',2),lag('iod',2),lag('pdo',2),mj[0],mj[1],last.isoformat()]
mjo={}
for line in (Path('data/archive')/'mjo').read_text().splitlines()[2:]:
 p=line.split()
 if len(p)>=7 and p[0].isdigit() and float(p[6])<20:mjo[dt.date(*map(int,p[:3]))]=[int(p[5]),round(float(p[6]),3)]
fields={}
for year in range(2019,2028):
 for mon in ([12,5,6,7,8] if year<=2026 else [12]):
  key=str(year-(mon==12))+f'{mon:02d}'
  stamp,P=read(key,'prate');tt,T=read(key,'tmp2m');st,S=read(key,'tmpsfc')
  issue={'date':max(stamp,tt,st),'obs':context(key),'fc':{}}
  Z=None
  if (work/('NMME.z200.'+key+'.ENSMEAN.anom.nc')).is_file():
   zt,Z=read(key,'z200');issue['date']=max(zt,issue['date'])
  if mon==12:
   print(key,'September max |rain anomaly|',np.abs(P[9,52:68,61:78]).max(),flush=True)
   assert np.abs(P[9,52:68,61:78]).max()==0
   issue['spring']=area(T[3:6].mean(0))
  for m in (range(6,9)if mon==12 else range(6,10)if mon==5 else [mon+1]):
   j=m if mon==12 else m-mon
   a=P[j]*86400*calendar.monthrange(year,m)[1]
   assert 0.001<np.abs(a[52:82,55:96]).max()<2000
   z=dict(r=area(a),t=area(T[j]),b={k:box(a,k)for k in list(boxes)[:6]},s={k:box(S[j],k,True)for k in ['Arabian','Bay','Nino','WIO','EIO']})
   if Z is not None and np.max(abs(Z[j,55:63,65:101]))>0:z['z']=[box(Z[j],k)for k in ('Zwest','Zeast')]
   issue['fc'][m]=z
  fields[key]=issue
save('guidance.json',fields)
(root/'sources.sha256').write_text('\n'.join(source)+'\n')
print('Complete',len(fields),'issues',sum(len(d['fc'])for d in fields.values()),'targets',fields['202612']['date'],fields['202612']['obs'])
