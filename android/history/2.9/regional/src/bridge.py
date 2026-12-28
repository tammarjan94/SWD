"""Run 2.9.1's class designs, now with area rainfall histories and spatial means."""
from pathlib import Path
import sys,json,csv
import numpy as np
from scipy.special import expit
sys.path.insert(0,str(Path('../research/experts').resolve()))
from model import reference,design,fit,classify
def load(k):return json.loads(Path('data/'+k+'.json').read_text())
R=load('regions');O=load('observed');fields=load('member-monthly')
def history(id,key):
 h=np.zeros((46,12));h[:,5:9]=np.array(O[key])[:,id].reshape(46,4)
 return {'site':id,'lat':sum((90-k//360)*w for k,w in R[id]['weights']),'history':{'p':h.flatten().tolist()}}
areas={i:history(i,'GPCC')for i in range(24)}
# Legacy code uses region = id // 5. Supply a continuous index for the twenty zones.
def remap(s):
 q={**s};i=q['site'];q['site']=5*(i//6)+(i%6-1 if i%6 else 0)
 return q
train={5*(i//6)+i%6-1:remap(s)for i,s in areas.items()if i%6}
def mapped(row,index=None):
 out={}
 for m,z in row.items():
  point={str(remap(s)['site']):z['point'][str(i)]for i,s in areas.items()if i%6}
  if index is not None:point[str(remap(areas[index])['site'])]=z['point'][str(index)]
  out[m]={**z,'point':point}
 return out
X={k:mapped(row)for k,row in fields.items()};fits={y:fit(X,train,y)for y in range(2020,2025)}
rows=[]
for y in range(2021,2027):
 for m in range(6,10):
  key=f'{y}-0{m}';model=fits[min(y-1,2024)]
  for i,r in enumerate(R):
   a=remap(areas[i])
   x,p,meta=design(mapped(fields[key],i),a,m)
   b=expit([q@np.array(w)for q,w in zip(x,model['coef'])]+np.log(p/(1-p)))
   b/=b.sum();k=int(np.argmax(b))
   row=dict(year=y,month=m,level=r['level'],area=r['name'],province=r['province'],pBelow=b[0],pNear=b[1],pAbove=b[2],call=k,**meta)
   for ref in O:
    obs=O[ref][(y-1981)*4+m-6][i];truth=classify(obs,reference(history(i,ref),m)[1]);row[ref]=int(truth==k)
   rows.append(row)
with open('results/Area-291.csv','w')as f:
 w=csv.DictWriter(f,fieldnames=rows[0].keys());w.writeheader();w.writerows(rows)
for a in ['zone','province']:
 for p in ['All','Sindh','Punjab','KPK','Balochistan']:
  for start in [2021,2025]:
   s=[v for v in rows if v['year']>=start and v['level']==a and (p=='All'or v['province']==p)]
   print(a,p,start,len(s),{ref:sum(q[ref] for q in s)for ref in O})
from grids import lookup,boxes
Path('data/groupfit.json').write_text(json.dumps(dict(groups=lookup,boxes=boxes,fits=fits),separators=(',',':'),allow_nan=False)+'\n')
