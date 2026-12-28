"""Score forecasts after the calculation. No incomplete, disputed, or tied cases removed."""
import calendar,csv,json,math,statistics,collections
from pathlib import Path
base=Path(__file__).resolve().parents[1]
out=base/'results/2.9'
def read(p):return json.loads((base/p).read_text())
def index(seq):
    result={(r['target'],int(r['site'])):r for r in seq}
    assert len(result)==len(seq)
    return result
def write(name,rows):
    with (out/name).open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=rows[0]);w.writeheader()
        for x in rows:w.writerow({k:round(v,9) if isinstance(v,float) else v for k,v in x.items()})
def cat(v,lc,hc):return 0 if v<lc else 2 if v>hc else 1
def delta(a,b):return 'Recovered' if a>b else 'Lost' if a<b else 'Both correct' if a else 'Both missed'
def grouped(a,period,field,key):
    n=len(a)
    info=dict(period=period,group=field,key=key,n=n,required=math.ceil(.9*n))
    for k in ('27','28','29'):
        calls=[r['call'+k] for r in a]
        def count(fn):return sum(fn(c,r) for c,r in zip(calls,a))
        hits=count(lambda c,r:c==r['obs'])
        for name,value in dict(hits=hits,accuracy_pct=100*hits/n,shortfall=max(0,math.ceil(.9*n)-hits),
          brier=statistics.mean(r['brier'+k] for r in a),mae=statistics.mean(r['mae'+k] for r in a),
          wet_missed=count(lambda c,r:c!=2 and r['obs']==2),wet_false=count(lambda c,r:c==2 and r['obs']!=2),
          opposites=count(lambda c,r:abs(c-r['obs'])==2),wet_to_dry=count(lambda c,r:c==0 and r['obs']==2),
          below=count(lambda c,r:c==r['obs']==0),near=count(lambda c,r:c==r['obs']==1),above=count(lambda c,r:c==r['obs']==2),
          ch_hits=count(lambda c,r:c==r['ch']),gpcp_hits=count(lambda c,r:c==r['gpcp'])).items(): info[name+k]=value
    for k in ['27','28']:
        for label in ['Recovered','Lost']:
            info[label.lower()+'_vs_'+k]=sum(x['change_vs_'+k]==label for x in a)
    info.update(ch_era5=sum(x['ch']==x['obs'] for x in a),gpcp_era5=sum(x['gpcp']==x['obs'] for x in a),
                veto=sum(x['veto'] for x in a),protected=sum(x['protect'] for x in a))
    return info
