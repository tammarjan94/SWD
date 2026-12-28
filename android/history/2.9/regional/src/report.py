"""Seven-page, fixed-issue bulletin. Rebuild from the released numerical outputs."""
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from pathlib import Path
from statistics import mean
import json,csv,os,re
font=Path(os.getenv('LATO_DIR','/usr/share/fonts/truetype/artifacts/lato'))
for w,name in [('Regular','400Regular'),('Bold','700Bold')]:fm.registerFont(TTFont(w,str(font/('Lato_'+name+'.ttf'))))
def data(k):return json.loads(Path('data/'+k+'.json').read_text())
def rows(k):return list(csv.DictReader(open('results/'+k+'.csv')))
R=data('regions');F=data('guidance')['202612'];M=data('spread')['202612'];A=rows('Outlook-2027');s=rows('Scores')
O=A[:24];assert [r['name']for r in R]==[q['region']for q in O]
Q=[A[24+j*24:48+j*24]for j in range(3)]
assert all(q['call']=='Above normal'for q in O)
story=re.findall(r"^'(.+)'[,]?$",Path('src/view.js').read_text().split('const regionStory=[')[1].split('];')[0],re.M)
assert len(story)==24
def metric(mode,level,area='All',ref='GPCC',period='2021-2026'):
 q=next(q for q in s if (q['mode'],q['level'],q['area'],q['ref'],q['range'])==(mode,level,area,ref,period))
 return q['hits']+'/'+q['total']
def delta(r):return float(r['local_anomaly_mm'])
def pct(r):return f"{float(r['above'])*100:.1f}%"
def sig(x):return f'{x:+.1f}'
def models(i):return [sum(m[i]for m in z['values'].values())for z in M.values()]
W,H=595,842;L=36;U=559;B=523
navy='#102E3E';ink='#183747';muted='#4B6471';sea='#006E68';line='#D8E6E5';pale='#EDF5F3';ice='#EAF3FB';white='#FFFFFF';tan='#FFF2DD';brown='#924311'
colors={'Above':('#DEEEFA','#075A87'),'Below':('#FFE9D1','#944210'),'Near':('#E4EEE9','#3E5B4C')}
pdf=Canvas('../TMD-2.9.2-Outlook-2027.pdf',pagesize=(W,H),pageCompression=1,invariant=1)
pdf.setTitle('TMD 2.9.2 | Regional Monsoon Outlook · June–August 2027');pdf.setAuthor('TMD · Regional research edition')
def rect(x,y,w,h,c,r=0):
 pdf.setFillColor(HexColor(c));pdf.roundRect(x,H-y-h,w,h,r,fill=1,stroke=0)
def text(x,y,v,size=11,col=ink,b=False,align='left',maxw=None):
 font='Bold'if b else 'Regular';v=str(v)
 if maxw and fm.stringWidth(v,font,size)>maxw:size=min(size,maxw/fm.stringWidth(v,font,1))
 pdf.setFont(font,size);pdf.setFillColor(HexColor(col))
 {'left':pdf.drawString,'right':pdf.drawRightString,'center':pdf.drawCentredString}[align](x,H-y,v)
def para(x,y,val,w=B,size=11.4,leading=15,col=ink,b=False,limit=None):
 lines=simpleSplit(val,'Bold'if b else 'Regular',size,w)
 for a in lines:text(x,y,a,size,col,b);y+=leading
 if limit and y-leading>limit:raise Exception((lines[0],y-leading,limit))
 return y
def head(j,section,title,subtitle):
 rect(0,0,W,5,sea)
 text(L,31,'TMD   /   2.9.2',11,sea,True);text(U,31,'REGIONAL MONSOON     /     '+section,9,muted,True,'right')
 rect(L,43,B,.8,line);text(L,78,title,26,navy,True,maxw=B)
 text(L,99,subtitle,11,muted,maxw=B)
 rect(L,800,B,.8,line);text(L,818,'26 DEC 2026     /     NOAA ISSUE  07 DEC 2026     /     RESEARCH OUTLOOK',8.6,muted,True);text(U,818,str(j)+'   /   7',9,sea,True,'right')
def title(y,v):text(L,y,v,14,navy,True)
def box(y,label,body,h=74,bg=pale):
 rect(L,y,B,h,bg,8);text(L+13,y+19,label,11.5,sea if bg==pale else brown,True)
 para(L+13,y+37,body,B-26,10.7,13.5,ink,limit=y+h-7)
