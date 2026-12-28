"""Sample a rendered pixel separately from surrounding pixels with centres within 20 km.
A blank area never becomes a measured 0 mm. IR108 display intensity is not temperature.
All frames are requested in UTC. H63 and IR108 require a matching time warning."""
from frames import D,jobs
from pathlib import Path
import numpy as np,hashlib,sys,json,pandas as pd
from PIL import Image
folder=Path(sys.argv[1]);dest=D/'monsoon'
sites=json.load((D/'app/assets/sites.json').open())
def make(pt):
 y,x=pt['lat'],pt['lon']
 j=int(np.floor((x-60)*20));i=int(np.floor((38-y)*20))
 Y,X=np.indices((300,360));X=60+(X+.5)/20;Y=38-(Y+.5)/20
 r=np.radians;km=12742*np.arcsin(np.sqrt(np.sin(r(Y-y)*.5)**2+np.cos(r(Y))*np.cos(r(y))*np.sin(r(X-x)*.5)**2))
 mask=km<=20;mask[i,j]=False
 return pt['site'],i,j,np.nonzero(mask)
masks=[make(p)for p in sites]
sample=pd.read_csv(D/'research/all-months.csv');sample=sample[sample.target.str[-2:].astype(int).between(6,9)]
peak=set(zip(sample.site,sample.peak_day))
rows=[];files=[]
for name,time,url in sum(jobs(),[]):
 layer=name.split('_')[0];p=folder/(name+'.png')
 stamp=p.with_suffix('.txt').read_text().strip() if p.is_file() else ''
 good=bool(stamp) and (layer=='im' or time[:19] in stamp)
 pk=str((pd.Timestamp(time)+pd.Timedelta(hours=5)))[:16]
 files.append([time,pk,layer,url,stamp or 'missing / incorrect timestamp',hashlib.sha256(p.read_bytes()).hexdigest()if good else ''])
 if good:
  a=np.asarray(Image.open(p).convert('RGBA'));assert a.shape==(300,360,4)
 for site,i,j,ix in masks:
  if layer!='im' and (site,time[:10])not in peak:continue
  loc=around=gray=None
  if good:
   if layer=='ir108':
    if a[i,j,3]>90:gray=int(a[i,j,0])
   else:
    loc=int(a[i,j,3]>90);around=int((a[ix][:,3]>90).sum())
  rows.append([site,time[:10],pk,layer,int(good),loc,around,len(ix[0]),gray])
x=pd.DataFrame(rows,columns='site utc_day pkt_start layer file_ok visible pixels_around ring_pixels ir_gray'.split())
x.to_csv(dest/'frames.csv.gz',index=False,float_format='%.0f')
f=pd.DataFrame(files,columns=['request_utc','pkt_start','layer','url','server_time','sha256'])
f.to_csv(dest/'frame-sources.csv.gz',index=False)
print('Frames',f.groupby('layer').sha256.agg(['size',lambda a:sum(a!=''),lambda a:a.nunique()]))
print(x.groupby('layer').agg({'file_ok':['size','sum'],'visible':['sum','count'],'ir_gray':'count'}))