def calculate():
    predictions=index(read('results/predictions.json'));future=index(read('results/2.9/Forecasts.json'))
    # Score with full-precision 1981–2010 cutoffs, keeping the original tie rule.
    earlier=index(list(csv.DictReader((base/'research/tmd27.csv').open())))
    days=index(read('research/days27.json')+read('research/observations.json'))
    legacy=index(read('app/assets/trials.json'))
    assert len(predictions)==432 and days.keys()==predictions.keys()==future.keys()==legacy.keys()
    rows=[];full=[];light=[]
    for pair,p in predictions.items():
        target,i=pair;v=future[pair];old=legacy[pair];d=days[pair];rain=d['rain'];yr,mo=map(int,target.split('-'))
        assert len(rain)==calendar.monthrange(yr,mo)[1] and all(math.isfinite(q) and q>=0 for q in rain)
        assert p['issue']==v['issue']==f'{yr}-{mo-1:02d}' and v['through']==min(yr-1,2024)
        actual=round(sum(rain),1);lo,hi=p['cuts'];y=cat(actual,lo,hi)
        assert actual==old['observed_mm'] and y==old['obs']
        if pair in earlier:
            z=earlier[pair]
            ch,gpcp=float(z['chirps3_mm']),float(z['gpcp_value'])
            chCuts=[float(z['ch_'+k]) for k in ['low','high']]
            gcCuts=[float(z['gpcp_'+k]) for k in ['low','high']]
            assert y==int(z['observed']) and actual==float(z['actual'])
        else:
            ch,gpcp,chCuts,gcCuts=d['chirps'],d['gpcp'],d['ch_cuts'],d['gpcp_cuts']
        assert cat(ch,*chCuts)==old['ch'] and cat(gpcp,*gcCuts)==old['gpcp']
        r=dict(period='Development' if yr<2025 else 'Replay',target=target,issue=p['issue'],site=i,
               place=old['place'],region=old['region'],year=yr,month=mo,through=v['through'],observed_mm=actual,
               low=lo,high=hi,normal=p['norm'],obs=y,ch=old['ch'],ch_mm=ch,ch_low=chCuts[0],ch_high=chCuts[1],
               gpcp=old['gpcp'],gpcp_mm=gpcp,gpcp_low=gcCuts[0],gpcp_high=gcCuts[1])
        detail={}
        for k in ['27','28','29']:
            q=v if k=='29' else p
            prob=q['prob'+k];mm=q['mm'+k]
            assert len(prob)==3 and all(0<=j<=1 for j in prob) and abs(sum(prob)-1)<1e-9 and math.isfinite(mm) and mm>=0
            assert all(j==0 or prior>0 for j,prior in zip(prob,p['prior']))
            call=prob.index(max(prob))
            if k!='29':assert call==old['call'+k]
            r.update({'call'+k:call,'hit'+k:int(call==y),'mm'+k:mm,'mae'+k:abs(actual-mm),
                      'brier'+k:sum((j-(l==y))**2 for l,j in enumerate(prob))})
            r.update({name+k:j for name,j in zip(('below','near','above'),prob)})
            detail['prob'+k]=prob
        r.update({k:v[k] for k in ['index','local','veto','protect']})
        r.update({'guide_'+k:w for k,w in v['g'].items() if k not in ['id','target','issue']})
        r.update({'log_'+k:w for k,w in zip(['below','near','above'],v['weights'])})
        for k in ['27','28']:r['change_vs_'+k]=delta(r['hit29'],r['hit'+k])
        rows.append(r)
        full.append(dict(**r,**detail,rain=rain))
        keys=['target','site','call29','hit29','mm29','brier29','veto','protect','change_vs_27','change_vs_28']
        light.append({**{k:r[k] for k in keys},'prob29':detail['prob29']})
    assert len(set(r['site'] for r in rows))==18 and set(collections.Counter(r['target'] for r in rows).values())=={18}
    write('Cases.csv',rows);write('Misses.csv',[x for x in rows if not x['hit29']])
    write('Changes.csv',[r for r in rows if r['call29']!=r['call27'] or r['call29']!=r['call28']])
    (base/'app/assets/challenge.json').write_text(json.dumps(light,separators=(',',':'),allow_nan=False))
    # Descriptive only. A choice made after seeing rain can never be a forecast.
    shared=[dict(**r,all_references_agree=int(r['ch']==r['obs']==r['gpcp']),
                unanimous_call=int(r['call27']==r['call28']==r['call29']))
            for r in rows if r['hit27']==r['hit28']==r['hit29']==0]
    write('Shared-misses.csv',shared)
    groups=[];checks=[];matrix=[]
    for label in ['Development','Replay']:
        a=[r for r in rows if r['period']==label]
        for key in ['overall','year','region','month','region_month','obs','place','target']:
            by=collections.defaultdict(list)
            for r in a:
                k='JJAS' if key=='overall' else (r['region']+' '+str(r['month']).zfill(2) if key=='region_month' else r[key])
                by[k].append(r)
            for k,b in by.items():groups.append(grouped(b,label,key,k))
        for time in sorted(set(x['target'] for x in a)):
            b=[r for r in a if r['target']!=time]
            row=grouped(b,label,'omitted',time)
            checks.append({k:row[k] for k in ['period','key','n','hits27','hits28','hits29','brier27','brier28','brier29']}|
                {'net_vs_27':row['hits29']-row['hits27'],'net_vs_28':row['hits29']-row['hits28']})
        for k in ['27','28','29']:
            for ref in ['obs','ch','gpcp']:
                for value,name in enumerate(['Below','Near','Above']):
                    b=[x for x in a if x[ref]==value]
                    matrix.append(dict(period=label,model=k,reference=ref,observed=name,n=len(b),
                        **{c:sum(x['call'+k]==j for x in b) for j,c in enumerate(['Below','Near','Above'])}))
    write('Scores.csv',groups);write('Omit-month.csv',checks);write('Confusion.csv',matrix)
    for x in groups:
        if x['group'] in ('overall','region','month','year'):
            print(x['period'],x['key'],x['n'],*[x['hits'+k] for k in ('27','28','29')],x['ch_hits29'],x['gpcp_hits29'])
    return full
if __name__=='__main__':calculate()
