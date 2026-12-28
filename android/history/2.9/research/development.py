"""Regenerate the key development comparisons without reading the newer outcomes."""
import csv, json,math,statistics
from pathlib import Path
base=Path(__file__).resolve().parent
archive=list(csv.DictReader((base/'tmd27.csv').open()))
assert len(archive)==288 and all('2021'<=r['target'][:4]<='2024' for r in archive)
d=json.loads((base/'fields.json').read_text())
def cap(x,v):return min(max(x,-v),v)
def score(rule,strength):
    rows=[]
    for row in archive:
        y=int(row['observed']);i=int(row['site'])
        a=d[row['target']]
        n=a['NMMEprate'][1];c=a['CFSv2prate'][1]
        assert abs(n['local'][i]-float(row['nmme_mm_delta']))<.00051
        assert abs(c['local'][i]-float(row['cfs_mm_delta']))<.00051
        terms=[cap(c['box']['coast']/16,1.5),cap(n['box']['arabian']/16,1.5),cap(a['NMMEprate'][0]['box']['punjab']/18,1.5)]
        shift=cap(strength*sum(terms)/3,.55)
        if rule=='unanimous wet' and shift>0 and min(terms)<=0:shift=0
        if rule=='both unanimous' and min(terms)<0<max(terms):shift=0
        if rule=='dry only':shift=min(0,shift)
        if rule=='restrained wet':shift=min(.1,shift)
        if rule=='plains wet gate' and shift>0 and terms[2]<0:shift=0
        weights=[float(row['new_'+k])*math.exp((j-1)*shift) for j,k in enumerate(('below','near','above'))]
        pick=weights.index(max(weights))
        loss=sum((v/sum(weights)-(j==y))**2 for j,v in enumerate(weights))
        rows.append((int(row['year']),row['region'],y,pick,loss))
    return {'rule':rule,'gain':strength,'hits':sum(y==p for _,_,y,p,_ in rows),
        **{f'hits_{k}':sum(y==p and y==k for _,_,y,p,_ in rows) for k in (0,1,2)},
        'false_alarms':sum(p==2 and y!=2 for _,_,y,p,_ in rows),'wet_misses':sum(p!=2 and y==2 for _,_,y,p,_ in rows),
        'opposites':sum(abs(p-y)==2 for _,_,y,p,_ in rows),'brier':round(statistics.mean(r[-1] for r in rows),7),
        **{str(k):sum((year==k or area==k) and y==p for year,area,y,p,_ in rows) for k in (2021,2022,2023,2024,'Sindh','Punjab','KP','Balochistan')}}
rows=[score('baseline',0)]+[score('unanimous wet',.55)]
rows +=[score('symmetric',k) for k in (.25,.4,.55,.7)]
rows +=[score('both unanimous',k) for k in (.45,.55,.7)]
rows +=[score('plains wet gate',k) for k in (.35,.55,.75)]
rows +=[score('unanimous wet',k) for k in (.35,.75)]
rows +=[score(k,.55) for k in ('dry only','restrained wet')]
assert (rows[0]['hits'],rows[1]['hits'])==(129,148)
with (base.parent/'results/Development-comparisons.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=rows[0].keys());writer.writeheader();writer.writerows(rows)
print('PASS 576 current-issue local rainfall anomalies vs archive, baseline 129 and trial 148.')
