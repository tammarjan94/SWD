"""16 province-month cells: driver correlations (1981-2020), skill, satellite checks, and exported
three-class weights. Run after experiment.py: python3 province_month.py <handoff dir>"""
import sys,csv,json
from pathlib import Path
import numpy as np
here=Path(__file__).resolve().parent
src=(here/'experiment.py').read_text().split("TEST=range(2001,2027)")[0]
exec(src)
prov=['Sindh','Punjab','KP','Balochistan'];mn={6:'Jun',7:'Jul',8:'Aug',9:'Sep'}
names=GROUPS['ocean']+GROUPS['circ']+GROUPS['land']
def series(p,m,key='p'):
    return np.array([np.mean([np.sqrt(s['history'][key][ix(y,m)]) if key=='p' else s['history'][key][ix(y,m)] for s in S if s['site']//5==p]) for y in range(1981,2021)])
def corr(a,b):
    k=np.isfinite(a)&np.isfinite(b)
    if k.sum()<30 or a[k].std()<1e-9 or b[k].std()<1e-9: return np.nan
    t=np.arange(len(a))[k]
    d=lambda v:v-np.polyval(np.polyfit(t,v,1),t)   # linear detrend
    return float(np.corrcoef(d(a[k]),d(b[k]))[0,1])
out=[]
for p in range(4):
    for m in MONTHS:
        r=series(p,m);row=dict(province=prov[p],month=mn[m])
        for label,lag in [('lag2_issue_time',2),('same_month_NOT_usable',0)]:
            c={n:corr(np.array([val(n,ix(y,m)-lag) for y in range(1981,2021)]),r) for n in names}
            top=sorted([(n,v) for n,v in c.items() if np.isfinite(v)],key=lambda z:-abs(z[1]))[:3]
            row[label+'_top3']='; '.join(f'{n} {v:+.2f}' for n,v in top)
        for n in ['nino','dmi','Arabian','BaySST','Trough','JetLat','Moisture','Soil']:
            row['r_lag2_'+n]=round(corr(np.array([val(n,ix(y,m)-2) for y in range(1981,2021)]),r),2)
        for k,lab in [('low','monsoon_low_count'),('wd','western_disturbance_count')]:
            row['r_same_month_'+lab]=round(corr(series(p,m,k),r),2)
        out.append(row)
with (here/'results/province_month_drivers.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=out[0]);w.writeheader();w.writerows(out)
for o in out: print(o['province'],o['month'],'| lag2:',o['lag2_issue_time_top3'],'| same:',o['same_month_NOT_usable_top3'],'| low',o['r_same_month_monsoon_low_count'],'wd',o['r_same_month_western_disturbance_count'])
# skill per cell
pred=list(csv.DictReader((here/'results/walkforward_predictions.csv').open()))
print('CELL climatology/trailing/three_class on 2001-2020 | TMD29 dev replay | refs ch,gpcp agree with ERA5 2021-26')
cells=[]
for p in range(4):
    for m in MONTHS:
        row=dict(province=prov[p],month=mn[m])
        for fam in ['climatology_1981_2010','trailing_climatology','three_class_specific','random_forest']:
            a=[r for r in pred if r['model']==fam and int(r['month'])==m and int(r['site'])//5==p and int(r['year'])<=2020]
            row[fam+'_pct_2001_2020']=round(100*np.mean([r['obs']==r['call'] for r in a]),1)
        a=[r for r in cases if r['region']==prov[p] and int(r['month'])==m]
        for per,lab in [('Development','dev'),('Replay','replay')]:
            b=[r for r in a if r['period']==per];row['tmd29_'+lab]=f"{sum(int(r['hit29']) for r in b)}/{len(b)}"
            row['tmd29_'+lab+'_vs_chirps']=f"{sum(r['call29']==r['ch'] for r in b)}/{len(b)}"
            row['tmd29_'+lab+'_vs_gpcp']=f"{sum(r['call29']==r['gpcp'] for r in b)}/{len(b)}"
        row['chirps_agrees_era5']=f"{sum(r['ch']==r['obs'] for r in a)}/{len(a)}"
        row['gpcp_agrees_era5']=f"{sum(r['gpcp']==r['obs'] for r in a)}/{len(a)}"
        cells.append(row);print(row)
with (here/'results/province_month_skill.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=cells[0]);w.writeheader();w.writerows(cells)
# satellite check of walk-forward models, 2021-26
for fam in FAMILIES:
    for ys in [(2021,2024),(2025,2026)]:
        a=[r for r in pred if r['model']==fam and ys[0]<=int(r['year'])<=ys[1]]
        g=lambda ref:sum(int(r['call'])==int(caseby[int(r['year']),int(r['month']),int(r['site'])][ref]) for r in a)
        print('SAT',fam,ys,'chirps',g('ch'),'gpcp',g('gpcp'),len(a))
# exact weights of the three-class model, fit <=2024, C=.02
W={}
for m in MONTHS:
    for k,key,label in [(0,'dry','below'),(1,'mid','near'),(2,'wet','above')]:
        x,t,_=split(key,m,2025)
        mu=np.nanmean(x,0);z=np.where(np.isfinite(x),x,mu);sd=z.std(0);sd[sd<1e-6]=1
        a,_b=scale(x,x[:1])
        mod=LogisticRegression(C=.02,max_iter=3000).fit(a,(t==k).astype(int))
        feats=GROUPS[key]+['nino_3month_change','prov_Sindh','prov_Punjab','prov_KP','prov_Bal','trail12_below','trail12_near','trail12_above']
        W[f'{mn[m]}_{label}']=dict(intercept=float(mod.intercept_[0]),features=feats,weights=mod.coef_[0].tolist(),mean=mu.tolist(),sd=sd.tolist())
(here/'results/three_class_weights.json').write_text(json.dumps(W,indent=1))
th=[dict(site=s['site'],name=s['name'],month=mn[m],below_if_less_than=round(float(cuts[s['site'],m][0]),4),above_if_more_than=round(float(cuts[s['site'],m][1]),4)) for s in S for m in MONTHS]
with (here/'results/thresholds_era5_1981_2010.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=th[0]);w.writeheader();w.writerows(th)
