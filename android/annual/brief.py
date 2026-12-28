"""Build the English regional outlook and its printable export. Inputs stop at issue time."""
import csv,html
from model import *
OUT=D.parent;A=OUT.parent/'app/assets';YEAR=2027
M=calendar.month_abbr
def watch(i,p):
 z=i//6
 if p in (1,2,12,13):
  return [
   "A southern disturbance needs Arabian Sea moisture to bring rain across Sindh. A northern track can leave most of the province dry.",
   "Western disturbances crossing the northern plains can bring widespread rain. A track along the foothills would favour the northeast over southern Punjab.",
   "Watch the subtropical jet and successive western disturbances. Mountain uplift can enhance precipitation, including high-elevation snow.",
   "A trough moving from Iran toward the southwest needs a supply of moisture. The track determines whether rainfall reaches the coast or stays inland."
  ][z]
 if p in (3,4,5,14):
  return [
   "Sea breezes can supply moisture, but spring heat alone does not produce rain. A passing trough can help thunderstorms develop.",
   "Heating and low-level moisture can fuel thunderstorms where a western trough provides lift. Dry westerlies would limit coverage.",
   "Late western disturbances and daytime heating can combine over the mountains. Storms may be confined to windward terrain.",
   "Watch for spring troughs crossing Iran. Moisture reaching the uplands favours showers, while dry downslope flow limits coverage."
  ][z]
 if p in (6,7,8,9,15):
  return [
   "Watch the monsoon trough and westward tracks of Bay of Bengal lows. An Arabian Sea inflow can sustain rainfall as systems approach Sindh.",
   "Lows crossing Gujarat or Rajasthan could reach the Thar region. A turn toward Punjab would reduce this signal.",
   "A westward-moving low over Rajasthan can send moist easterlies into eastern Sindh. Track shifts can leave a sharp rainfall gradient.",
   "Coastal convergence and onshore flow from the Arabian Sea matter most when a low draws moisture inland.",
   "A northwestern track from Rajasthan can spread rain into upper Sindh. A more southerly track would favour the lower Indus.",
   "Moist easterlies reaching the Kirthar foothills can enhance rainfall. A low weakening farther east would limit that effect.",
   "Watch the monsoon trough and easterly inflow from the Bay of Bengal. Interaction with a westerly trough can enhance rain along the foothills.",
   "Moist easterlies rising over the Potohar plateau can amplify rainfall, especially when an upper trough supplies lift.",
   "Persistent easterlies against the Himalayan foothills favour heavier rain. A southward trough shift could divert the moisture.",
   "Rain coverage depends on how far moist easterlies penetrate the plains and where the monsoon trough settles.",
   "Westward-moving lows crossing Rajasthan can reach the southern plains. A northern track would keep the main rain belt farther north.",
   "Moisture reaching the Sulaiman foothills can increase upslope rain. Weaker inland penetration would limit the area affected.",
   "Check how far humid easterlies penetrate inland. Interaction with westerlies can enhance rain over the northern terrain.",
   "Valley orientation and mountain uplift influence rainfall as monsoon moisture meets westerly flow.",
   "Moist easterlies reaching the Hazara slopes can produce concentrated rain. Wind direction controls which slopes receive it.",
   "Moisture crossing the upper Indus and local convergence can trigger storms in the valleys.",
   "A deep incursion of monsoon moisture is needed for widespread rain this far west. Terrain can isolate individual storms.",
   "Lows reaching the Indus plains can drive upslope flow toward the southwest. A weaker circulation would restrict rainfall.",
   "Monsoon moisture must travel far west to affect the interior. Rainfall can be concentrated along the eastern slopes.",
   "A westward extension of the trough can deliver moisture to the northern highlands. Terrain will influence coverage.",
   "Easterly flow from the Indus plain can strengthen rain on the eastern slopes if a low advances far enough west.",
   "Rain in the interior depends on deep moisture transport across the eastern ranges. Shallow inflow may dissipate before arrival.",
   "A substantial westward shift of the moisture corridor is needed for widespread rain in this arid belt.",
   "A coastal circulation drawing Arabian Sea moisture onshore can produce rain. Track and inland penetration remain uncertain."
  ][i]
 if p in (10,11,16):
  return [
   "After monsoon withdrawal, an Arabian Sea disturbance can dominate an otherwise dry month. No storm track is implied.",
   "Monitor residual easterly moisture and the first western disturbances. A single event can dominate the seasonal total.",
   "The return of westerlies can bring early rain or high-elevation snow. A delayed transition would reduce coverage.",
   "Watch early troughs arriving from the west and Arabian Sea activity near the coast. Neither event is resolved at this lead."
  ][z]
 return [
  "Much of the annual rain can come from a few monsoon systems. Their tracks can produce sharp differences within Sindh.",
  "Summer easterlies and cool-season western disturbances contribute separately. A wet monsoon can coexist with a dry winter.",
  "Western disturbances and monsoon inflow both contribute. Mountain precipitation and valley rainfall can differ sharply.",
  "Winter troughs are important in the west, while summer rain more often reaches the east. A provincial average can mask these contrasts."
 ][z]
