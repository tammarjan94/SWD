"""Extend the December outlook using archived area means and the unmodified annual model."""
from pathlib import Path
import json,sys
D=Path(__file__).resolve().parent
sys.path.insert(0,str(D.parent/'annual'))
import model as M,brief as B
data=json.loads((D/'split.json').read_text())
assert len(M.R)==24
M.R.extend(data['regions'])
for k,v in data['history'].items():
    assert len(M.G[k])==24
    M.G[k].extend(v)
months=M.C['202612']['months']
for k,v in data['issue'].items():
    for field in ('r','t'):months[k][field].extend(v[field])
    assert set(v['models'])==set(months[k]['models'])
    for name,w in v['models'].items():months[k]['models'][name].extend(w)
watch=B.watch
def extended(i,p):
    if i==24 and p in (6,7,8,9,15):
        return 'Moist onshore winds can reach the lower Indus plain when a monsoon low moves west. A weaker inflow can confine heavier rain to the coast.'
    return watch(3 if i>=24 else i,p)
B.watch=extended
A=D.parent/'app/assets'
reg=json.loads((A/'annual.json').read_text())
extra=[dict(**M.R[i],periods=[B.make(i,p)for p in range(17)]) for i in [24,25]]
for i,row in enumerate(reg):
    for p,fc in enumerate(row['periods']):
        assert abs(M.forecast(2027,p,i)['mm']-fc['mm'])<1e-7
out=dict(extra=extra,temperature=[[round(float(v['t'][i]),4) for k,v in sorted(months.items())]for i in range(26)])
assert len(out['temperature'][0])==8
(A/'zones.json').write_text(json.dumps(out,ensure_ascii=False,allow_nan=False,separators=(',',':')))
print('408 legacy amounts verified, 34 new outlooks',[(x['name'],round(x['periods'][15]['mm'],1))for x in extra])
