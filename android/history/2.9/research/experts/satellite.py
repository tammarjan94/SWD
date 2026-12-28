"""Optional fresh extraction for the 64-station JJAS check. The compact series is included."""
from pathlib import Path
import argparse, json, hashlib
import numpy as np
import rasterio as rio
from rasterio.windows import Window
from datetime import date
here=Path(__file__).resolve().parent
def digest(p):
 with open(p,'rb')as fh:return hashlib.file_digest(fh,'sha256').hexdigest()
def extract(dirs,monthly=None):
 sites=json.loads((here/'outlook2024.json').read_text())['sites']
 result={};manifest=[];checks=[]
 def tile(p):
  with rio.open(p)as d:
   assert d.width==7200 and d.height==2400 and d.crs.to_epsg()==4326 and np.allclose(tuple(d.transform)[:6],[.05,0,-180,0,-.05,60])
   return d.read(1,window=Window(4800,420,380,330),masked=True).astype(float).filled(np.nan)
 def values(g):
  rows=[]
  for s in sites:
   i,j=round((39-s['lat'])*20),round((s['lon']-60)*20)
   sub=g[i-1:i+1,j-1:j+1]; w=np.cos(np.deg2rad(39-(np.array([i-1,i])+.5)*.05))[:,None]
   ok=np.isfinite(sub)&(sub>=0)
   assert ok.any() and np.max(sub[ok])<20000
   rows.append(float((np.where(ok,sub,0)*w).sum()/(w*ok).sum()))
  return np.array(rows)
 for prod,k in [('chirp',1),('chirps',2)]:
  ar=[]
  for yr in range(1991,2027):
   file=f'{prod}-v3.0.{yr}.06070809.tif'
   p=next(d/file for d in dirs if (d/file).exists())
   url=f'https://data.chc.ucsb.edu/products/{prod.upper()}/v3.0/4-monthly/global/tifs/{file}'
   manifest.append(digest(p)+'  '+url)
   a=values(tile(p));ar.append(a)
   if prod=='chirps' and yr>=2021 and monthly:
    m=sum(tile(monthly/f'chirps-v3.0.{yr}.{i:02d}.cog')for i in (6,7,8,9))
    diff=float(abs(values(m)-a).max());checks.append(diff);assert diff<.001,(yr,diff)
  assert len(set(tuple(t) for t in ar))==36
  norm=np.mean(ar[:30],axis=0);assert min(norm)>0
  assert np.max(abs(norm-[s['grid'][k][1]for s in sites]))<1e-5
  assert np.max(abs(ar[33]-[s['grid'][k][0]for s in sites]))<1e-5
  result[prod]=np.round(ar,8).tolist()
 print('PASS 72 four-month grids, 1991–2026. 2024 matches both prior checks.')
 if checks:print('Largest difference vs sum of four monthly CHIRPS tiles across all 384 site-seasons (mm)',max(checks))
 (here/'satellite.json').write_text(json.dumps(result,separators=(',',':'),allow_nan=False))
 (here/'satellite.sha256').write_text('\n'.join(manifest)+'\n')
if __name__=='__main__':
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('folders',nargs='+',type=Path);ap.add_argument('--monthly',type=Path)
 args=ap.parse_args();extract(args.folders,args.monthly)