def short(ms):return M[ms[0]] if len(ms)==1 else M[ms[0]]+'–'+M[ms[-1]]
def make(i,p):
 f=forecast(YEAR,p,i);k=f['k'];ms=f['known'];cnt=f['counts'];values=C['202612']['months']
 parent=R[i].get('parent',i)
 peak=max(cnt);leaders=[j for j,x in enumerate(cnt)if x==peak]
 hist=f"{cnt[k]} of 10 Pacific analogues were {LABEL[k].lower()}."
 if len(leaders)==1 and leaders[0]!=k:hist+=f" History alone leans {LABEL[leaders[0]].lower()}."
 if not ms:
  reason=hist+" The December run has no usable rainfall field for this period."
  if len(leaders)>1:reason+=" The top historical counts are tied."
  f['context']='Update with the preceding month’s NMME run when available. No ocean or circulation forecast is assumed here.'
  f['models']=[]
 else:
  n=len(ms);part=short(ms);rec=[values[str(m)] for m in ms]
  models=[[s,sum(r['models'][s][i]for r in rec)]for s in rec[0]['models']]
  up=sum(v>0 for s,v in models);rain=f['raw'];t=float(np.mean([r['t'][i]for r in rec]))
  seas={s:float(np.mean([r['marine'][s]for r in rec]))for s in rec[0]['marine']}
  z=[np.mean([r[s]for r in rec])for s in ['west','east']]
  lines=[f"{part} · NMME rainfall anomaly {rain:+.1f} mm."]
  if i!=parent:lines.append(f"{R[i]['province']} averages {f['broad']:+.1f} mm.")
  lines.append(f"{up} of 5 model means are wetter than their own normals.")
  if k==2 and rain<0 or k==0 and rain>0:lines.append("The guidance and historical signal differ.")
  lines.append(hist)
  base=100*(cnt[k]+10*f['base'][k])/20
  delta=100*f['p'][k]-base
  if abs(delta)>=.1:
   lines.append(f"The model {'raises' if delta>0 else 'lowers'} the {LABEL[k].lower().replace(' normal','-normal')} weight by {abs(delta):.1f} percentage points.")
  else:lines.append("The model barely changes the historical weighting.")
  if n!=len(WINDOWS[p]):lines.append("The remaining months rely on history.")
  reason=' '.join(lines)
  f['models']=models
  f['context']=(f"{part} mean anomalies\nArabian Sea {seas['Arabian']:+.2f} °C   •   Bay of Bengal {seas['Bay']:+.2f} °C\n"
    f"Pacific Niño 3.4 box {seas['Nino']:+.2f} °C\nIndian Ocean west minus east {seas['WIO']-seas['EIO']:+.2f} °C\n"
    f"Air at 2 m {t:+.2f} °C\n200 hPa heights, west / east {z[0]:+.0f} / {z[1]:+.0f} m\n\n"
    "These are forecast indicators. The ocean gradient is a proxy. Warm water can favour moisture supply, but transport and uplift determine rainfall. Heights alone do not locate the jet.")
 f['brief']=reason
 if f['gap']<1e-10:f['brief']+=" The reported class follows a fixed tie rule."
 f['watch']=watch(i,p)
 f['evidence']=(f"August–October 2026 Niño 3.4 averaged {NINO[2026][0]:+.2f} °C. From August to October it changed by {NINO[2026][1]:+.2f} °C. "
  "The closest ten historical matches contribute half the starting weight.\n\n"
  f"Below {cnt[0]}   •   Near {cnt[1]}   •   Above {cnt[2]}\nAnalogue target years in order of similarity\n"+', '.join(map(str,f['years'])))
 f['strength']='Nearly tied' if f['gap']<.0005 else 'Close call' if f['gap']<.05 else 'Leading category'
 f['qualifier']=(' Very low normal rainfall makes category changes sensitive to small totals.' if f['normal']<10 else '')
 f['data']=short(ms)+' model coverage' if ms else 'Historical estimate only'
 return f
def build():
 records=[dict(**r,periods=[make(i,p)for p in range(17)])for i,r in enumerate(R)]
 encoded=json.dumps(records,ensure_ascii=False,separators=(',',':'),allow_nan=False)
 (A/'annual.json').write_text(encoded)
 with (A/'annual.csv').open('w',newline='')as h:
  w=csv.writer(h);w.writerow(['year','period','season','province','area','source','issue','model_months','forecast','below_weight','near_weight','above_weight','expected_mm','normal_mm','near_low_mm','near_high_mm','model_anomaly_mm','analysis','monitor','context','analogues'])
  for r in records:
   for p,f in enumerate(r['periods']):
    w.writerow([YEAR,NAMES[p],group(p),r['province'],r['name'],f['source'],f['issue'],f['data'],LABEL[f['k']],*np.round(f['p'],6),*np.round([f[x]for x in ['mm','normal','lo','hi']],4),''if f['raw']is None else round(f['raw'],4),f['brief'],f['watch'],f['context'],f['evidence']])
 template=(OUT/'report.html').read_text()
 (A/'annual.html').write_text(template.replace('__FORECASTS__',encoded.replace('</','<\\/')))
 print(len(records)*17,'outlooks',records[0]['periods'][0]['normal'],nearest(2027))
 print('Sindh monsoon',records[0]['periods'][15])
if __name__=='__main__':build()
