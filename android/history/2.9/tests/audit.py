"""Read the deliverables independently of the forecast and scoring modules."""
import calendar,csv,json,math,statistics,zipfile,hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]
report=root/'results/2.9'
def table(name):
    with (report/(name+'.csv')).open() as f:return list(csv.DictReader(f))
def read(name):return json.loads((root/name).read_text())
def key(x):return (x['target'],int(x['site']))
def index(seq):
    d={key(x):x for x in seq}
    assert len(d)==len(seq)
    return d
def near(a,b):assert abs(float(a)-float(b))<1e-8,(a,b)
def cls(p,x):return 0 if x<float(p[0]) else 2 if x>float(p[1]) else 1
def crc(path):return hashlib.sha256(path.read_bytes()).hexdigest()
app=root/'app'
with zipfile.ZipFile(root/'TMD-2.9-Lab.apk') as z:
    assert z.testzip() is None and len(z.namelist())==len(set(z.namelist()))
    n=0
    for f in app.rglob('*'):
        if f.is_file() and f.name!='AndroidManifest.xml':
            assert f.read_bytes()==z.read(f.relative_to(app).as_posix()),f
            n+=1
    print('PASS signed APK agrees byte-for-byte with all',n,'assets, compiled classes and resources, excluding versioned manifest.')
preserved=(report/'Preserved.sha256').read_text().splitlines()
assert len(preserved)==104
for row in preserved:
    h,name=row.split('  ')
    assert crc(root/name)==h,name
print('PASS 104 original project files retained at original paths or in history/2.8, excluding the former APK.')
data=index(table('Cases'));prior=index(read('results/predictions.json'));trial=index(read('results/2.9/Forecasts.json'))
previous=index(read('app/assets/trials.json'));current=index(read('app/assets/challenge.json'))
raw=index(table('Raw-check'));all_days=index(read('research/days27.json')+read('research/observations.json'))
sites={s['site'] for s in read('app/assets/sites.json')}
keys={(f'{y}-{m:02d}',i) for y in range(2021,2027) for m in range(6,10) for i in sites}
assert len(keys)==432
for d in (data,prior,trial,raw,previous,current,all_days):assert d.keys()==keys
assert sum(int(s['days']) for s in raw.values())==13176
for k,x in data.items():
    year,month=map(int,k[0].split('-'))
    assert x['issue']==f'{year}-{month-1:02d}' and int(x['through'])==min(2024,year-1)
    r=raw[k];assert int(r['changed_days'])==0 and r['ch_class_matches']==r['gpcp_class_matches']=='1'
    for name in ['era5_delta','ch_delta','gpcp_delta']:assert abs(float(r[name]))<.001
    days=all_days[k]['rain'];assert len(days)==calendar.monthrange(year,month)[1]
    actual=round(math.fsum(days),1);near(actual,x['observed_mm'])
    y=cls(prior[k]['cuts'],actual);assert y==int(x['obs'])==previous[k]['obs']
    for ref in ['ch','gpcp']:
        assert cls([x[ref+'_low'],x[ref+'_high']],float(x[ref+'_mm']))==int(x[ref])==previous[k][ref]
    for v in ['27','28','29']:
        src=(trial if v=='29' else prior)[k];pr=src['prob'+v]
        call=pr.index(max(pr));near(sum(pr),1)
        assert call==int(x['call'+v])==(current if v=='29' else previous)[k]['call'+v]
        assert int(x['hit'+v])==int(call==y)
        near(x['mae'+v],abs(actual-src['mm'+v]))
        near(x['brier'+v],sum((q-(i==y))**2 for i,q in enumerate(pr)))
    assert current[k]['prob29']==trial[k]['prob29']
assert index(table('Misses')).keys()=={k for k,x in data.items() if x['hit29']=='0'}
assert index(table('Shared-misses')).keys()=={k for k,x in data.items() if x['hit29']==x['hit27']==x['hit28']=='0'}
assert index(table('Changes')).keys()=={k for k,x in data.items() if len({x['call'+v] for v in ['27','28','29']})>1}
print('PASS 432 complete cases, 13,176 daily values, both satellite categories, probabilities, class calls and error exports.')
groups=table('Scores')
for row in groups:
    name=row['group']
    def match(x):
        g={'overall':'JJAS','region_month':x['region']+' '+x['target'][-2:]}.get(name,x.get(name))
        return x['period']==row['period'] and g==row['key']
    cases=[x for x in data.values() if match(x)]
    assert len(cases)==int(row['n']) and len(cases)>0
    assert (9*len(cases)+9)//10==int(row['required'])
    for v in ['27','28','29']:
        hits=sum(int(x['hit'+v]) for x in cases);assert hits==int(row['hits'+v])
        near(100*hits/len(cases),row['accuracy_pct'+v])
        for name in ('brier','mae'):near(statistics.mean(float(x[name+v]) for x in cases),row[name+v])
        for name in ('ch','gpcp'):assert sum(x['call'+v]==x[name] for x in cases)==int(row[name+'_hits'+v])
for dataset in ['Development','Replay']:
    assert sum(x['group']=='region_month' and x['period']==dataset for x in groups)==16
print('PASS independent recalculation of',len(groups),'score rows including both sets of 16 province and month combinations.')