def table(y,headers,widths,rr,ht=26):
 assert sum(widths)==B;rect(L,y,B,23,navy,4);x=L
 for j,(w,v)in enumerate(zip(widths,headers)):
  text(x+7 if not j else x+w/2,y+15,v,9,white,True,'left'if not j else 'center',w-9);x+=w
 y+=23
 for ii,r in enumerate(rr):
  if ii%2==0:rect(L,y,B,ht,'#F0F6F5')
  x=L
  for j,(w,v) in enumerate(zip(widths,r)):
   c=ink
   if v in colors:
    bg,c=colors[v];rect(x+3,y+(ht-17)/2,w-6,17,bg,4)
   text(x+7 if not j else x+w/2,y+ht/2+3.3,v,10.2,c,j==0 or v in colors,'left'if not j else 'center',w-10);x+=w
  y+=ht
 return y
def mini(i,x,y,w,h):
 ids=R[i]['children'];pts=[p for j in ids for ring in R[j]['map']for p in ring]
 x0=min(a for a,b in pts);y0=max(b for a,b in pts);dx=(max(a for a,b in pts)-x0)*.86;dy=y0-min(b for a,b in pts);k=min(w/dx,h/dy)
 def loc(a,b):return x+w/2+((a-x0)*.86-dx/2)*k,y+h/2+((y0-b)-dy/2)*k
 for j in ids:
  cc=colors[Q[0][j]['call'].split()[0]];pdf.setFillColor(HexColor(cc[0]));pdf.setStrokeColor(HexColor(ink));pdf.setLineWidth(.5)
  for ring in R[j]['map']:
   path=pdf.beginPath()
   for z,(a,b)in enumerate(ring):
    xx,yy=loc(a,b);(path.lineTo if z else path.moveTo)(xx,H-yy)
   path.close();pdf.drawPath(path,fill=1,stroke=1)
 for j in ids:
  a,b=loc(*R[j]['centre']);text(a,b+3,j-i,8.8,navy,True,'center')
