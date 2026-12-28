"""Retrieve pinned public inputs for the East/Central calendar rebuild."""
import hashlib,sys,urllib.request,concurrent.futures as ft,shutil
from pathlib import Path
a=Path(__file__).resolve().parents[1]/'android/annual'
def manifest():
 yield 'admin.zip','ae98370d142a166647e786f9c6011ce8ccabe210d8746cb0d23c2dfb1fc8d5ec','https://data.humdata.org/dataset/a64d1ff2-7158-48c7-887d-6af69ce21906/resource/65ca8eca-f530-41c7-ba74-460881fc66eb/download/pak_admin_boundaries.geojson.zip'
 seen=set()
 for name in ['summer-gpcc','CPC','GPCC']:
  for l in (a/'data'/(name+'.sha256')).read_text().splitlines():
   d,u=l.split();key=u.split('/')[-1]
   if name=='CPC' and not ('202612' in u and ('prate' in u or 'tmp2m' in u) or '120800/NMME.prate' in u):continue
   if key not in seen:yield key,d,u
   seen.add(key)
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def one(pair):
 name,d,u=pair;p=dest/name
 if p.exists() and digest(p)==d:return
 q=p.with_suffix('.part')
 with urllib.request.urlopen(u,timeout=180) as r,q.open('wb') as f:shutil.copyfileobj(r,f)
 if digest(q)!=d:raise ValueError('Hash mismatch: '+name)
 q.replace(p)
 print('Verified',name,flush=True)
if __name__=='__main__':
 dest=Path(sys.argv[1]);dest.mkdir(exist_ok=True)
 with ft.ThreadPoolExecutor(4)as t:list(t.map(one,manifest()))
