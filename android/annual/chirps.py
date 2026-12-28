from pathlib import Path
import subprocess,os,struct,concurrent.futures as cf,re,time,hashlib
import numpy as np,rasterio as rio
from rasterio.windows import Window
import warnings
def byte_ranges(url,segments):
 cmd=['curl','-fsSL','--max-time','520','-r',','.join(str(a)+'-'+str(b) for a,b in segments),'-D','-',url]
 r=subprocess.run(cmd,capture_output=True,check=True).stdout
 out={};n=0
 for match in re.finditer(rb'(?i)content-range: *bytes (\d+)-(\d+)/(\d+)',r):
  start,end,n=map(int,match.groups());i=r.index(b'\r\n\r\n',match.end())+4
  out[start,end]=r[i:i+end-start+1];assert len(out[start,end])==end-start+1
 assert set(out.keys())==set(segments),[len(r),r[:100]]
 return out,n
def one(ym):
 y,m=ym
 name=f'chirps-v3.0.{y}.{m:02d}.cog'
 target=Path(f'slices/{y}{m:02d}.npy')
 if target.exists():return True
 for attempt in range(3):
  try:
   if Path(name).exists():src=Path(name)
   else:
    url='https://data.chc.ucsb.edu/products/CHIRPS/v3.0/monthly/global/cogs/'+name
    src=Path('slices')/(name+'.tif')
    a,n=byte_ranges(url,[(0,8191)]);b=a[0,8191]
    assert b[:4]==b'II*\0'
    i=struct.unpack_from('<I',b,4)[0];entries=struct.unpack_from('<H',b,i)[0]
    t={}
    for j in range(entries):
     key,typ,count,val=struct.unpack_from('<HHII',b,i+2+12*j)
     t[key]=struct.unpack_from('<75I',b,val) if key in [324,325] and count==75 and typ==4 else val
    assert [t[k]for k in [256,257,322,323]]==[7200,2400,512,512]
    seg=[(t[324][p]-4,t[324][p+1]+t[325][p+1]+3)for p in [9,24]]
    if attempt==2:
     for s in seg:a.update(byte_ranges(url,[s])[0])
    else:
     c,size=byte_ranges(url,seg);assert n==size;a.update(c)
    with open(src,'wb')as f:
     f.truncate(n)
     for (s,e),q in a.items():f.seek(s);f.write(q)
   with rio.open(src)as z:
    assert np.allclose(tuple(z.transform)[:6],[.05,0,-180,0,-.05,60])
    v=z.read(1,window=Window(4800,420,380,330),masked=True).astype('float32').filled(np.nan)
    assert v.shape==(330,380) and np.nanmax(v)<15000 and np.nanmax(v)>5 and (v>=0).mean()>.6
   if src.name.endswith('.tif'):src.unlink()
   np.save(target,v);print('OK',ym,flush=True);return True
  except Exception as e:
   print('retry',ym,str(e)[:135],flush=True);time.sleep(2)
 return False
if __name__=='__main__':
 Path('slices').mkdir(exist_ok=True)
 seq=[(y,m)for y in range(2026,1980,-1)for m in [1,2,3,4,5,10,11,12] if (y,m)<=(2026,9) and (y<=2010 or y>=2019)]
 with cf.ThreadPoolExecutor(4)as es:print('Total',sum(es.map(one,seq)),len(seq))
