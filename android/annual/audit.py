"""No parameter fitting. Compare forecast windows on matching dates and test leakage."""
from model import *
import csv,collections,sys,copy
from pathlib import Path
A=D.parent/'checks'
L=NAMES+['June–August']
def score(w,a):
 return sum((np.array(w)-np.eye(3)[a])**2)
def test():
 assert len(G)==549 and len(C)==94 and len(R)==24
 for key in ['CHIRPS','GPCP']:
  obs=load(key);assert len(obs)==485
  assert all(len(arr)==24 and np.isfinite(arr).all()and min(arr)>=0 for arr in obs.values())
  assert all(len(arr)==24 and np.isfinite(arr).all()and min(arr)>=0 for arr in G.values())
 for y in range(2012,2028):
  assert all(j<=y-2 for j in nearest(y))
 seen=0
 for i in range(24):
  parent=R[i].get('parent',i)
  assert parent==6*(i//6)
  assert abs(1-sum(v for c,v in R[i]['weights']))<1e-9
  for p in range(17):
   f=forecast(2027,p,i)
   assert set(f['known'])==set(WINDOWS[p])&set(range(1,9))
   assert (f['raw'] is None)==(not f['known'])
   assert np.argmax(f['p'])==f['k'] or abs(max(f['p'])-f['p'][f['k']])<1e-10
   assert max(f['p'])<=1 and min(f['p'])>=0
   assert f['hi']>=f['lo']>=0 and f['mm']>=0
   assert len(f['counts'])==3 and sum(f['counts'])==10
   seen+=1
 print('PASS %d forecasts, geography, availability masks, thresholds, analogue years and class weights.'%seen)
 baseline=[forecast(2023,p,i)for p in range(17)for i in range(24)]
 old=copy.deepcopy(G);saved=copy.deepcopy(C);pacific=dict(NINO)
 for k,v in G.items():
  if int(k[:4])>=2022:G[k]=[-123.45]*24
 for k,f in C.items():
  if k>'202212':C[k]={}
 for k in NINO:
  if k>=2023:NINO[k]=[777,777]
 climate.cache_clear();nearest.cache_clear()
 assert baseline==[forecast(2023,p,i)for p in range(17)for i in range(24)]
 G.update(old);C.update(saved);NINO.update(pacific);nearest.cache_clear();climate.cache_clear()
 print('PASS all 408 December 2022 projections unchanged after replacing future issues and indices, target rainfall and preceding-year rainfall.')
 checks=0
 for raw in [.05,.5,1.5]:
  dry,neutral,wet=(scores(np.array([1.,1.,1.])/3,x,x,1,1)for x in [-raw,0,raw])
  assert dry[0]>neutral[0]>wet[0] and dry[2]<neutral[2]<wet[2] and neutral[1]>max(dry[1],wet[1])
  checks+=1
 print('PASS separate below, near and above scoring responses.')
def stress():
 # Long replay of the history-only arm, without the NOAA field. It never uses the target-year index.
 out=[]
 for yy in range(2012,2027):
  for period in range(17):
   if yy==2026 and max(WINDOWS[period])>9:continue
   for i,area in enumerate(R):
    f=forecast(yy,period,i,analog=True)
    obs=total(G,yy,period,i);label=cat(obs,f['lo'],f['hi'])
    out.append([yy,L[period],area['level'],area['name'],LABEL[f['k']],LABEL[label],int(f['k']==label),round(score(f['p'],label),7),round(score(f['base'],label),7)])
 with (D.parent/'History-only.csv').open('w',newline='')as file:
  w=csv.writer(file);w.writerow(['year','target','unit','area','forecast','GPCC','hit','brier','climate_brier']);w.writerows(out)
 print('PASS %s history-only comparisons, 2012–September 2026.'%len(out))
def compare():
 rows=list(csv.DictReader((D.parent/'Replay.csv').open()))
 assert len(rows)==7248
 # Avoid a pooled province + zone score. Use only the years and months common to both experiments.
 keys=['experiment','year','target','area']
 series={tuple(r[q]for q in keys):r for r in rows}
 assert len(series)==len(rows)
 out=[]
 for cmp,ref,months in [('Previous month','Archive multi',NAMES[6:10]),('Previous month','Archive roll',NAMES[6:10]),('December monthly','Archive early',NAMES[6:9])]:
  for unit in ['province','region']:
   for province in ['All',*[R[i]['province']for i in range(0,24,6)]]:
    for data in ['GPCC','CHIRPS','GPCP']:
     pairs=[]
     for (algo,y,p,place),r in series.items():
      if algo!=ref or p not in months or (unit=='province')!=(r['unit']=='province')or (province!='All'and r['province']!=province):continue
      new=series[cmp,y,p,place]
      assert r[data+'_class']==new[data+'_class']
      pairs.append((int(r[data+'_hit']),int(new[data+'_hit'])))
     assert pairs
     a=sum(x for x,y in pairs);b=sum(y for x,y in pairs)
     out.append([cmp,ref,unit,province,data,len(pairs),a,b,sum(x<y for x,y in pairs),sum(x>y for x,y in pairs)])
 with (D.parent/'Matched-windows.csv').open('w',newline='')as file:
  w=csv.writer(file);w.writerow(['new','archive','unit','province','reference','pairs','archive_hits','new_hits','gained','lost']);w.writerows(out)
 print('PASS matched on area, year, month, product class and issue window. Gains and regressions retained.')
if __name__=='__main__':test();stress();compare()
