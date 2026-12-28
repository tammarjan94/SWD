"""Issue-specific historical replays. Keep previous experiments separate."""
from model import *
import csv,collections
from itertools import product
REF=['GPCC','CHIRPS','GPCP']
OBS=[G,load('CHIRPS'),load('GPCP')]
MODES=['December monthly','Previous month','December totals','Archive multi','Archive roll','Archive May','Archive Dec JJA','Archive early']
PN=NAMES+['June–August']
OUT=D.parent
ASSETS=OUT.parent/'app/assets'
@functools.lru_cache(None)
def thresholds(j,p,i):return ref(OBS[j],p,i)
byname={r['name']:i for i,r in enumerate(R)}
lines=[];printed=[];groups=collections.defaultdict(list)
def record(a,y,p,i,k,date,w,mm,values):
 assert len(values)==3 and len(w)==3 and abs(sum(w)-1)<2e-6
 row=[a,y,p,i,k,date,round(w[k]*1000),round(mm,3)]
 info=[MODES[a],y,PN[p],R[i]['level'],R[i]['province'],R[i]['name'],date,LABEL[k],*np.round(w,7),round(mm,5)]
 for j,(hit,amount,lo,hi,baseline) in enumerate(values):
  row.extend([hit,*np.round([amount,lo,hi],4)])
  info.extend([LABEL[hit],*np.round([amount,lo,hi],6),int(k==hit)])
  actual=np.eye(3)[hit]
  m=[int(k==hit),int(hit==0),int(hit==1),int(hit==2),sum((actual-w)**2),sum((actual-baseline)**2)]
  names=['All areas',R[i]['province']] if i%6==0 else ['All areas',R[i]['province'],R[i]['name']]
  for name in set(names):
   periods=[PN[p]]
   if a!=2:periods.append('All targets')
   if p in range(1,13) and a<2:periods.append(group(p)+' months')
   for label in periods:groups[a,label,R[i]['level'],name,j].append(m)
 assert len(row)==20
 lines.append(row);printed.append(info)
def run():
 for y in range(2019,2027):
  for p,i in product(range(17),range(24)):
   if y==2026 and max(WINDOWS[p])>9:continue
   values=[]
   for j,obs in enumerate(OBS):
    z=thresholds(j,p,i);mm=total(obs,y,p,i)
    values.append((cat(mm,z['lo'],z['hi']),mm,z['lo'],z['hi'],z['base']))
   for a in ([0,1]if p in range(1,13)else[2]):
    f=forecast(y,p,i,a==1)
    record(a,y,p,i,f['k'],f['issue'],f['p'],f['mm'],values)
 for r in csv.DictReader((D/'Backtest.csv').open()):
  mode=r['mode'];a=3+['multi','roll','may','dec','early'].index(mode);i=byname[r['region']]
  p=15 if mode=='may'else 17 if mode=='dec'else int(r['month'])
  y=int(r['year']);w=[float(r[q])for q in ['below','near','above']];values=[]
  for j,q in enumerate(REF):
   mm,l,h=[float(r[q+'_'+x])for x in ['mm','low','high']]
   hit=LABEL.index(r[q])
   if p==17:
    def val(yr):return sum(OBS[j][f'{yr}-{m:02}'][i]for m in (6,7,8))
    truth=val(y);freq=np.bincount([cat(val(v),l,h)for v in range(1981,2011)],minlength=3)/30
   else:truth=total(OBS[j],y,p,i);freq=thresholds(j,p,i)['base']
   assert abs(truth-mm)<.001
   values.append((hit,mm,l,h,freq))
  record(a,y,p,i,LABEL.index(r['call']),r['date'],w,float(r['weighted_mean_mm']),values)
 assert len(lines)==7248 and len({tuple(r[:4]) for r in lines})==7248
 with (ASSETS/'cases.tsv').open('w')as stream:
  print(len(lines),file=stream)
  for row in sorted(lines):print(*row,sep='\t',file=stream)
 with (OUT/'Replay.csv').open('w',newline='')as stream:
  w=csv.writer(stream);w.writerow(['experiment','year','target','unit','province','area','issue','forecast','below','near','above','expected_mm']+[q+'_'+x for q in REF for x in ['class','mm','low','high','hit']]);w.writerows(printed)
 with (OUT/'Scores.csv').open('w',newline='')as stream:
  w=csv.writer(stream);w.writerow(['experiment','target','unit','area','product','cases','correct','accuracy_pct','always_below_pct','always_near_pct','always_above_pct','Brier','Brier_climate'])
  for (a,p,u,n,j),rows in sorted(groups.items()):
   b=np.mean(rows,axis=0)
   w.writerow([MODES[a],p,u,n,REF[j],len(rows),sum(x[0]for x in rows),*np.round(b[:4]*100,2),*np.round(b[4:],6)])
 print(len(lines),'unique combinations',len(groups),'summary groups')
if __name__=='__main__':run()
