"""Verify previously frozen outputs on original targets and on distinct seasonal references."""
import json,csv,math
import pandas as pd
import numpy as np
from model import out,here,root,baseinfo,read,group_values,reference,save
def pct(x):return round(100*x,2)
def write(df,path):
 df.to_csv(out/(path+'.csv'),index=False,float_format='%.10g')
def seasonal():
 data=read(here/'outlook2024.json');people=data['sites'];N=len(people);assert N==64
 sat=read(here/'satellite.json');fc=read(here/'forecast.json')
 def band(x):
  return 0 if x<=-50 else 1 if x< -10 else 2 if x<=10 else 3 if x<=50 else 4
 def annual(s):
  a=np.array(s);return (a[30:]/a[:30].mean(0)-1)*100
 ch,cs=[annual(sat[k]) for k in ['chirp','chirps']]
 norms=np.array(sat['chirps'][:30]).mean(0)
 sel=[9,27,32];names=[data['names'][i]for i in sel]
 assert names==['Umar Muhammad Tariq','Umair Dero','Ghulam Murtaza']
 rows=[];idn=['Published mean','Median of 36',*names,'Median of three']
 for y in range(2021,2027):
  forecasts=fc[f'{y}-06']
  median=np.median(group_values(forecasts,lambda g:g['season']),axis=0)
  pooled=np.array(forecasts['NMME']['season']);assert len(median)==len(pooled)==N
  for j,s in enumerate(people):
   predictions={'Normal':0.,'NMME May':max(-100,100*pooled[j]/norms[j]),'Model median':max(-100,100*median[j]/norms[j])}
   if y==2024:
    v=s['est'];q=[v[i] for i in sel]
    predictions.update(zip(idn,[v[0],np.median(v[1:]),*q,np.median(q)],strict=True))
    assert max(abs(ch[3,j]-s['grid'][1][2]),abs(cs[3,j]-s['grid'][2][2]))<1e-5
   for name,f in predictions.items():
    g=s['cls'] if y==2024 else None
    dep=s['dep'] if y==2024 else None
    rows.append(dict(year=y,station=s['name'],region=s['reg'],model=name,forecast=f,call=band(f),
         normal_mm=s['n'] if y==2024 else None,observed_mm=s['obs']if y==2024 else None,
         ground=g,ground_dep=dep,gauge_hit=None if g is None else int(band(f)==g),
         full_hit=None if dep is None else int(band(f)==g),
         amount_error=None if dep is None else abs(f-dep)*s['n']/100,
         chirp=ch[y-2021,j],chirps=cs[y-2021,j],gpcc=s['grid'][0][2] if y==2024 else None,chirp_hit=int(band(f)==band(ch[y-2021,j])),
         chirps_hit=int(band(f)==band(cs[y-2021,j])),gpcc_hit=int(band(f)==band(s['grid'][0][2]))if y==2024 else None))
 sites=pd.DataFrame(rows)
 write(sites,'Seasonal-sites')
 def summary(d):
  return dict(n=len(d),gauges=d.ground.count(),hits=d.gauge_hit.sum(min_count=1),full=d.full_hit.sum(min_count=1),mm_MAE=d.amount_error.mean(),chirp=d.chirp_hit.sum(),chirps=d.chirps_hit.sum(),gpcc=d.gpcc_hit.sum(min_count=1))
 sums=[]
 for (year,name),part in sites.groupby(['year','model']):
  sums.append(dict(period=year,region='All',model=name,**summary(part)))
  for area,sub in part.groupby('region'):
   sums.append(dict(period=year,region=area,model=name,**summary(sub)))
 for name,part in sites.groupby('model'):
  if part.year.nunique()==6:
   assert len(part)==384
   row=summary(part)
   for c in ('gauges','hits','full','mm_MAE','gpcc'):row[c]=None
   sums.append(dict(period='2021-26',region='All',model=name,**row))
 df=pd.DataFrame(sums);write(df,'Seasonal-scores')
 print(df[df.period.isin([2024,'2021-26']) & df.region.eq('All')].round(2).to_string(index=False))
 for k in [0]+sel:
  ref=data['score'][k];name=ref['name']if k else 'Published mean'
  row=next(a for a in sums if a['period']==2024 and a['model']==name and a['region']=='All')
  assert (row['hits'],row['full'],row['chirp'],row['chirps'],row['gpcc'])==tuple(ref[j]for j in ['ground','full','chirp','chirps','gpcc'])
 # Diagnostic only, quantifying variation within the three selected people.
 a=sites[(sites.year==2024)&sites.model.isin(names)].pivot(index='station',columns='model',values='call')
 b=sites[(sites.year==2024)&(sites.model=='Median of three')].set_index('station')
 b['distinct']=a.nunique(axis=1);b['any_correct']=a.eq(b.ground,axis=0).any(axis=1).where(b.ground.notna())
 write(b.reset_index(),'Expert-agreement')
 print('Agreement counts, classified, median hits, any hit')
 print(b.groupby('distinct').agg({'region':'size','ground':'count','gauge_hit':'sum','any_correct':'sum'}))
 return sites
