from pathlib import Path
import datetime as dt,os,re,sys,math,time
from concurrent.futures import ThreadPoolExecutor
def stamp(at):return at.strftime('%Y-%m-%dT%H:%M:%SZ')
def url(at,lat=31.5204,lon=74.3587,id='msg_iodc:h63',n=161):
 dy=161*2/222.39; dx=dy/math.cos(math.radians(lat))
 b=','.join(f'{v:.6f}' for v in [lon-dx,lat-dy,lon+dx,lat+dy])
 return f'https://view.eumetsat.int/geoserver/ows?service=WMS&version=1.1.1&request=GetMap&layers={id}&styles=&srs=EPSG:4326&bbox={b}&width={n}&height={n}&format=image/png&transparent=true&time={stamp(at)}'
def get(at):
 import requests
 root=Path('h');root.mkdir(exist_ok=True)
 file=root/at.strftime('%Y%m%dT%H%M.png')
 if file.exists():return
 try:
  r=requests.get(url(at),timeout=25)
  warning=r.headers.get('Warning','')
  print(str(file),r.status_code,len(r.content),warning[:120],flush=True)
  if not r.content.startswith(b'\x89PNG') or ('time=' in warning and stamp(at)[:19] not in warning):return
  file.write_bytes(r.content)
 except Exception as e:print(str(file),str(e)[:80],flush=True)
if __name__=='__main__':
 with ThreadPoolExecutor(5) as pool:list(pool.map(get,[dt.datetime.fromisoformat(d)+dt.timedelta(minutes=15*j) for d in sys.argv[2:] for j in range(int(sys.argv[1]))]))
