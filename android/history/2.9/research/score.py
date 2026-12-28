"""Paired, full-coverage scoring. Only the primary ERA5 category determines a hit."""
from pathlib import Path
import csv,json,math,statistics,collections,hashlib
here=Path(__file__).resolve().parent;base=here.parent;out=base/'results'
def read(path):return json.loads(path.read_text())
def idx(rows):return {(r['target'],int(r['site'])):r for r in rows}
P=read(out/'predictions.json');prior=idx(csv.DictReader((here/'tmd27.csv').open()))
new=idx(read(here/'observations.json')); assert len(new)==144 and len(prior)==288
def best(v):return v.index(max(v))
def cat(x,l):return 0 if x<l[0] else 2 if x>l[1] else 1
def hit(x,k,ref='obs'):return x['call'+k]==x[ref]
def mean(l):return statistics.mean(l)
def write(path,r):
    with path.open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=r[0].keys());w.writeheader()
        for v in r:w.writerow({k:round(a,8) if isinstance(a,float) else a for k,a in v.items()})
rows=[];audit=[]
for item in P:
    t,i=item['target'],item['site'];r=prior['2024-'+t[-2:],i]; key=t,i
    if key in prior:
        h=prior[key]; rain=float(h['actual']);ch=float(h['chirps3_mm']);g=float(h['gpcp_value']);chc=int(h['ch_class']);gc=int(h['gpcp_class'])
        assert int(h['new_pick'])==best(item['prob27'])
        assert int(h['observed'])==cat(rain,item['cuts'])
    else:
        h=new[key];rain=h['actual'];ch=h['chirps'];g=h['gpcp'];chc=h['ch_class'];gc=h['gpcp_class']
    y=cat(rain,item['cuts'])
    m={'set':'Development' if key in prior else 'Held out','target':t,'site':i,'place':r['place'],'region':r['region'],
       'issue':item['issue'],'observed_mm':rain,'normal':item['norm'],'low':item['cuts'][0],'high':item['cuts'][1],
       'obs':y,'ch':chc,'ch_mm':ch,'gpcp':gc,'gpcp_mm':g,'coast':item['coast'],'arabian':item['arabian'],
       'plains':item['plains'],'delta':item['delta'],'blocked':item['blocked']}
    for k in ['27','28']:
        p=item['prob'+k];mm=item['mm'+k];pred=best(p)
        assert abs(sum(p)-1)<1e-6 and min(p)>=0 and math.isfinite(mm)
        m.update({'call'+k:pred,'mm'+k:mm,'hit'+k:int(y==pred),'mae'+k:abs(mm-rain),
             'brier'+k:sum((a-int(j==y))**2 for j,a in enumerate(p)),**{s+k:v for s,v in zip(('below','near','above'),p)}})
    m['result']=['Lost','Both missed' if not m['hit28'] else 'Both correct','Recovered'][1+m['hit28']-m['hit27']]
    rows.append(m)
    audit.append({k:round(v,6) if isinstance(v,float) else v for k,v in m.items() if k not in ('mae27','mae28','near27','near28','above27','above28','below27','below28')})
assert len(idx(rows))==len(rows)==432 and set(idx(rows))==set(prior)|set(new)
assert len(set(r['site'] for r in rows))==18
for t in set(r['target'] for r in rows): assert sum(r['target']==t for r in rows)==18
write(out/'All-cases.csv',rows)
(base/'app/assets/trials.json').write_text(json.dumps(audit,separators=(',',':'),allow_nan=False))
def grouped(sample,label,key,v,rr):
    m={'set':sample,'group':label,'key':key,'n':len(rr),'hits_for_90':math.ceil(.9*len(rr))}
    for k in ['27','28']:
        count=lambda fn:sum(fn(x) for x in rr)
        hits=count(lambda x:hit(x,k));wet=count(lambda x:x['call'+k]==2)
        z={'hits':hits,'rate_pct':100*hits/len(rr),'mae':mean(x['mae'+k] for x in rr),
            'brier':mean(x['brier'+k] for x in rr),'wet_calls':wet,'false_alarms':count(lambda x:x['call'+k]==2 and x['obs']!=2),
            'wet_misses':count(lambda x:x['call'+k]!=2 and x['obs']==2),
            'opposite':count(lambda x:abs(x['call'+k]-x['obs'])==2),'ch_hits':count(lambda x:hit(x,k,'ch')),
            'gpcp_hits':count(lambda x:hit(x,k,'gpcp'))}
        for name,value in z.items():m[name+k]=value
    m['gains']=count(lambda x:x['result']=='Recovered');m['losses']=count(lambda x:x['result']=='Lost')
    m['ch_era5']=count(lambda x:x['obs']==x['ch']);m['gpcp_era5']=count(lambda x:x['obs']==x['gpcp'])
    return m
groups=[]
for sample in ['Development','Held out']:
    a=[r for r in rows if r['set']==sample]
    for field,fn in [('Overall',lambda x:'JJAS'),('Region',lambda x:x['region']),('Year',lambda x:x['target'][:4]),
                     ('Month',lambda x:x['target'][-2:]),('Class',lambda x:x['obs']),('Place',lambda x:x['place']),('Target',lambda x:x['target'])]:
        for k in dict.fromkeys(map(fn,a)):
            m=grouped(sample,field,k,None,[x for x in a if fn(x)==k])
            if field=='Overall':print(m)
            if field in ('Region','Year','Class'):print(k,m['n'],m['hits27'],m['hits28'])
            groups.append(m)
write(out/'Group-scores.csv',groups)
