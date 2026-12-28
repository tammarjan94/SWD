"""Compare frozen float cutoffs with exact linear terciles in tenths of a millimetre."""
from pathlib import Path
import csv,json
from fractions import Fraction
base=Path(__file__).resolve().parents[1];out=base/'results/2.9'
def exact(vals):
    a=sorted(int(round(v*10)) for v in vals)
    assert len(a)==30
    # ranks 9+2/3 and 19+1/3 (zero based)
    return Fraction(a[9]+2*a[10],30),Fraction(2*a[19]+a[20],30)
def label(q,lo,hi):
    q=Fraction(str(q));return 0 if q<lo else 2 if q>hi else 1
def keyed(path):return {s['site']:s for s in json.loads((base/path).read_text())}
src=keyed('app/assets/sites.json');near=keyed('research/offsetrain.json')
pred={(p['site'],p['target']):p for p in json.loads((base/'results/predictions.json').read_text())}
new={(p['site'],p['target']):p for p in json.loads((out/'Forecasts.json').read_text())}
differences=[]
for group,name in [('Anchor','Cases'),('Offset','Nearby-cells')]:
    rows=list(csv.DictReader((out/(name+'.csv')).open()))
    assert len(rows)==432
    for r in rows:
        site,t=int(r['site']),r['target']
        if group=='Anchor':
            v=src[site]['history']['p'][int(t[-2:])-1:360:12];q=r['observed_mm']
        else:
            v=[near[site]['totals'][str(y)+t[4:]] for y in range(1981,2011)];q=r['total']
        lo,hi=exact(v);y=label(q,lo,hi)
        if y!=int(r['obs']):
            differences.append(dict(group=group,target=t,site=site,total=q,frozen_low=r['low'],frozen_high=r['high'],
              exact_low=str(lo),exact_high=str(hi),frozen=r['obs'],exact=y))
        if group=='Offset':
            r.update(low=float(lo),high=float(hi),obs=y)
            for k in ['27','28','29']:
                probs=(new if k=='29' else pred)[site,t]['prob'+k]
                r['hit'+k]=int(int(r['call'+k])==y)
                r['brier'+k]=sum((v-int(i==y))**2 for i,v in enumerate(probs))
    if group=='Offset':
        with (out/'Nearby-exact.csv').open('w',newline='') as f:
            w=csv.DictWriter(f,fieldnames=rows[0]);w.writeheader();w.writerows(rows)
        for a in [rows[:288],rows[288:]]:
            print('Exact nearby results',len(a),[sum(r['hit'+k] for r in a) for k in ('27','28','29')])
print('All changed labels',differences)
assert len(differences)==1 and differences[0]['group']=='Offset' and differences[0]['target']=='2021-06'
with (out/'Boundary-check.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=differences[0]);w.writeheader();w.writerows(differences)
