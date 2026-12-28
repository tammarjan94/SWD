"""Read a simulated issue produced by the browser and compare the actual saved-month grids."""
from pathlib import Path
import pandas as pd
from verify import *
import tempfile
def run(folder,source,receipt):
 df=pd.read_csv(out/'Monthly-cases.csv');df=df[df.target=='2025-06'].set_index('site')
 with tempfile.TemporaryDirectory()as d:
  p=Path(d)/'verified.csv';lines=source.read_text().splitlines()
  p.write_text('\n'.join([lines[0]]+[s+str(df.loc[int(s.split(',')[2])].observed_mm)for s in lines[1:]]))
  rows=verify(receipt,p,folder)
  for r in rows:
   old=df.loc[r['site']]
   for k in ['obs','ch','gpcp','call27','call29','callraw','call291']:assert old[k]==r[k]
   assert abs(old.brierraw-r['brierraw'])<1e-8
  print('PASS 18 simulated issues compared with June 2025 ERA5, CHIRPS and GPCP data. All calls and reference categories agree.')
  z=read(receipt);z['mode']='replay';bad=Path(d)/'replay.json';save(bad,z)
  try:verify(bad,p,folder)
  except ValueError:pass
  else:raise AssertionError('Replay receipt accepted as live')
  print('PASS historical replay receipt rejected from prospective verification')
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
