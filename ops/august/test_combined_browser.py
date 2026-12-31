"""Test integrated Seasonal flow with disposable, clearly simulated May receipts."""
from pathlib import Path
import tempfile, functools, http.server, threading, os, json, copy, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
site=root/'.swd-build/site'
screens=Path(sys.argv[1]).resolve();screens.mkdir(parents=True,exist_ok=True)
read=lambda k:json.loads((site/(k+'.json')).read_text())
seed=read('august-status')
packet=copy.deepcopy(read('frozen')['2026'])
packet['regions']['1']['X'][0][0]+=.02 # deliberately different from known historical replay
may=dict(kind='may',year=2027,method='R5.3',issued='2027-05-01',cutoff='2027-04-30',sha256='b'*64,lastTrainingYear=2026,
 inputs={k:'2027-04-20' for k in ('ocean','rain','land','parent')},packet=packet)
issued=read('issued')['records']
retained=dict(year=2027,mode='EVIDENCE_ONLY',status='WITHHELD',mm=None,A3=None,public=False,
              backup_activated=False,cutoff='2027-04-30T19:00:00+00:00',issue_pk='2027-05-01T00:00:00+05:00',
              recorded='2027-04-30T19:07:00+00:00',reasons=['NO_PRE_CUTOFF_BATCH'],missing=['CFSv2'],
              record_sha256='a'*64,code_sha256='b'*64,input_manifest_sha256='c'*64)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
def check(flag,label):
 assert flag,label
 print('PASS',label,flush=True)
with tempfile.TemporaryDirectory() as t:
 (Path(t)/'SWD').symlink_to(site,target_is_directory=True)
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=t))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 url='http://127.0.0.1:'+str(server.server_port)+'/SWD/'
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-gpu'])
  def page(clock,records=issued,data=seed,width=393,height=835):
   c=b.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,service_workers='block',timezone_id='Asia/Karachi')
   pg=c.new_page();pg.clock.set_fixed_time(clock);pg.set_default_timeout(8000)
   errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
   def route(r):
    n=urlparse(r.request.url)
    if n.netloc!=urlparse(url).netloc:return r.abort()
    if n.path.endswith('/bulletin.json'):return r.fulfill(json={'schema':1,'records':records})
    if n.path.endswith('/august-status.json'):return r.fulfill(json=data)
    return r.continue_()
   c.route('**/*',route)
   pg.add_init_script("localStorage.setItem('tmd.theme',JSON.stringify('light'));")
   pg.goto(url,wait_until='domcontentloaded');pg.locator('[data-tab=seasons]').click();pg.wait_for_selector('.rg-hero')
   return c,pg,errors
  def month(pg,m):
   pg.locator('[data-r=months]').first.click();pg.locator('#sheetbody [data-r="'+str(m)+'"]').click()
  c,pg,e=page('2026-12-31T18:00:00+05:00')
  body=lambda:pg.locator('#seasons').inner_text()
  hero=lambda:pg.locator('.rg-hero').inner_text()
  check('23.1%' in hero() and '192.7 mm' not in body() and 'Above normal' in hero(),'provisional four-month total presented as percentage')
  check('Similar historical years' in body() and '2016' in body() and 'Supporting factors' in body(),'real archived analogue years and supporting signals')
  check(not pg.locator('#swd-august').count(),'no separate experimental card')
  pg.screenshot(path=screens/'SWD-Current-Monsoon.png')
  pg.locator('.rg-assessment').screenshot(path=screens/'SWD-Scientific-Assessment.png')
  check(pg.locator('.rg-outlookline').count()==4,'four monthly rows')
  pg.locator('.rg-versions').click();pg.locator('#sheetbody [data-r=initial]').click()
  check('21.6%' in hero(),'original December archive still independently selectable')
  pg.locator('.rg-versions').click();pg.locator('#sheetbody [data-r=combined]').click()
  check('23.1%' in hero(),'current combined view restored')
  pg.evaluate("window.Device={copySeason(v){window.testCopy=v}}")
  pg.locator('[data-r=copy]').click()
  clip=pg.evaluate('testCopy')
  check('23.1% above normal' in clip and '192.7 mm' not in clip and 'Similar years:' in clip,'copy/export percentage policy')
  month(pg,8)
  check('39.2%' in hero() and '83.6 mm' not in hero() and 'Final' in body(),'old August is provisional before cutoff; not represented as Recovery11')
  check(not e,'no pre-cutoff browser errors');c.close()
  # One second before the exact 1 May PKT cutoff vs at the cutoff.
  c,pg,e=page('2027-04-30T23:59:59+05:00')
  check('Provisional' in body(),'last second before cutoff remains provisional');c.close()
  c,pg,e=page('2027-05-01T00:00:00+05:00')
  check('INCOMPLETE' in body() and 'Missing: June, July, August, September' in body(),'exact PKT cutoff refuses missing final amounts');c.close()
  # Simulated verified May R5.3 packet; no simulated data saved into release.
  s={**seed,'records':[retained]}
  c,pg,e=page('2027-05-01T09:00:00+05:00',issued+[may],s)
  pg.locator('.rg-card').get_by_text('Missing: August.',exact=False).first.wait_for()
  check('INCOMPLETE' in hero() and 'Missing: August' in body(),'three R5.3 values cannot become a complete total')
  pg.screenshot(path=screens/'SWD-Final-Incomplete-Test.png')
  model=pg.evaluate('async p=>{const d=await (await fetch("sindh.json")).json();return SWDIssues.overall({2027:p},2027,d.province,true).values}',packet)
  for m in (6,7,9):
   month(pg,m)
   row=pg.locator('.rg-outlookline[data-r="'+str(m)+'"]')
   expected=pg.evaluate("""async ([m,v])=>{const base=await (await fetch('annual.json')).json();const n=base[0].periods[m];const cls=SWDMonsoonView.classification(v,n.lo,n.hi);return SWDMonsoonView.format({mm:v,target:n.normal,cls}).value}""",[m,model[m-5]])
   check(expected in row.inner_text() and 'R5.3' in body(),'R5.3 preserved in final '+str(m))
  month(pg,8);pg.get_by_text('Verified refusal recorded.',exact=False).first.wait_for()
  check('WITHHELD' in body() and 'No forecast issued' in hero() and 'Extreme alert (A3) and dry outlook are not issued' in body(),'Recovery11 refusal in August main view')
  pg.screenshot(path=screens/'SWD-August-Withheld-Test.png')
  check('mm' not in pg.locator('.rg-total').inner_text(),'no dummy August amount')
  check(not e,'no post-cutoff browser errors')
  c.close()
  for d in ({**seed,'qualified':True},{**seed,'records':[{**retained,'mode':'SIMULATION','mm':88}]}):
   c,pg,e=page('2027-05-02T09:00:00+05:00',issued+[may],d)
   month(pg,8);pg.wait_for_timeout(200)
   check('UNAVAILABLE' in body() and '88.0 mm' not in body(),'reject injected unqualified forecast or simulation')
   c.close()
  b.close()
 server.shutdown()
