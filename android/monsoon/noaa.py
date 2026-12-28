"""Retrieve adjusted 00Z daily CMORPH only for the four study monsoons."""
import datetime as dt,hashlib,requests,sys,concurrent.futures as cf,time
from pathlib import Path
path=Path(sys.argv[1]);path.mkdir(exist_ok=True)
def url(t):
 return f'https://www.ncei.noaa.gov/data/cmorph-high-resolution-global-precipitation-estimates/access/daily/0.25deg/{t:%Y/%m}/CMORPH_V1.0_ADJ_0.25deg-DLY_00Z_{t:%Y%m%d}.nc'
def get(t):
 p=path/(t.isoformat()+'.nc')
 if p.exists(): return
 for trial in range(3):
  try:
   r=requests.get(url(t),timeout=30)
   if r.status_code==200 and r.content.startswith(b'\x89HDF'):
    p.write_bytes(r.content);return
   err=r.status_code
  except Exception as e:err=str(e)[:90]
  time.sleep(2*(trial+1))
 print(t,err,flush=True)
dates=[dt.date(y,6,1)+dt.timedelta(days=i) for i in range(122) for y in range(2021,2025)]
if __name__=='__main__':
 with cf.ThreadPoolExecutor(5) as pool:
  for i,_ in enumerate(pool.map(get,dates)):
   if i%50==0:print('Processed',i+1,flush=True)
