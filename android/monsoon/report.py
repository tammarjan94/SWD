"""Self-contained audit with daily rainfall and satellite context for each point-month."""
from pathlib import Path
import numpy as np,pandas as pd,json
D=Path(__file__).resolve().parent;R=D.parent/'research';A=D.parent/'app/assets'
out=D.parent/'docs/current/TMD-2.7-Monsoon.html'
sites=json.load((A/'sites.json').open())
df=pd.read_csv(D/'cases.csv')
assert len(df)==288 and df.old_hit.sum()==120 and df.new_hit.sum()==129
fr=pd.read_csv(D/'frames.csv.gz');im=fr[fr.layer=='im'].copy()
im['im']=np.select([im.file_ok==0,im.visible==1,im.pixels_around>0],[-1,2,1],default=0)
cm=pd.read_csv(D/'cmorph-daily.csv.gz')
c=cm.merge(im,on=['site','utc_day'],validate='1:1').set_index(['site','target']).sort_index()
passage=pd.read_csv(D/'passages.csv')
e={s['site']:pd.read_csv(R/('era%d.csv.gz'%s['site']),index_col=0,parse_dates=True)for s in sites}
figures=[]
for a in df.itertuples():
 x=c.loc[a.site,a.target].sort_values('utc_day');y=e[a.site].loc[a.target,'p']
 assert len(x)==len(y) and abs(sum(y)-a.actual)<.01
 t=passage[(passage.site==a.site)&(passage.target==a.target)].sort_values('distance_km')
 figures.append(dict(rain=y.tolist(),cm=x.cmorph_mm.round(2).tolist(),im=x.im.tolist(),east=int(sum(t.origin=='Eastern box first')),nearest=t.iloc[0].closest_pkt if len(t) else None,km=int(round(t.iloc[0].distance_km)) if len(t) else None))
def js(a):return json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False).replace('</','<\\/')
rows=json.loads(df.to_json(orient='records',double_precision=5))
for r,d in zip(rows,figures):r.update(d)
rho=pd.read_csv(D/'drivers-by-month.csv')
assert len(rho)==480
template=(D/'report.tmpl').read_text()
out.write_text(template.replace('@@CASES@@',js(rows)).replace('@@RHO@@',rho.to_json(orient='records',double_precision=4)))
print(len(rows),sum(len(r['rain'])for r in rows),'days',out.stat().st_size,'bytes')
