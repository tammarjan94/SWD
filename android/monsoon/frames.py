"""Daily IMERG display and four time samples on each 2023–24 site peak date. Images are evidence only."""
import datetime as dt,sys,hashlib,concurrent.futures as cf,re,json,time,csv,requests
from pathlib import Path
D=Path(__file__).resolve().parents[1]
def jobs():
 dates=[dt.date(y,6,1)+dt.timedelta(days=i) for i in range(122) for y in range(2021,2025)]
 pks=sorted(set(r['peak_day'] for r in csv.DictReader((D/'research/all-months.csv').open()) if r['peak_day'] and '2023'<=r['target'] and 6<=int(r['target'][5:])<=9))
 eu=[]
 for day in pks:
  for h in [0,6,12,18]:
   stamp=day+f'T{h:02}:00:00Z'
   for layer in ['h63','ir108']:
    eu.append((layer+'_'+day+f'_{h:02}',stamp,f'https://view.eumetsat.int/geoserver/ows?service=WMS&version=1.1.1&request=GetMap&layers=msg_iodc:{layer}&styles=&srs=EPSG:4326&bbox=60,23,78,38&width=360&height=300&format=image/png&transparent=true&time={stamp}'))
 im=[('im_'+d.isoformat(),d.isoformat(),f'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&FORMAT=image/png&VERSION=1.1.1&LAYERS=IMERG_Precipitation_Rate&STYLES=&SRS=EPSG:4326&BBOX=60,23,78,38&WIDTH=360&HEIGHT=300&TRANSPARENT=TRUE&TIME={d}')for d in dates]
 return im,eu
def fetch(z):
 name,stamp,url=z
 p=folder/(name+'.png')
 if p.exists() and p.with_suffix('.txt').exists():return
 for k in range(3):
  try:
   r=requests.get(url,timeout=35)
   w=r.headers.get('Warning','')
   if name.startswith('im'):w=r.headers.get('Layer-Time-Actual','') or r.headers.get('Time-Actual','')
   if w and stamp[:19] not in w: err=w;break
   if r.status_code==200 and r.content.startswith(b'\x89PNG'):
    p.write_bytes(r.content);p.with_suffix('.txt').write_text(w or 'No returned time');return
   err=r.status_code
  except Exception as e:err=str(e)[:130]
  time.sleep(1.5+k)
 print(name,err,flush=True)
def batch(task):
 a,n=task
 with cf.ThreadPoolExecutor(n)as pool:
  for j,_ in enumerate(pool.map(fetch,a)):
   if j%60==0:print(a[0][0][:2],j+1,len(a),flush=True)
if __name__=='__main__':
 folder=Path(sys.argv[1]);folder.mkdir(exist_ok=True)
 im,eu=jobs();print(len(im),len(eu),eu[0],flush=True)
 with cf.ThreadPoolExecutor(2)as pool:list(pool.map(batch,[(im,4),(eu,4)]))
