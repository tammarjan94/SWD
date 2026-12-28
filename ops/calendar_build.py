"""Derive separate calendars and independent verification without editing frozen or annual assets."""
from pathlib import Path
import sys,csv,json
from statistics import mean
D=Path(__file__).resolve().parent
A=D.parent/'android'
sys.path.insert(0,str(A/'annual'))
import model as M,brief as B
read=lambda f:json.loads(f.read_text())
split=read(D/'partition.json')
assert len(split['history'])==549
areas=read(D/'source/areas.json')
province=dict(weights={r['id']:r['share'] for r in areas[1:]},history={})
checks=list(csv.DictReader((D/'source/overall.csv').open()))
assert len(checks)==150
for year in range(2012,2027):
 v=[next(r for r in checks if int(r['year'])==year and r['target']==m)for m in ['JJAS','Jun','Jul','Aug','Sep']]
 province['history'][year]={k:[float(r[k]) for r in v] for k in ['lo','hi','actual_mm']}
# Append in memory only, preserving all original indices for baseline checks.
M.R.extend(split['regions'])
for k,row in split['history'].items():
 a=M.G.setdefault(k,[None]*24)
 assert len(a)==24
 a.extend(row)
for cycle,data in split['issue'].items():
 for k,v in data.items():
  z=M.C[cycle]['months'][k]
  for s in ['t','r']:
   if s in v:z[s].extend(v[s])
  for name,w in v['models'].items():z['models'][name].extend(w)
watch=B.watch
def adapted(i,p):
 if i==25 and p in (6,7,8,9,15):
  return 'A low moving inland can draw Arabian Sea moisture into the central Indus plain. A shift towards the coast can leave the interior drier.'
 return watch(2 if i==24 else 0,p)
B.watch=adapted
out={'areas':[],'province':province}
with (D/'calendar-replay.csv').open('w') as f:
 writer=csv.writer(f);writer.writerow(['Area','Target year','Method','Expected mm','GPCC mm','Leading category','Observed category','Correct category','Absolute error mm'])
 for i in [24,25]:
  reg={**M.R[i],'periods':[B.make(i,p) for p in range(17)],'temperature':[v['t'][i] for v in M.C['202612']['months'].values()]}
  print(reg['name'],reg['districts'],'JJAS 2027, mm',reg['periods'][15]['mm'])
  reg['scores']=[]
  for years,method in [(range(2012,2019),'History only'),(range(2019,2027),'December calendar')]:
   err=[];hits=0
   for y in years:
    pred=M.forecast(y,15,i)
    assert max(pred['years'])<=y-2
    assert pred['known']==([6,7,8] if y>=2019 else [])
    actual=M.total(M.G,y,15,i);k=M.cat(actual,pred['lo'],pred['hi'])
    hits+=int(k==pred['k']);err.append(abs(pred['mm']-actual))
    writer.writerow([reg['name'],y,method,pred['mm'],actual,M.LABEL[pred['k']],M.LABEL[k],int(k==pred['k']),err[-1]])
   reg['scores'].append(dict(method=method,n=len(err),hits=hits,mae=mean(err)))
  print(reg['scores']);out['areas'].append(reg)
raw=read(A/'app/assets/annual.json')+read(A/'app/assets/zones.json')['extra']
raw[2]=out['areas'][0];raw.append(out['areas'][1])
districts=[d for i in [1,2,24,4,5,25,26] for d in raw[i]['districts']]
assert sorted(districts)==sorted(r['District'] for r in csv.DictReader((D/'districts.csv').open())) and len(set(districts))==29
for r in out['areas']:
 for p in r['periods']:
  assert p['issue']=='2026-12-07' and abs(sum(p['p'])-1)<1e-9 and p['mm']>=0
for dest in [A/'app/assets',D.parent/'web/public']:
 (dest/'sindh.json').write_text(json.dumps(out,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n')
print('PASS 34 new calendar estimates, 30 independent area-year rows. Overall Sindh is unchanged.')
