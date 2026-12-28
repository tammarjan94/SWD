"""Build a self-contained, filterable report from the paired outputs."""
import json,calendar
from pathlib import Path
here=Path(__file__).resolve().parent
def load(p):return json.loads((here/p).read_text())
def idx(z):return {(a['target'],a['site']):a for a in z}
data=load('../app/assets/trials.json')
forecasts=idx(load('../results/predictions.json'))
obs=idx(load('days27.json')+load('observations.json'))
for a in data:
    k=a['target'],a['site']
    for name in ['prob27','prob28']:
        a[name]=[round(v,6) for v in forecasts[k][name]]
    a['rain']=obs[k]['rain']
    assert len(a['rain'])==calendar.monthrange(*map(int,k[0].split('-')))[1]
    assert abs(sum(a['rain'])-a['observed_mm'])<1e-5
assert len(data)==432
text=(here/'report.html.in').read_text().replace('/*REPLACE*/',json.dumps(data,allow_nan=False,separators=(',',':')).replace('</','<\\/'))
(here.parent/'TMD-2.8-Monsoon.html').write_text(text)
print('PASS',len(data),'cases and',sum(len(x['rain']) for x in data),'daily grid totals')
