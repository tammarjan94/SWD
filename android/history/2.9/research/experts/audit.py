"""Time cuts, error checks, replay ledger and agreement counts."""
from model import *
import copy,pandas as pd
from pathlib import Path
def audit():
 series=read(here/'forecast.json');sites=baseinfo();fits=read(out/'Fits.json');p=read(out/'Issued.json')
 for yr in range(2020,2025):
  sn=copy.deepcopy(sites)
  for s in sn.values():s['history']['p']=s['history']['p'][:(yr-1980)*12]
  before={k:v for k,v in series.items() if int(k[:4])<=yr}
  for x,y in zip(fit(before,sn,yr)['coef'],fits[str(yr)]['coef'],strict=True):np.testing.assert_allclose(x,y,rtol=1e-11,atol=1e-11)
 print('PASS five fits reproducible with forecasts and rain histories truncated after each training year')
 df=pd.read_csv(out/'Monthly-cases.csv');orig=pd.read_csv(root/'results/2.9/Cases.csv')
 assert len(df)==len(p)==432
 for k in ['target','site','issue','obs','ch','gpcp','call27','call28','call29']:
  assert (df[k]==orig[k]).all()
 for v,r in zip(df.itertuples(),p,strict=True):
  assert v.through==r['through']<v.year and v.target==r['target'] and v.site==r['site']
  for mod,key in [('raw','raw'),('291','prob')]:
   q=np.array(r[key]);assert q.argmax()==getattr(v,'call'+mod) and abs(q.sum()-1)<1e-9 and min(q)>=0
   assert abs(sum((q-np.eye(3)[v.obs])**2)-getattr(v,'brier'+mod))<1e-8
  if v.call291!=v.call27:assert v.call291==v.call29==v.callraw
 for ym,row in series.items():
  assert all(x['date'][:7]==ym[:5]+'0'+str(int(ym[-1])-1) for x in row.values())
  assert all(('season'in x)==(ym.endswith('-06') and int(ym[:4])>=2021)for x in row.values())
 a=read(root/'results/predictions.json')[-1];t=read(root/'results/2.9/Forecasts.json')[-1]
 args=sites[a['site']],a['target'],fits['2024'],a['prob27'],t['prob29'],a['mm27']
 missing=forecast({},*args);assert missing['reason']=='Unavailable' and int(np.argmax(missing['prob']))==int(np.argmax(a['prob27']))
 try:forecast(series['2026-08'],*args)
 except ValueError:pass
 else:raise AssertionError('wrong issue accepted')
 sub=df[df.year>2024]
 assert [int((sub.obs==sub['call'+k]).sum())for k in ['27','28','29','raw','291']]==[76,69,74,80,73]
 assert len(sub)==144 and (sub.all_old_miss & (sub.hitraw==1)).sum()==13
 print('PASS all original dates, sites, ERA5, CHIRPS, GPCP and legacy calls retained. Checked new probabilities, Brier errors, votes, missing and misdated inputs.')
 f=pd.read_csv(out/'Seasonal-sites.csv');x=f[f.year==2024]
 for name in ('Normal','Model median','NMME May'):
  assert len(f[f.model==name])==384
 for k in x.model.unique():
  z=x[x.model==k]
  assert len(z)==64 and z.gauge_hit.count()==45 and z.full_hit.count()==36 and z.chirp_hit.count()==z.chirps_hit.count()==64
 assert len(f[f.year!=2024])==5*64*3
 assert all(r['date']<='2024-05-25' for r in series['2024-06'].values())
 print('PASS 64-site common coverage, 45 class checks, 36 full checks, 2024-only human inputs. No target-month forecast used in the May season.')
if __name__=='__main__':audit()
