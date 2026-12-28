"""Join a local first issue with the verified legacy month. Preserve and score all sites."""
import sys,re,math
from datetime import date
from pathlib import Path
from model import *
from grids import lookup
sys.path.insert(0,str(root/'research'))
from saved_month import compute,load
def validate(r):
 a=np.array(r,dtype=float);check(a.shape==(3,) and np.isfinite(a).all()and min(a)>=0 and max(a)<=1 and abs(a.sum()-1)<1e-7,'Invalid probabilities')
 return a
def verify(receipt,original,folder,fetch=False):
 r=read(receipt);rows,versions,y,m=load(original)
 check(versions==['27','28','29'] and r['version']=='2.9.1' and r['mode']=='current','Use an original issue and 2.9 verified export')
 day=date.fromisoformat(r['day'])
 check(r['target']==rows[0]['target']and(day.year,day.month)==(y,m-1)and r['day']==r['calculated'],'Issue and target mismatch')
 files=r['files'];groups={lookup[f['id']]for f in files}
 check(len(files)==len(set(f['id']for f in files)) and len(groups)>=4 and 'aggregate'not in groups,'Invalid roster')
 for f in files:check(lookup[f['id']]==f['group']and 1<=f['day']<=day.day and re.fullmatch('[a-f0-9]{64}',f['sha256']),'Invalid source record')
 new={v['site']:v for v in r['rows']}
 check(len(new)==len(r['rows'])==18 and new.keys()==baseinfo().keys(),'Require 18 distinct sites')
 for v in rows:
  x=new[int(v['site'])];validate(x['raw'])
  if r['originalDay']is not None:
   check(r['originalDay']==v['issued_pkt'] and r['originalDay']<=r['day'],'Paired date changed')
   for tag,field in [('main','main'),('v29','v29')]:
    check(np.allclose(validate(x[tag]),[float(v[field+'_'+k])for k in ['below','near','above']],atol=1e-7,rtol=0),'Original forecast changed')
   validate(x['prob'])
  else:check('prob'not in x,'Unexpected blend')
 table,_,_=compute(original,folder,fetch);assert len(table)==18
 for z in table:
  z['new_issue_pkt']=r['day'];x=new[z['site']]
  for key,label in [('raw','raw'),('prob','291')]:
   if key not in x:continue
   p=validate(x[key]);c=int(p.argmax());z['call'+label]=c
   for field in ['obs','ch','gpcp']:z[field+'_hit'+label]=int(c==z[field]) if z[field]!=''else ''
   z['brier'+label]=float(((p-np.eye(3)[z['obs']])**2).sum()) if z['obs']!=''else ''
 return table
if __name__=='__main__':
 import argparse,csv
 ap=argparse.ArgumentParser(description=__doc__)
 for v in ['receipt','original','folder','output']:ap.add_argument(v,type=Path)
 ap.add_argument('--download',action='store_true');a=ap.parse_args()
 t=verify(a.receipt,a.original,a.folder,a.download)
 with a.output.open('x',newline='')as fh:
  w=csv.DictWriter(fh,fieldnames=t[0]);w.writeheader();w.writerows(t)
 print('Pending ERA5',sum(z['obs']==''for z in t),'of 18. Includes all available CHIRPS and GPCP comparisons.')
