"""Tables from the actual reviewed TMD release."""
from pathlib import Path
import json, pandas as pd, numpy as np
P=Path(__file__).resolve().parent;A=P.parent/'app/assets'
d=pd.read_csv(P/'paired.csv.gz');m=d[d.stage=='Monsoon']
s=json.load(open(A/'skill.json'))
def pct(x):return f'{100*x:.1f}%'
def table(header,rows):
 return '\n'.join('| '+' | '.join(str(v) for v in r)+' |' for r in [header,['---']*len(header),*rows])
def pairs(names):
 a=[]
 for name,k in names:
  b=s['previous'][k];n=s['score'][k]
  assert b['n']==n['n']
  a.append([name,f"{n['n']:,}",pct(b['hit']/n['n']),pct(n['hit']/n['n']),f"{b['miss']:,} → {n['miss']:,}",f"{b['fa']:,} → {n['fa']:,}",f"{b['mae']:.2f} → {n['mae']:.2f}",f"{n['bss']:.4f}"])
 return table(['Group','Rows','2.4','2.5','Misses','False alarms','MAE in mm','2.5 Brier skill'],a)
def subset(g,k):
 a=[]
 for j,b in g.groupby(k):
  a.append([j,len(b),pct(b.old_hit.mean()),pct(b.new_hit.mean()),f"{b.old_miss.sum()} → {b.new_miss.sum()}",f"{b.old_fa.sum()} → {b.new_fa.sum()}",f"{b.old_error.mean():.2f} → {b.new_error.mean():.2f}"])
 return table([k.capitalize(),'Rows','2.4','2.5','Misses','False alarms','MAE in mm'],a)
stats=pd.read_csv(P/'selection-ml.csv').query("season=='Monsoon' and weight==0.5")
dat=pd.read_csv(P/'selection.csv').query("season=='Monsoon' and band=='ALL'")
mod=pd.concat([stats,dat[((dat.model=='recent10')&(dat.weight==.25))|((dat.model=='recent30')&(dat.weight==.5))|(dat.model=='prior')]])
def models():
 names={'rf':'Random forest','logit':'Regularised logistic','xgb':'XGBoost','cat':'CatBoost','ensemble':'Four classifiers','recent10':'10-year decay','recent30':'Last 30 eligible years','prior':'1981–2010 frequencies'}
 return table(['Model','Model share','Top class','Brier loss','Above detected','False alarms'],[[names[r.model],pct(r.weight),pct(r.hit),f'{r.brier:.4f}',pct(r.recall),int(r.false)] for r in mod.itertuples()])
def monthly():
 z=pd.read_csv(P/'hindcasts.csv.gz').query("months==1 and variable=='p'")
 out=[]
 for year in ['2011–19','2020','2021–24']:
  x=z[z.target<'2020-01'] if year=='2011–19' else z[z.target.str[:4]=='2020'] if year=='2020' else z[z.period=='test']
  for what,sel in [('All',x),('Monsoon',x[x.target.str[5:7].astype(int).between(6,9)])]:
   y=sel['class'];pk=sel.pick;assert len(y)>0
   out.append([year,what,len(y),pct((pk==y).mean()),pct(((pk==2)&(y==2)).sum()/sum(y==2)),sum((pk==2)&(y!=2)),f'{(sel.actual-sel.estimate).abs().mean():.2f}'])
 return table(['Block','Season','Rows','Top class','Above detected','False alarms','MAE in mm'],out)
def hazards():
 q=pd.read_csv(P/'activity-check.csv').query("season=='Monsoon' and block=='review'")
 title=['At least one wet day','Two or more consecutive wet days','At least one 25 mm day','At least one 50 mm day','Nearby WD','Nearby low','Same-day WD and low','Nearby tropical track','Under half-normal rain']
 return table(['Event','Unique positive months','Mean probability','Brier skill'],[[t,int(r.positives/11),pct(r.forecast),f"{r.bss:.4f}"] for t,r in zip(title,q.itertuples())])
regs=['Sindh','Punjab','KP','Balochistan']
tables={'main':pairs([('All months','all/p1'),('Jun–Sep','Monsoon/p1'),('Dec–Mar','Winter/p1'),('Apr–May','stagePre/p1'),('Oct–Nov','stagePost/p1'),('Three months','all/p3'),('Three months starting Jun–Sep','Monsoon/p3')]),'regions':pairs([(v,str(i)+'/p1') for i,v in enumerate(regs)]+[('Shadi Palli','site0/p1')]),'monsoon':pairs([(v,str(i)+'/Monsoon/p1') for i,v in enumerate(regs)]+[('Shadi Palli','site0/Monsoon/p1')]),'month':subset(m,'month'),'years':subset(m,'year'),'band':subset(m,'band'),'development':monthly(),'models':models(),'hazards':hazards()}
if __name__=='__main__':
 report=(P/'report.tmpl').read_text()
 for k,v in tables.items():report=report.replace('@@'+k+'@@',v)
 assert '@@' not in report
 (P/'REPORT.md').write_text(report)
