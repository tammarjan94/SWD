"""Descriptive paired changes and sensitivity to one shared target, after scoring."""
import csv
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'results'
with (root/'All-cases.csv').open() as f: rows=list(csv.DictReader(f))
assert len(rows)==432 and len({(r['site'],r['target']) for r in rows})==432
def count(cases,field,value):
    return sum(row[field]==str(value) for row in cases)
def diff(cases):
    return count(cases,'hit28',1)-count(cases,'hit27',1)
out=[]
for group in ['Development','Held out']:
    cases=[r for r in rows if r['set']==group]
    for target in sorted(set(r['target'] for r in cases)):
        month=[r for r in cases if r['target']==target]
        assert len(month)==18 and len(set(r['delta'] for r in month))==1
        entry=dict(period=group,month=target,log_weight_adjustment=month[0]['delta'],wet_era5=count(month,'obs',2),
                   wet_chirps=count(month,'ch',2),wet_gpcp=count(month,'gpcp',2))
        for key in ['27','28']:
            entry['wet_calls_'+key]=count(month,'call'+key,2)
            entry['wet_called_dry_'+key]=sum(x['obs']=='2' and x['call'+key]=='0' for x in month)
            entry['hits_'+key]=count(month,'hit'+key,1)
        entry.update(recovered=count(month,'result','Recovered'),lost=count(month,'result','Lost'),
                    lost_near=sum(r['result']=='Lost' and r['obs']=='1' for r in month),
                    net_change=diff(month),net_in_remaining_months=diff(cases)-diff(month))
        out.append(entry)
    other=[x['net_in_remaining_months'] for x in out if x['period']==group]
    print(group, 'net hits',diff(cases),'range omitting each target in turn',min(other),max(other))
with (root/'Monthly-diagnostics.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=out[0].keys())
    w.writeheader()
    w.writerows(out)
