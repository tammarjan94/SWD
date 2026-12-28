"""One fixed RMM ablation and an audit of the supplied class model export."""
from evaluate import out,here,base,write,read,keys,make_row,summarize
import datetime,sys,hashlib,csv,json
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
# Reuse the reviewed definitions before the submitted experiment's evaluation loop.
text=(base/'research/submitted/experiment.py').read_text().split('TEST=range(2001,2027)')[0]
defs={'__file__':str(base/'research/submitted/experiment.py')}
def inputs():
    old_argv=sys.argv
    try:
        sys.argv=['experiment.py',str(base)]
        exec(compile(text,'submitted_features','exec'),defs)
    finally:sys.argv=old_argv
def extract(path):
    series={}
    for line in path.read_text().splitlines()[2:]:
        c=line.split()
        if len(c)<7:continue
        d=datetime.date(*map(int,c[:3]))
        z=[float(v) for v in c[3:5]]
        if all(abs(x)<50 for x in z):series[d]=z
    samples={}
    for y in range(1982,2027):
        for m in [6,7,8,9]:
            last=datetime.date(y,m-1,7)
            days=[series.get(last-datetime.timedelta(days=k)) for k in range(14)]
            if any(v is None for v in days):
                samples[f'{y}-{m:02d}']=None;continue
            a,b=np.array(days).reshape(2,7,2).mean(axis=1)
            samples[f'{y}-{m:02d}']=[float(x) for x in [*a,*(a-b),np.linalg.norm(a)]]
    (here/'rmm.json').write_text(json.dumps(dict(source='https://www.bom.gov.au/clim_data/IDCKGEM000/rmm.74toRealtime.txt',
        last_usable_day='7th of preceding month',samples=samples),separators=(',',':')))
def audit():
    inputs();seq=read(here/'rmm.json')['samples']
    ids=defs['ids'];n=len(ids);features=defs['D']
    submitted=base/'research/submitted/results'
    old={(int(r['year']),int(r['month']),int(r['site'])):r for r in csv.DictReader((submitted/'walkforward_predictions.csv').open()) if r['model']=='three_class_specific'}
    print('RMM two complete 7-day periods ending on the 7th of the issue month:',len(seq)-list(seq.values()).count(None),'of',len(seq))
    Cs=[.003,.02,.1];names=['dry','mid','wet'];abbr={6:'Jun',7:'Jul',8:'Aug',9:'Sep'}
    supplied=read(submitted/'three_class_weights.json')
    rows=[];corrected={};forecast={};changed=0
    def predict(m,y,c,add=False,export=False):
        preds=[];points=defs['ids']
        for k,key in enumerate(names):
            x,t=features[key][m]
            if add:
                rmm=np.array([seq[f'{j}-{m:02d}'] or [np.nan]*5 for j in range(1982,2027) for s in ids])
                x=np.column_stack([x,rmm])
            limit=(min(y,2025)-1982)*n;ix=(y-1982)*n
            train=x[:limit];a,b=defs['scale'](train,x[ix:ix+n])
            mod=LogisticRegression(C=c,max_iter=3000).fit(a,(t[:limit]==k).astype(int))
            pred=mod.predict_proba(b)[:,1];preds.append(pred)
            if export:
                tag=abbr[m]+'_'+['below','near','above'][k]
                before=supplied[tag]
                if c==.02:
                    assert np.allclose(before['weights'],mod.coef_[0]) and np.isclose(before['intercept'],mod.intercept_[0])
                else:
                    assert c==.003
                    corrected[tag]={**before,'C':c,'weights':mod.coef_[0].tolist(),'intercept':float(mod.intercept_[0])}
        p=np.stack(preds,axis=1)
        return p/p.sum(axis=1,keepdims=True)
    def trial(y,j):
        key=y,j
        if key not in forecast:
            forecast[key]=np.vstack([predict(m,y,Cs[j],True) for m in (6,7,8,9)])
        return forecast[key]
    for y in range(2001,2027):
        t=min(y,2025)
        loss=lambda j:np.mean([defs['brier'](trial(q,j),defs['truth'](q)).mean() for q in range(t-8,t)])
        choice=min(range(3),key=loss);p=trial(y,choice)
        for mi,m in enumerate((6,7,8,9)):
            selected=int(old[y,m,ids[0]]['hyper_index'])
            baseline=predict(m,y,Cs[selected],export=y==2025)
            if y>=2025:
                assert selected==0
                alt=predict(m,y,.02,export=y==2025)
            for j,s in enumerate(ids):
                key=y,m,s;r=old[key]
                assert int(r['call'])==baseline[j].argmax()
                assert np.allclose([float(r['p_'+c]) for c in ('below','near','above')],baseline[j],atol=.000051)
                rows.append(make_row(key,'Submitted 3-class',baseline[j],f'C={Cs[selected]}'))
                rows.append(make_row(key,'3-class with MJO',p[mi*n+j],f'C={Cs[choice]}'))
                if y>=2025:
                    changed+=int(alt[j].argmax()!=baseline[j].argmax())
                    rows.append(make_row(key,'Submitted weights',alt[j],'C=0.02'))
    print('Reproduced all 1872 submitted class forecasts. Both recent seasons selected C=0.003. Submitted export C=0.02 changes',changed,'calls.')
    (out/'selected-weights.json').write_text(json.dumps(corrected,allow_nan=False,indent=1))
    write(out/'MJO-predictions.csv',rows)
    scored=summarize(rows);write(out/'MJO-scores.csv',scored)
    for row in scored:
        if row['group']=='overall': print(*[row[x] for x in ('period','model','hits','n','brier','ch_hits','gpcp_hits')])
if __name__=='__main__':
    if len(sys.argv)>1:extract(Path(sys.argv[1]))
    audit()