def monthly():
 d=pd.read_csv(root/'results/2.9/Cases.csv')
 f=read(out/'Issued.json');ss=baseinfo()
 assert len(f)==len(d)==432 and all((r.target,r.site,r.issue)==(v['target'],v['site'],v['issue']) for r,v in zip(d.itertuples(),f,strict=True))
 for k in ['groups','reason','spread','route','local','wet_share']:d['new_'+k]=[r[k] for r in f]
 for suffix,pkey in [('raw','raw'),('291','prob')]:
  p=np.array([r[pkey] for r in f]);d['call'+suffix]=np.argmax(p,axis=1)
  for i,var in enumerate(['below','near','above']):d[var+suffix]=p[:,i]
  d['mm'+suffix]=[float(p[j]@reference(ss[r.site],r.month)[3]) if pkey=='raw' else f[j]['mm']for j,r in enumerate(d.itertuples())]
 models=['27','28','29','raw','291']
 for s in models:
  p=d[[q+s for q in ['below','near','above']]].to_numpy()
  assert np.isfinite(p).all() and abs(p.sum(1)-1).max()<1e-7 and p.min()>=0 and p.max()<=1
  assert (p.argmax(1)==d['call'+s]).all()
  errors=p-np.eye(3)[d.obs]
  d['brier'+s]=(errors**2).sum(1);d['rps'+s]=(errors.cumsum(1)[:,:2]**2).sum(1)
  d['hit'+s]=(d.obs==d['call'+s]).astype(int)
  d['mae'+s]=(d['mm'+s]-d.observed_mm).abs()
 d['difference']=np.select([d.call291==d.call27,d.hit291==1,d.hit27==1],['Unchanged','Recovered','Lost'],'Both wrong')
 d['all_old_miss']=(d.hit27+d.hit28+d.hit29==0)
 write(d,'Monthly-cases');write(d[d.difference!='Unchanged'],'Monthly-changes')
 def stats(x,s):
  h=x['hit'+s];c=x['call'+s]
  return dict(n=len(h),need90=math.ceil(.9*len(h)),hits=h.sum(),accuracy=pct(h.mean()),brier=x['brier'+s].mean(),rps=x['rps'+s].mean(),mae=x['mae'+s].mean(),
    dry=h[x.obs==0].sum(),dry_n=(x.obs==0).sum(),near=h[x.obs==1].sum(),near_n=(x.obs==1).sum(),wet=h[x.obs==2].sum(),wet_n=(x.obs==2).sum(),
    wet_misses=((x.obs==2)&(c!=2)).sum(),false_wet=((x.obs!=2)&(c==2)).sum(),opposite=((c-x.obs).abs()==2).sum(),
    chirps=(c==x.ch).sum(),gpcp=(c==x.gpcp).sum(),recovered=((x.hit27==0)&(h==1)).sum(),lost=((x.hit27==1)&(h==0)).sum(),
    shared_fixed=h[x.all_old_miss].sum(),shared_total=x.all_old_miss.sum())
 scores=[]
 for period,part in [*list(d.groupby('period')),('All',d)]:
  groups=[('overall','JJAS',part)]
  for col in ('region','year','month','target','place'):
   groups+=[(col,str(name),v) for name,v in part.groupby(col)]
  groups += [('area_month',a+' '+str(m),v)for (a,m),v in part.groupby(['region','month'])]
  groups += [('omit',t,part[part.target!=t])for t in part.target.unique()]
  for col,key,b in groups:
   for s in models:
    scores.append(dict(period=period,group=col,key=key,model=s,**stats(b,s)))
 t=pd.DataFrame(scores);write(t,'Monthly-scores')
 print(t[t.group.eq('overall')].round(4).to_string(index=False))
 print(t[(t.period=='Replay')&(t.model=='291')& t.group.isin(['region','year','month'])][['key','n','hits','recovered','lost','chirps','gpcp']].to_string(index=False))
 print(d[(d.period=='Replay')&(d.call27!=d.call291)][['place','target','call27','call291','obs','difference']].to_string(index=False))
 for period,control in [('Development',[129,148,149]),('Replay',[76,69,74])]:
  assert [stats(d[d.period==period],m)['hits']for m in models[:3]]==control
 return d
if __name__=='__main__':
 seasonal();monthly()
