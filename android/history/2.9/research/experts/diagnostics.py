"""Secondary checks only. No post-score changes to the locked forecast."""
from model import out
import pandas as pd
import numpy as np
d=pd.read_csv(out/'Monthly-cases.csv')
d['raw_change']=np.select([d.callraw==d.call27,d.hitraw==1,d.hit27==1],['Unchanged','Recovered','Lost'],'Both wrong')
d['all_new_and_old_missed']=d.all_old_miss&(d.hitraw==0)
d['all_grids_agree']=(d.ch==d.obs)&(d.gpcp==d.obs)
cols=['period','target','issue','site','place','region','observed_mm','low','high','obs','ch','gpcp','call27','call28','call29','callraw','call291','raw_change','all_old_miss','all_new_and_old_missed','all_grids_agree','belowraw','nearraw','aboveraw','new_spread','new_route']
for name,p in [('NOAA-changes',d.raw_change!='Unchanged'),('Remaining-misses',d.all_new_and_old_missed),('Shared-recoveries',d.all_old_miss&(d.hitraw==1))]:
 d.loc[p,cols].to_csv(out/(name+'.csv'),index=False)
r=d[d.year>=2025]
assert r.all_new_and_old_missed.sum()==45
rows=[]
for period,part in [('Development',d[d.year<=2024]),('Replay',r),('All',d)]:
 for target,p in [('All',part),*list(part.groupby('target'))]:
  z=p[p.all_old_miss];w=z[z.hitraw==1];h=z[z.hitraw==0]
  rows.append(dict(period=period,target=target,n=len(p),errors_all_three=len(z),recovered=len(w),recovered_agree=w.all_grids_agree.sum(),remaining=len(h),remaining_agree=h.all_grids_agree.sum(),maximum_if_perfect_selection=len(p)-len(h)))
pd.DataFrame(rows).to_csv(out/'Error-analysis.csv',index=False)
print(pd.DataFrame(rows).query("target=='All'").to_string(index=False))
