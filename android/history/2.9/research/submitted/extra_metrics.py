"""Confusion, wet misses/false alarms, reversals, MAE and change vs TMD 2.7. python3 extra_metrics.py <handoff dir>"""
import sys,csv
from pathlib import Path
import numpy as np
here=Path(__file__).resolve().parent
exec((here/'experiment.py').read_text().split("TEST=range(2001,2027)")[0])
pred=list(csv.DictReader((here/'results/walkforward_predictions.csv').open()))
out=[]
for fam in FAMILIES:
    for lab,(a0,a1) in dict(long=(2001,2020),development=(2021,2024),replay=(2025,2026)).items():
        a=[r for r in pred if r['model']==fam and a0<=int(r['year'])<=a1]
        M=np.zeros((3,3),int);mae=[];rec=lost=0
        for r in a:
            y,m,s,o,c=(int(r[k]) for k in ('year','month','site','obs','call'));M[o,c]+=1
            key=(y,m,s)
            actual=float(caseby[key]['observed_mm']) if key in caseby else S[ids.index(s)]['history']['p'][ix(y,m)]
            base=np.array([S[ids.index(s)]['history']['p'][ix(t,m)] for t in range(1981,2011)])
            cls=np.array([cat(v,cuts[s,m]) for v in base]);p=[float(r['p_'+k]) for k in ('below','near','above')]
            means=[base[cls==k].mean() if (cls==k).any() else base.mean() for k in range(3)]
            mae.append(abs(actual-np.dot(p,means)))
            if key in caseby:
                h=int(c==o);h27=int(caseby[key]['hit27']);rec+=h>h27;lost+=h<h27
        out.append(dict(model=fam,period=lab,n=len(a),mae_mm=round(float(np.mean(mae)),2),wet_missed=int(M[2,:2].sum()),
          wet_false_alarm=int(M[:2,2].sum()),wet_to_dry=int(M[2,0]),dry_to_wet=int(M[0,2]),
          recovered_vs_TMD27=rec if lab!='long' else 'NA',lost_vs_TMD27=lost if lab!='long' else 'NA',
          **{f'obs{i}_call{j}':int(M[i,j]) for i in range(3) for j in range(3)}))
with (here/'results/walkforward_extra_metrics.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=out[0]);w.writeheader();w.writerows(out)
for o in out:
    if o['model'] in('three_class_specific','random_forest'):print(o)
