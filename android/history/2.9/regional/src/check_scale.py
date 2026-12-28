"""Same province observations and cases. A control averages archived 2.9.1 probabilities within each province before taking the first maximum."""
import csv,collections
from pathlib import Path
def read(f):
 with open(f)as fh:return list(csv.DictReader(fh))
past=read('../results/experts/Monthly-cases.csv')
regional=read('results/Area-291.csv')
primary=read('results/Backtest.csv')
rows=[]
for row in regional:
 if row['level']!='province':continue
 y,m,p=row['year'],row['month'],row['province']
 g=[a for a in past if a['year']==y and a['month']==m and a['region']==('KP' if p=='KPK' else p)]
 assert len(g)==(4 if p in ['Sindh','Punjab']else 5),(len(g),p)
 z=[sum(float(a[k+'raw'])for a in g)/len(g)for k in ['below','near','above']]
 ref=next(a for a in primary if a['year']==y and a['month']==m and a['region']==row['area']and a['mode']=='roll')
 labels=['Below normal','Near normal','Above normal']
 control=labels[z.index(max(z))];fresh=labels[int(row['call'])]
 q=dict(year=y,month=m,province=p,pooled=control,regional=fresh)
 for k in ['GPCC','CHIRPS','GPCP']:
  q[k]=ref[k];q[k+'_pooled']=int(control==ref[k]);q[k+'_regional']=int(fresh==ref[k])
  assert q[k+'_regional']==int(row[k])
 rows.append(q)
with open('results/Province-control.csv','w')as f:
 w=csv.DictWriter(f,fieldnames=rows[0].keys());w.writeheader();w.writerows(rows)
for t in ['2021','2025']:
 for p in ['All','Sindh','Punjab','KPK','Balochistan']:
  g=[a for a in rows if a['year']>=t and (p=='All'or a['province']==p)]
  print(t,p,len(g),{k:[sum(a[k+'_'+u]for a in g)for u in ['pooled','regional']]for k in ['GPCC','CHIRPS','GPCP']})
