"""Diagnostics of the handoff packet. Run: python3 diagnose.py <TMD-Research-Handoff dir>. numpy only."""
import csv,json,sys,collections
from pathlib import Path
import numpy as np
B=Path(sys.argv[1]); O=Path(__file__).resolve().parent/'results'; O.mkdir(exist_ok=True)
rows=list(csv.DictReader((B/'results/2.9/Cases.csv').open()))
rep=[r for r in rows if r['period']=='Replay']; dev=[r for r in rows if r['period']!='Replay']
def q(x,p): return float(np.quantile(x,p))
def cat(v,l,h): return 0 if v<l else 2 if v>h else 1
print('== Reference agreement (a perfect forecast of one product, scored on another)')
for n,a in [('dev',dev),('replay',rep),('all',rows)]:
    N=len(a)
    for x,y in [('ch','obs'),('gpcp','obs'),('ch','gpcp')]:
        print(n,x,'vs',y,sum(r[x]==r[y] for r in a),N)
    print(n,'all three agree',sum(r['ch']==r['obs']==r['gpcp'] for r in a),N)
near=list(csv.DictReader((B/'results/2.9/Nearby-exact.csv').open()))
nm={(r['target'],r['site']):int(r['obs']) for r in near}
for n,a in [('dev',dev),('replay',rep)]:
    print(n,'ERA5 point vs ERA5 cell ~55km away: same category',sum(nm[r['target'],r['site']]==int(r['obs']) for r in a),len(a))
print('== Oracle: true regional majority category of the OTHER sites in the same province')
for n,a in [('dev',dev),('replay',rep)]:
    h=0
    for r in a:
        c=collections.Counter(int(x['obs']) for x in a if x['target']==r['target'] and x['region']==r['region'] and x['site']!=r['site'])
        h+=c.most_common(1)[0][0]==int(r['obs'])
    print(n,h,len(a))
print('== Few-day dominance (ERA5 daily)')
days={(d['target'],int(d['site'])):d['rain'] for f in ['days27','observations'] for d in json.loads((B/f'research/{f}.json').read_text())}
flip=0;share=[]
for r in rows:
    d=sorted(days[r['target'],int(r['site'])],reverse=True); t=sum(d)
    if t>0: share.append(sum(d[:3])/t)
    flip+=cat(round(t-d[0],1),float(r['low']),float(r['high']))!=int(r['obs'])
print('median share of month total from 3 wettest days %.2f'%np.median(share))
print('category changes if only the single wettest day is removed',flip,len(rows))
print('== Required correlation for tercile accuracy (ideal Gaussian, perfectly calibrated)')
rng=np.random.default_rng(1);x=rng.standard_normal(2_000_000);e=rng.standard_normal(2_000_000);c=0.4307273
from math import erf,sqrt
Phi=np.vectorize(lambda z:.5*(1+erf(z/sqrt(2))))
grid=np.linspace(-6,6,2401)
for rr in [0,.2,.4,.6,.8,.9,.95,.98,.99]:
    y=rr*x+sqrt(1-rr*rr)*e;s=sqrt(1-rr*rr)
    pl=Phi((-c-rr*grid)/s);ph=1-Phi((c-rr*grid)/s);P=np.stack([pl,1-pl-ph,ph])
    call=np.interp(x,grid,P.argmax(0)).round().astype(int)
    tr=np.where(y<-c,0,np.where(y>c,2,1))
    print('r=%.2f accuracy=%.1f%%'%(rr,100*(call==tr).mean()))
print('== 58 shared recent misses')
M=[r for r in rep if r['hit27']=='0' and r['hit28']=='0' and r['hit29']=='0']
print('n',len(M),'refs agree',sum(r['ch']==r['obs']==r['gpcp'] for r in M))
for k in ['target','region','obs','month','place']:
    print(k,sorted(collections.Counter(r[k] for r in M).items()))
print('obs/call29',sorted(collections.Counter((r['obs'],r['call29']) for r in M).items()))
table=[]
for r in M:
    o=int(r['obs']);c=[int(r['call'+k]) for k in ('27','28','29')];v=float(r['observed_mm']);l,h=float(r['low']),float(r['high'])
    width=max(h-l,1e-9)
    dist=min(abs(v-l),abs(v-h));d=sorted(days[r['target'],int(r['site'])],reverse=True)
    oneday=cat(round(v-d[0],1),l,h)!=o
    nbr=nm[r['target'],r['site']]!=o
    sat=sum(int(r[k])!=o for k in ['ch','gpcp'])
    typ='reversal' if any(abs(o-x)==2 for x in c) else ('near-observed' if o==1 else 'extreme-called-near')
    flags=[]
    if sat: flags.append(f'{sat}/2 other products disagree with ERA5')
    if dist<=max(.1*width,1.0): flags.append('within 10% of band width (or 1 mm) of a cut')
    if oneday: flags.append('one day decides category')
    if nbr: flags.append('neighbour cell differs')
    g=[float(r['guide_'+k]) for k in ['coast','sea','plains','local']]
    want={0:-1,2:1}.get(o)
    if want and sum(np.sign(x)==-want for x in g)>=3: flags.append('forecast guidance pointed opposite')
    table.append(dict(target=r['target'],place=r['place'],obs='BNA'[o] if False else ['Below','Near','Above'][o],
        calls='/'.join('BNA'[x] for x in c),mm=v,low=round(l,2),high=round(h,2),top_day_mm=round(d[0],1),type=typ,flags='; '.join(flags) or 'none of these flags'))
with (O/'shared_misses_58.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=table[0]);w.writeheader();w.writerows(table)
fl=collections.Counter(f for t in table for f in t['flags'].split('; '))
for k,v in fl.most_common(): print(v,k)
print('types',collections.Counter(t['type'] for t in table))
print('no ambiguity flag (refs agree, not near cut, not one-day, neighbour same)',
  sum(all(s not in t['flags'] for s in ['disagree','within','one day','neighbour']) for t in table))
print('== ERA5 class frequency against fixed 1981-2010 cuts')
for y in range(2021,2027):
    for m in range(6,10):
        a=[int(r['obs']) for r in rows if r['year']==str(y) and r['month']==str(m)]
        print(y,m,[a.count(k) for k in range(3)],end=';')
    print()
