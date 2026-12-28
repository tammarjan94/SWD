"""Standalone, offline browser for all prior above-normal misses."""
from pathlib import Path
import json, pandas as pd
P=Path(__file__).resolve().parent
a=pd.read_csv(P/'paired.csv.gz')
b=pd.read_csv(P/'missed-months-285.csv')
cases=[]
for _,x in b.sort_values(['target','site']).iterrows():
 s=a[(a.site==x.site)&(a.target==x.target)].sort_values('lead')
 assert len(s)==11
 record=x[['place','region','target','p_value','p_high','gpcp_class','chirps_class','wet_days','base_wet_days','peak_day','peak_mm','spells','longest_wet','wd_tracks','low_tracks','tc_tracks','overlap_days','context','old_miss','new_miss','recovered','regression','active_spells','top3_share']].copy()
 obj=json.loads(record.to_json(double_precision=3))
 obj['rows']=json.loads(s[['lead','init','old_pick','old_above','new_pick','new_above','old_reason','NMME_used']].to_json(orient='values',double_precision=4))
 cases.append(obj)
assert len(cases)==285 and sum(i['old_miss'] for i in cases)==2737
template=(P/'explorer.tmpl').read_text()
(P.parent/'docs/current/Miss-Explorer.html').write_text(template.replace('/*ROWS*/[]',json.dumps(cases,allow_nan=False,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')))
