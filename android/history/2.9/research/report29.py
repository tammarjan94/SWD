"""Extend the original 2.8 portable report with 2.9, exact transfer checks and a season log."""
import csv,json
from score29 import calculate,base,out,index
rows=calculate()
other=index(list(csv.DictReader((out/'Nearby-exact.csv').open())))
extra_names=['NMME-direct','NMME-calibrated','CFS-pilot','Submitted 3-class','3-class with MJO']
extra={}
for filename in ('Predictions.csv','MJO-predictions.csv'):
    with (base/'results/ensemble'/filename).open() as stream:
        for item in csv.DictReader(stream):
            if int(item['year'])<2021 or item['model'] not in extra_names:continue
            key=(item['target'],int(item['site']),item['model'])
            assert key not in extra
            extra[key]=[int(item['call']),round(float(item['brier']),9),int(item['source']=='climatology fallback')]
assert len(extra)==len(rows)*len(extra_names)
for r in rows:
    r['extra']=[extra[r['target'],r['site'],name] for name in extra_names]
    q=other[r['target'],r['site']]
    r.update(nearby=int(q['obs']),km=float(q['offset_km']),offsetmm=float(q['total']))
    for k in list(r):
        if k.startswith(('below','near2','above','log_')):del r[k]
text=(base/'research/report29.html.in').read_text().replace('/*REPLACE*/',json.dumps(rows,allow_nan=False,separators=(',',':')).replace('</','<\\/'))
assert len(rows)==432 and sum(len(r['rain']) for r in rows)==13176
(base/'TMD-2.9-Monsoon.html').write_text(text)
