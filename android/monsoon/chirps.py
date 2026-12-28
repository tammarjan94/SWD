"""CHIRPS v3 monthly sampling. Download only the TIFF strips spanning Pakistan, plus metadata."""
from pathlib import Path
import concurrent.futures as cf,requests,struct,re,hashlib,numpy as np,sys,os,time
import rasterio as rio
from rasterio.windows import Window
import json
folder=Path(sys.argv[1]);folder.mkdir(exist_ok=True)
sites=json.loads((Path(__file__).resolve().parents[1]/'app/assets/sites.json').read_text())
def single(ym):
 url=f'https://data.chc.ucsb.edu/products/CHIRPS/v3.0/monthly/global/tifs/chirps-v3.0.{ym}.tif'
 dest=folder/(ym+'.json')
 if dest.is_file():return
 p=folder/(ym+'.tif')
 def grab(span):
  r=requests.get(url,headers={'Range':'bytes='+span,'Accept-Encoding':'identity'},timeout=65)
  if r.status_code==200 and r.content[:2]==b'II':return 0,len(r.content),r.content
  assert r.status_code==206,r.status_code
  s,e,n=map(int,re.fullmatch('bytes (\\d+)-(\\d+)/(\\d+)',r.headers['Content-Range']).groups())
  assert len(r.content)==e-s+1
  return s,n,r.content
 for trial in range(3):
  try:
   start,size,b=grab('-65536')
   if start:
    # Find the unambiguous classic TIFF directory in the returned tail.
    match=b.find(b'\x00\x01\x03\x00\x01\x00\x00\x00\x20\x1c\x00\x00\x01\x01')
    if match<2:
     _,_,head=grab('0-7'); assert head[:4]==b'II*\0'
     match=struct.unpack_from('<I',head,4)[0]-start+2
    directory=match-2
    tags={k:(d,n,v) for k,d,n,v in [struct.unpack_from('<HHII',b,match+12*j) for j in range(struct.unpack_from('<H',b,directory)[0])]}
    assert tags[256][2]==7200 and tags[257][2]==2400 and tags[278][2]==1
    def arr(k):
     dtype,num,v=tags[k];assert num==2400 and dtype in [3,4]
     return struct.unpack_from('<2400'+('I' if dtype==4 else 'H'),b,v-start)
    offs=arr(273);cnt=arr(279)
    low,high=offs[440],offs[739]+cnt[739]-1
    pos,n,z=grab(f'{low}-{high}');assert n==size
    with p.open('wb')as f:
     f.write(b'II*\0'+struct.pack('<I',start+directory));f.seek(start);f.write(b);f.seek(pos);f.write(z)
   else:p.write_bytes(b)
   with rio.open(p) as f:
    assert f.width==7200 and f.height==2400 and f.transform.f==-60*-1 and f.transform.c==-180
    a=f.read(1,window=Window(4800,440,400,300));assert np.isfinite(a).all()
    out={'url':url,'window_sha256':hashlib.sha256(a.tobytes()).hexdigest(),'samples':{}}
    for row in sites:
     y,x=f.index(row['lon'],row['lat']); j,i=y-440,x-4800
     value=float(a[j,i]);patch=a[j-1:j+2,i-1:i+2];good=patch[(patch>=0)&(patch<5000)]
     out['samples'][row['site']]=[value if 0<=value<5000 else None,float(good.mean()) if len(good) else None,len(good)]
   dest.write_text(json.dumps(out));p.unlink();return
  except Exception as e:
   print(ym,trial,type(e).__name__,str(e)[:70],flush=True);time.sleep(2+trial)
if __name__=='__main__':
 keys=[f'{y}.{m:02}' for y in [2021,2022,2023,2024,*range(1981,2011)] for m in range(6,10)]
 if sys.argv[2:]:keys=sys.argv[2:]
 with cf.ThreadPoolExecutor(4)as pool:
  for j,_ in enumerate(pool.map(single,keys)):
   if j%10==0:print('processed',j+1,flush=True)
