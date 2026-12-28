"""Generate the readable verification summary directly from the rerun records."""
from model import *
from collections import Counter
import csv,statistics
OUT=D.parent
def read(name):return list(csv.DictReader((OUT/name).open()))
replay=read('Replay.csv')
assert len(replay)==7248
def take(route='Previous month',unit='zone',province=None,target=None):
 return [r for r in replay if r['experiment']==route and r['unit']==unit and (not province or r['province']==province) and (not target or r['target']in target)]
def hit(rows,product='GPCC'):
 h=sum(int(x[product+'_hit'])for x in rows)
 return f"{h}/{len(rows)} ({h/len(rows):.1%})"
def constant(rows,k=2):
 h=sum(r['GPCC_class']==LABEL[k]for r in rows)
 return f'{h}/{len(rows)} ({h/len(rows):.1%})'
def table(head,rows):
 return '\n'.join(['| '+' | '.join(head)+' |','|'+'---|'*len(head)]+['| '+' | '.join(map(str,row))+' |'for row in rows])+'\n'
ref=['GPCC','CHIRPS','GPCP']
province=[None,'Sindh','Punjab','KPK','Balochistan']
wet=NAMES[6:10]
def result(label,r):return [label,*[hit(r,j) for j in ref],constant(r)]
def byprovince(method,target,unit):
 return table(['Area','GPCC','CHIRPS','GPCP','Always above · GPCC'],[result(p or 'Combined',take(method,unit,p,target))for p in province])
s=['# TMD 2.9.5 verification','The 90% monsoon accuracy target was not reached. The model weights shown in the outlook express relative support. Only a comparison with a later reference can measure a hit. The 2027 outlook is unverified.']
s+=['## Previous calendar month · June–September 2019–2026','Each forecast is compared with a single month. These 32 issue windows per area are the closest regional test to the earlier one-month objective. The always-above comparison assigns the wet category to every case.','### Five zones per province',byprovince('Previous month',wet,'zone'),'### Provincial totals for each month',byprovince('Previous month',wet,'province')]
s+=['## December issue · June–September total','Each case below is a complete monsoon total. The sample contains only eight seasons. The monthly and seasonal tables have different targets and cannot be combined.','### Five zones per province',byprovince('December totals',['Monsoon'],'zone'),'### Province-wide totals',byprovince('December totals',['Monsoon'],'province')]
s+=['## Monthly outlook across the 20 zones','The final available target month is September 2026. October–December therefore have fewer examples.',table(['Month','December issue · GPCC','Previous month · GPCC','Previous month · CHIRPS','Previous month · GPCP'],[[m,hit(take('December monthly',target=[m])),*[hit(take(target=[m]),r)for r in ref]]for m in NAMES[1:13]]+[['All',hit(take('December monthly')),*[hit(take(),r)for r in ref]]])]
s+=['## December issue · full period outcomes by zone',table(['Target','GPCC','CHIRPS','GPCP','Always above · GPCC'],[result(n,take('December totals',target=[n]))for n in [NAMES[0]]+NAMES[13:]])]
s+=['## Sindh · June–September monthly issues',table(['Sub-region','GPCC','CHIRPS','GPCP','Always above · GPCC'],[result(z['name'],[r for r in take(target=wet) if r['area']==z['name']])for z in R[1:6]])]
sub=take(target=wet)
assert len(sub)==640 and sum(int(r['GPCC_hit'])for r in sub)==277 and sum(int(r['CHIRPS_hit'])for r in sub)==286 and sum(int(r['GPCP_hit'])for r in sub)==268
def row(k):
 counts=[sum(r['forecast']==LABEL[k] and r['GPCC_class']==c for r in sub) for c in LABEL]
 return [LABEL[k],*counts,sum(counts),f'{counts[k]/sum(counts):.1%}'if sum(counts) else '—']
s+=['## Which categories were missed','The rows show the previous-month monsoon call and the columns show the GPCC outcome over all zones.',table(['Forecast','Below','Near','Above','Calls','Correct among calls'],[row(k)for k in range(3)])]
s+=['## Stability by year',table(['Target year','GPCC','CHIRPS','GPCP','Always above · GPCC'],[result(y,[r for r in sub if r['year']==str(y)])for y in range(2019,2027)])]
series=read('History-only.csv')
rows=[]
for mode,targets in [('All months',NAMES[1:13]),('Monsoon months',wet),('September–December',NAMES[9:13]),('Monsoon total',['Monsoon'])]:
 v=[x for x in series if x['unit']=='zone'and x['target']in targets]
 hits=sum(int(x['hit'])for x in v)
 rows.append([mode,f'{hits}/{len(v)} ({hits/len(v):.1%})',f"{statistics.mean(float(x['brier'])for x in v):.4f}",f"{statistics.mean(float(x['climate_brier'])for x in v):.4f}"])
s+=['## History-only experiment · 2012 to September 2026','This longer replay switches off model guidance. Brier scores compare the complete three-class weight vectors with outcomes. Lower is better. Categories use the 1981–2010 reference.',table(['Window','GPCC','History Brier','Climate Brier'],rows)]
s+=['## What can be concluded','The previous-month monsoon hit rate on these zones falls below a constant above-normal call. In this wet sample a model can score well on raw accuracy by missing most dry or normal periods. Treat these regional forecasts as experimental. The existing TMD 2.7 point model remains available. Its 129/288 monsoon cases use a different geography, verification reference and sample, so that rate is not a like-for-like comparison.','GPCC is a gauge analysis. CHIRPS and GPCP blend satellite information with gauges. The same observations can underpin several references. The region count exaggerates the number of independent weather events. The historical files can be revised, and development years were inspected. These rates give no guarantee for a future season.','The archived 2024 panel’s provincial category comparison was 4/4 for that one season. It used a separate five-class definition. The reference report and ranking remain in the historical project files.','See [the methodology](METHOD.md), [all cases](Replay.csv), [summaries and benchmarks](Scores.csv) and [paired regressions](Matched-windows.csv).']
(OUT/'VERIFICATION.md').write_text('\n\n'.join(s)+'\n')
print('Verification document complete.')
