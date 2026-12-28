from download import url
import datetime as dt,sys,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import urllib.request,hashlib
out=Path(sys.argv[1])
def fetch(at):
 f=out/at.strftime('%Y%m%dT%H%M.png')
 if f.exists():return
 for trial in range(3):
  try:
   req=urllib.request.Request(url(at),headers={'User-Agent':'TMD/2.6 (Android weather viewer)'})
   with urllib.request.urlopen(req,timeout=23) as r:
    b=r.read()
    warning=r.headers.get('Warning','')
    if b.startswith(b'\x89PNG') and ('time=' not in warning or at.isoformat() in warning):
     f.write_bytes(b)
     print(f.name,len(b),warning[:115],flush=True)
     return
  except Exception as e:err=str(e)
  time.sleep(2+trial)
 print('Missing',f,flush=True)
with ThreadPoolExecutor(5) as pool:list(pool.map(fetch,[dt.datetime.fromisoformat(d)+dt.timedelta(minutes=15*j) for d in Path(__file__).with_name('extra.txt').read_text().splitlines() for j in range(34)]))
