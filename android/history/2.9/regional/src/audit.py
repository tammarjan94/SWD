"""Independent checks on area totals, cutoffs, reported counts, model metadata and the baseline."""
import csv,json,numpy as np
from pathlib import Path
from collections import Counter
load=lambda k:json.loads(Path('data/'+k+'.json').read_text())
rows=lambda k:list(csv.DictReader(open('results/'+k+'.csv')))
O=load('observed');G=load('guidance');M=load('spread');R=load('regions')
assert len(R)==24 and len(set(t[0]for t in list(csv.reader(open('data/Districts.csv')))[1:]))==138
assert len(M)==len(G)==41 and sum(len(q) for q in M.values())==263
assert all(abs(sum(w for k,w in r['weights'])-1)<1e-8 for r in R)
assert all(abs(v)<20 for q in G.values()for m in q['fc'].values()for v in m['s'].values())
assert set(G['202612']['fc'])=={'6','7','8'}
for k,obs in O.items():
 v=np.asarray(obs);assert v.shape==(184,24)and v.min()>=0 and np.isfinite(v).all()
 residual=[]
 for j in range(0,24,6):
  approx=np.average(v[:,j+1:j+6],axis=1,weights=[r['km2']for r in R[j+1:j+6]])
  residual.extend(abs(v[:,j]-approx))
 print(k,'maximum difference using rounded zone areas in mm',round(max(residual),6))
 assert max(residual)<.025
a=rows('Backtest');b=rows('Outlook-2027')
assert len(a)==1872 and len(b)==96
assert len({(r['year'],r['mode'],r['month'],r['region'])for r in a+b})==1968
names=[r['name']for r in R];classes=['Below normal','Near normal','Above normal']
for r in a+b:
 y=int(r['year']);m=list(map(int,r['month'].split('+')));i=names.index(r['region'])
 assert int(r['training_end'])==min(y-1,2024)and r['date'][:7]==(str(y-1)+'-12' if r['mode']in ('dec','early')else str(y)+'-0'+str(m[0]-1))
 assert abs(sum(float(r[c])for c in ['below','near','above'])-1)<1e-6
 if y==2027:continue
 for k,v in O.items():
  x=np.asarray(v).reshape((46,4,24))[:,np.array(m)-6,i].sum(1)
  l,h=np.quantile(x[:30],[1/3,2/3]);o=x[y-1981];call=classes[0 if o<l else 2 if o>h else 1]
  assert abs(float(r[k+'_mm'])-o)<1e-6 and abs(float(r[k+'_low'])-l)<1e-6 and abs(float(r[k+'_high'])-h)<1e-6
  assert r[k]==call and int(r[k+'_hit'])==(r['call']==call)
print(len(a)*3,'reference checks complete. Unique areas, issue dates, thresholds, totals and hits verified.')
for q in rows('Scores'):
 k=q['ref'];start,end=q['range'].split('-');g=[r for r in a if r['mode']==q['mode']and r['level']==q['level']and start<=r['year']<=end and(q['area']=='All'or r['province']==q['area'])]
 assert len(g)==int(q['total']) and sum(r[k]==r['call']for r in g)==int(q['hits'])
for k in O:
 print('Monthly groups, full interval')
 for lvl in ['zone','province']:
  g=[r for r in a if r['level']==lvl and r['mode']=='multi']
  print(k,lvl,Counter((r['call'].split()[0],r[k].split()[0])for r in g))
print('All score rows verified.')