head(1,'EARLY ISSUE','June–August 2027','Pakistan  /  Four provinces and twenty sub-regions  /  December guidance')
rect(L,121,B,121,navy,11)
text(L+15,146,'MONSOON OUTLOOK     /     EARLY SIGNAL',9.5,'#AEE7D5',True)
text(L+15,175,'Baarish ka sab se mazboot signal August mein hai',19,white,True,maxw=B-30)
para(L+15,198,'Chaaron provinces mein teen mahino ki kul baarish Above normal ki taraf hai. June mein Sindh aur Punjab mein kami ka ishara hai. July se geela rujhan barhta hai. September ke liye usable data abhi nahi mila.',B-30,11.4,15,'#ECF6F8',limit=235)
title(275,'Provincial forecast')
def summary(i):return [R[i]['province']]+[q[i]['call'].split()[0]for q in Q]+['Above',pct(O[i]),sig(delta(O[i]))]
table(290,['Province','June','July','August','Jun–Aug','Weight','Signal mm'],[114,60,60,62,76,72,79],[summary(i) for i in range(0,24,6)],28)
para(L,449,'Weight teen categories mein se Above ka model score hai. Signal NOAA model ke apne mamool se farq hai. Isay ground rainfall ka total ya verified accuracy samajhna durust nahi.',B,10.5,14,muted,limit=482)
title(503,'Sindh mein farq kahan hai?')
para(L,525,'June mein Lower Sindh ka muqabla qareeb hai. Above 35.0% aur Near 34.6% hai. Baqi chaar hisson mein Below normal aagay hai. August mein Lower Sindh ki anomaly +60.5 mm tak jati hai. Teen mahine mila kar Lower Sindh mein +77.9 mm aur Upper Sindh mein +47.0 mm ka ishara milta hai.',B,11.3,15,limit=575)
box(595,'Is lead ka chhay saal ka record','December se aglay June–August ka total predict karne par GPCC ke muqablay mein 12/24 provincial aur 58/120 regional calls sahi rahin. Itni door ki prediction badal sakti hai. 90% accuracy hasil nahi hui.',83,tan)
title(712,'Guide')
para(L,734,'Pages 2–5 mein har province ke ilaqe aur local asbaab hain. Page 6 par global factors hain. Page 7 mein monthly aur seasonal verification alag di gayi hai. Regional barsaat ka rujhan kisi ek jagah ki flooding ki peshgoi nahi karta.',B,11,15,limit=785)
pdf.showPage()
intro=[
'Gujarat ka +73.1 mm aur Rajasthan ka +28.9 mm signal Sindh ki taraf nami barhne ke imkaan ko support karta hai. Dono boxes mein June kamzor hai. July aur August poore period ko upar le ja rahe hain.',
'Northern plains mein +35.6 mm aur Rajasthan mein +28.9 mm ka signal hai. June ka deficit July aur August ki zyada baarish se poora ho sakta hai. Northeast Punjab mein Above ka weight 50% se kam hai.',
'June mein overall anomaly taqreeban zero hai. July aur August mein northern plains ka geela signal central aur western belt ke haq mein hai. Malakand ka signal Central KPK se chhota hai.',
'Western belt mein +58.7 mm aur Arabian Sea par +112.9 mm ka rain signal hai. Agar nami zameen par aaye to Makran ko zyada faida mil sakta hai. Western plateau par chhota total bhi Above ho sakta hai.']
for i in range(0,24,6):
 name=R[i]['province'];p=O[i];a=models(i);head(i//6+2,'REGIONAL DISCUSSION',name+'  /  Above normal','June–August 2027   ·   Area-average rainfall   ·   Overall Above weight '+pct(p))
 mini(i,40,119,146,115)
 text(113,250,'JUNE   /   ZONE NUMBERS',8,muted,True,'center')
 text(202,131,sig(delta(p))+' mm    /    '+str(sum(v>0 for v in a))+' of 5 model means positive',13.2,sea,True)
 y=para(202,151,intro[i//6],352,10.7,13.7,limit=207)
 para(202,y+6,'Paanch model means ka range '+sig(min(a))+' se '+sig(max(a))+' mm hai. In mein teen model families shamil hain.',352,10.4,13,muted,limit=253)
 rr=[]
 for j in range(i,i+6):
  z=O[j];name2=('Overall '+name if j==i else str(j-i)+'   '+R[j]['name'])
  rr.append([name2]+[q[j]['call'].split()[0]for q in Q]+[pct(z),sig(delta(z)),str(round(float(z['low_mm']),1))+'–'+str(round(float(z['high_mm']),1))])
 table(267,['Area','Jun','Jul','Aug','Above %','Signal mm','Near mm'],[169,49,49,49,60,55,92],rr,23)
 para(L,448,'All six June–August calls are Above normal. The final three columns cover this total. Near mm is the 1981–2010 GPCC middle third. Signal is the model anomaly. Map colours follow the June column.',B,9.5,12,muted,limit=472)
 y=499
 for j in R[i]['children']:
  text(L,y,str(j-i)+'    '+R[j]['name'],11.3,sea,True)
  y=para(L,y+15,story[j],B,10.25,12.6,limit=785)+14
 assert y<=813,(name,y)
 if i in (0,12,18):
  caution={0:'Lower Sindh in June · Above 35.0% and Near 34.6%. The local anomaly is −1.3 mm. Baseline odds tip this close call.',12:'Overall KPK in June · Above 35.1% and Near 34.8%. A shift of less than one point can change the category.',18:'Overall Balochistan in June · Above 37.5% and Near 34.7%. The local anomaly is −1.5 mm. The corridor favours Above.'}[i]
  if y<774:para(L,779,caution,B,9,11,brown,limit=794)
 pdf.showPage()
head(6,'FACTORS','Samandar se ilaqe tak','Global signals, regional mechanisms and what still needs confirmation')
title(132,'December model se kya maloom hua?')
z=F['fc']
rr=[['Pacific · Niño 3.4',*[f"{v['s']['Nino']:+.2f}"for v in z.values()]],['Indian Ocean · west minus east',*[f"{v['s']['WIO']-v['s']['EIO']:+.2f}"for v in z.values()]],['Arabian Sea',*[f"{v['s']['Arabian']:+.2f}"for v in z.values()]],['Bay of Bengal',*[f"{v['s']['Bay']:+.2f}"for v in z.values()]]]
table(147,['Surface temperature proxy','June °C','July °C','August °C'],[229,98,98,98],rr,24)
para(L,289,'Pacific ka positive signal August tak kamzor hota hai. Indian Ocean ka farq June se August tak simt badalta hai. Yeh surface temperature ke model estimates hain. In se La Niña ya positive IOD confirm nahi hotay.',B,11,14,limit=332)
items=[
 ('Arabian Sea aur Bay of Bengal','Dono samandaron ki satah par garmi ka signal hai. Nami ko andar lane ke liye Somali jet, Mascarene High aur trade winds ka rukh dekhein. Offshore trough ya MTC sahil par convergence barha sakta hai.'),
 ('Spring heating aur heat low','March–May ki forecast air anomaly chaaron provinces mein +1.2 se +1.4 °C ke qareeb hai. Heat low ki asal taqat ke liye surface pressure, Eurasia aur Himalaya ki baraf aur zameen ki garmi dobara dekhni hogi.'),
 ('Tibetan High, jets aur WD','200 hPa height anomaly maghribi box mein +51.9 m aur mashriqi box mein +49.0 m hai. High ki jagah, easterly aur westerly jets ki speed ya western disturbance ka waqt in do numbers se tay nahi hota.'),
 ('ITCZ, trough aur Bay ke lows','Low pressure, depression ya UAC Gujarat aur Rajasthan tak aaye to Sindh ki taraf nami barh sakti hai. Trough north mein rahe to Punjab aur KPK ka hissa barh sakta hai. Onset aur withdrawal ko daily winds se check karein.'),
 ('ENSO, PDO aur MJO','October 2026 ka Niño 3.4 anomaly +2.72 °C tha. Us month ka PDO aur DMI snapshot mein nahi mila. 30 November ko MJO phase 2 aur amplitude 1.29 thi. Isay summer ki phase assume nahi kiya gaya.')]
y=356
for label,body in items:
 text(L,y,label,11.8,sea,True)
 y=para(L,y+16,body,B,10.6,13.1,limit=712)+15
box(715,'Grand Weather Alliance · May 2024','Chapters 2, 4 aur 6 se factors aur regional discussion ka andaaz liya. Yeh TMD ki apni 2027 calculation hai. Experts ki 2024 predictions ko aagay nahi dohraya. App mein har score ki tafseel maujood hai.',72)
pdf.showPage()
head(7,'VERIFICATION','Kya regional forecast behtar hui?','Historical replay  /  2021–2026  /  Exact category hits')
title(131,'Monthly model groups · previous calendar month')
rr=[]
for p in ['Sindh','Punjab','KPK','Balochistan','All']:
 rr.append([p]+[metric('multi',a,p,k)for a in ['province','zone']for k in ['GPCC','CHIRPS','GPCP']])
table(147,['Area','P · GPCC','P · CHIRPS','P · GPCP','R · GPCC','R · CHIRPS','R · GPCP'],[95,71,72,70,71,74,70],rr,23)
para(L,305,'P = whole province. R = five sub-regions per province. Har month aur area ek case hai. GPCC rain gauges ka gridded estimate hai. CHIRPS aur GPCP satellite aur gauges ko milate hain. GPCP ka grid bohat bara hai.',B,10.5,13.5,muted,limit=349)
box(360,'Wohi 96 cases · GPCC','Pehle ki probabilities ko province mein average karne se 44/96 calls sahi theen. Regional model ka score 51/96 raha. Har baar Above kehne se 55/96 milte. In chhay seasons mein behtari ka pakka saboot nahi mila.',74,tan)
title(463,'Issue aur target ko alag rakh kar test')
rr=[[label]+[metric(mode,'province'),metric(mode,'zone'),metric(mode,'zone',ref='CHIRPS'),metric(mode,'zone',ref='GPCP')] for mode,label in [('multi','Monthly · model groups'),('roll','Monthly · NMME'),('may','May to Jun–Sep total'),('dec','Dec to Jun–Aug total'),('early','Dec to each of Jun, Jul, Aug')]]
table(478,['Forecast','P · GPCC','R · GPCC','R · CHIRPS','R · GPCP'],[181,85,85,87,85],rr,22)
para(L,631,'2025–26 mein monthly groups 20/32 provinces aur 81/160 sub-regions par sahi rahe. December outlook ko is monthly result se judge nahi karna chahiye. Ilaqon ke scores related hain. Tested seasons pehle dekhay ja chukay thay.',B,10.8,14,limit=680)
title(702,'Data and method')
para(L,722,'TMD 2.9.2 · NOAA CPC NMME public issue grids, DWD GPCC Monthly v2025, UCSB CHIRPS v3, NOAA PSL GPCP and climate indices, BoM RMM. District boundaries adapted from WFP CO Pakistan via HDX, CC BY 3.0 IGO. Forecasts use three fitted categories and 1981–2010 area cutoffs. Weights stop at 2024 or the preceding season, whichever comes first. The project archive includes the source links, input records, formulas and case tables.',B,9.65,12.5,muted,limit=790)
pdf.showPage();pdf.save()
