"""Build a standalone research viewer. Reuse the unmodified TMD 2.9 Seasonal browser app."""
from pathlib import Path
import json,hashlib
from grids import boxes,lookup
from model import *
import pandas as pd
def meta():
 sites=[]
 for i,s in baseinfo().items():
  month={}
  for mo in range(6,10):
   n,c,p,t=reference(s,mo);month[mo]=dict(norm=n,cuts=c.tolist(),prior=p.tolist(),means=t.tolist())
  sites.append(dict(site=i,place=s['name'].split(' ·')[0],region=['Sindh','Punjab','KP','Balochistan'][i//5],lat=s['lat'],lon=s['lon'],month=month))
 return dict(sites=sites,fit=read(out/'Fits.json')['2024'],boxes=boxes,groups=lookup)
def compact(df):
 return json.loads(df.to_json(orient='records',double_precision=8))
def assemble():
 month=pd.read_csv(out/'Monthly-cases.csv')
 versions=['27','28','29','raw','291']
 cols='site place target region year month obs ch gpcp low high observed_mm ch_mm gpcp_mm new_groups new_reason'.split()
 cols+=[k+s for s in versions for k in ('call','brier','mae','mm','below','near','above')]
 season=pd.read_csv(out/'Seasonal-sites.csv')
 ref=read(here/'outlook2024.json')
 obj=dict(month=compact(month[cols]),season=compact(season),meta=meta(),links=ref['src'])
 data=json.dumps(obj,ensure_ascii=False,allow_nan=False,separators=(',',':')).replace('<','\\u003c')
 page=(here/'page.html.in').read_text().replace('/*CALCULATOR*/',(here/'trial.js').read_text()).replace('/*DATA*/',data)
 app=(root/'TMD-2.9-Seasonal.html').read_text()
 page=page.replace('<!--NEXT-->','<script>'+ (here/'issue.js').read_text()+'</script>')
 page=page.replace('/*APP*/',json.dumps(app,ensure_ascii=False).replace('<','\\u003c'))
 assert '/*APP*/'not in page and '/*DATA*/'not in page
 (root/'TMD-2.9.1.html').write_text(page)
if __name__=='__main__':assemble()
