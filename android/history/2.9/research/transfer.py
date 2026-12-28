"""Define one outlying point per site without observing weather. Retrieve and verify only after locking forecasts."""
from pathlib import Path
from urllib.parse import urlencode
from datetime import date,timedelta
import math,sys,calendar,json,csv,hashlib,subprocess
from concurrent.futures import ThreadPoolExecutor
base=Path(__file__).resolve().parents[1]
data=base/'research'
out=base/'results/2.9'
load=lambda p:json.loads(p.read_text())
sites=load(base/'app/assets/sites.json')
def distance(a,b):
    return 111*math.hypot(a['lat']-b['lat'],(a['lon']-b['lon'])*math.cos(math.radians(a['lat'])))
def points():
    rows=[]
    for s in sites:
        # Cardinal displacement of half a degree. Stay in the same nearest-site service area.
        choices=[]
        for dy,dx in [(0.5,0),(-.5,0),(0,.5),(0,-.5)]:
            a={'site':s['site'],'lat':round(s['lat']+dy,6),'lon':round(s['lon']+dx,6)}
            if min(sites,key=lambda z:distance(a,z))['site']==s['site']:choices.append(a)
        p=min(choices,key=lambda a:distance(a,dict(lat=29.5,lon=69)))
        assert 35<distance(p,s)<85
        rows.append(dict(**p,offset_km=round(distance(p,s),1)))
    assert len(rows)==len({(p['lat'],p['lon']) for p in rows})==18
    return rows
def fetch(root):
    root.mkdir(exist_ok=True,parents=True)
    assert load(data/'offsets.json')==points()
    def task(job):
        p,first,last=job
        key=f"{p['site']}-{first}.json"
        dest=root/key
        if dest.is_file():return
        q=urlencode(dict(latitude=p['lat'],longitude=p['lon'],start_date=f'{first}-06-01',end_date=f'{last}-09-30',
           daily='precipitation_sum',models='era5',timezone='Asia/Karachi'))
        url='https://archive-api.open-meteo.com/v1/archive?'+q
        temp=dest.with_suffix('.part')
        subprocess.run(['curl','-fsSL','--max-time','160','--retry','3','--retry-delay','4',url,'-o',str(temp)],check=True)
        assert 'daily' in load(temp)
        temp.replace(dest)
        print(key,dest.stat().st_size,flush=True)
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(task,[(p,a,b) for a,b in [(1981,2010),(2021,2026)] for p in points()]))
def sample(root):
    result=[]
    for p in points():
        totals={}; hashes=[]; loc=[]
        for first,last in [(1981,2010),(2021,2026)]:
            path=root/f"{p['site']}-{first}.json"
            r=load(path);d=r['daily']
            assert r['utc_offset_seconds']==18000 and r['timezone']=='Asia/Karachi' and r['daily_units']['precipitation_sum']=='mm'
            coord=[r['latitude'],r['longitude']];loc.append(coord)
            assert distance(p,dict(lat=coord[0],lon=coord[1]))<40
            start=date(first,6,1);end=date(last,9,30)
            assert d['time']==[(start+timedelta(days=i)).isoformat() for i in range((end-start).days+1)]
            rain=dict(zip(d['time'],d['precipitation_sum'],strict=True))
            for y in range(first,last+1):
                for m in range(6,10):
                    days=[rain[date(y,m,i+1).isoformat()] for i in range(calendar.monthrange(y,m)[1])]
                    assert all(isinstance(v,(int,float)) and math.isfinite(v) and v>=0 for v in days)
                    totals[f'{y}-{m:02d}']=round(sum(days),1)
            hashes.append(hashlib.sha256(path.read_bytes()).hexdigest())
        assert loc[0]==loc[1] and len(totals)==144
        anchor=next(s for s in sites if s['site']==p['site'])
        assert distance(anchor,dict(lat=loc[0][0],lon=loc[0][1]))>15
        result.append(dict(**p,grid=loc[0],sha256=hashes,totals=totals))
    assert len({tuple(x['grid']) for x in result})==18
    (data/'offsetrain.json').write_text(json.dumps(result,separators=(',',':')))
def score():
    obs=load(data/'offsetrain.json')
    assert [{k:x[k] for k in ['site','lat','lon','offset_km']} for x in obs]==points()
    rows=[]
    prev=load(base/'results/predictions.json');new=load(out/'Forecasts.json')
    def quant(seq,p):
        a=sorted(seq);j=(len(a)-1)*p
        return a[math.floor(j)]*(1-j%1)+a[math.ceil(j)]*(j%1)
    for a,v in zip(prev,new,strict=True):
        i,t=a['site'],a['target']
        assert (i,t)==(v['site'],v['target'])
        src=next(b for b in obs if b['site']==i)
        q=src['totals'];basevals=[q[str(y)+t[4:]] for y in range(1981,2011)]
        lo,hi=[quant(basevals,p) for p in (1/3,2/3)]
        y=0 if q[t]<lo else 2 if q[t]>hi else 1
        r={'site':i,'target':t,'requested_lat':src['lat'],'requested_lon':src['lon'],
           'offset_km':src['offset_km'],'grid_lat':src['grid'][0],'grid_lon':src['grid'][1],
           'total':q[t],'low':lo,'high':hi,'obs':y}
        for k in ('27','28','29'):
            prob=(v if k=='29' else a)['prob'+k]
            r['call'+k]=prob.index(max(prob)); r['hit'+k]=int(r['call'+k]==y)
            r['brier'+k]=sum((p-(j==y))**2 for j,p in enumerate(prob))
        rows.append(r)
    assert len(rows)==len({(r['site'],r['target']) for r in rows})==432
    with (out/'Nearby-cells.csv').open('w',newline='') as stream:
        wr=csv.DictWriter(stream,fieldnames=rows[0]);wr.writeheader();wr.writerows(rows)
    for key in ['2021–24','2025–26']:
        b=[r for r in rows if (r['target']<'2025-01')==(key=='2021–24')]
        print('Transfer',key,len(b),[sum(r['hit'+k] for r in b) for k in ('27','28','29')])
if __name__=='__main__':
    op=sys.argv[1]
    if op=='plan': (data/'offsets.json').write_text(json.dumps(points(),indent=2))
    elif op=='fetch':fetch(Path(sys.argv[2]))
    elif op=='sample':sample(Path(sys.argv[2]))
    elif op=='score':score()
    else:raise ValueError(op)
