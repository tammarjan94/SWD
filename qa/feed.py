"""Simulated clock and synthetic releases. Only in-memory data is served to the browser."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
root=Path(__file__).resolve().parents[1]
a=root/'web/public'
read=lambda name:json.loads((a/(name+'.json')).read_text())
jan=read('issued')['records'][0]
apr=dict(kind='april',year=2027,issued='2027-04-01',cycle='202703',cutoff='2027-03-08',sha256='a'*64,fields={str(i):jan['values']for i in (6,7,8,9)})
may=dict(kind='may',year=2027,method='R5.3',issued='2027-05-01',cutoff='2027-04-30',sha256='b'*64,lastTrainingYear=2026,
 inputs={k:'2027-04-20' for k in ('ocean','rain','land','parent')},packet=read('frozen')['2026'])
packet=[apr,may]
def respond(route):
 u=urlparse(route.request.url);n=u.path[1:]
 if u.hostname!='test.invalid' or n.startswith('net/'):return route.fulfill(status=503,body='Offline')
 if not n:return route.fulfill(path=root/'web/shell.html',content_type='text/html')
 if n=='bulletin.json':
  if packet is None:return route.fulfill(status=503,body='Offline')
  return route.fulfill(json={'schema':1,'records':packet})
 return route.fulfill(path=a/n)
with sync_playwright() as d:
 browser=d.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-gpu'])
 p=browser.new_page(service_workers='block');p.set_default_timeout(6000);errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('**/*',respond)
 p.add_init_script("Date.now=()=>Date.parse('2027-05-01T09:00:00+05:00')")
 def load():
  with p.expect_response('**/bulletin.json')as response:p.goto('https://test.invalid/#seasons') if p.url=='about:blank' else p.reload()
  p.wait_for_selector('.rg-hero');p.wait_for_timeout(400)
 def body():return p.locator('#seasons').inner_text()
 def click(q):p.locator(q).first.click()
 def has(t):assert t in body(),(t,body()[:800],errors)
 load()
 has('Combined monsoon final');has('INCOMPLETE');has('Final issue unavailable')
 assert 'Final Monsoon Forecast' not in body()
 # Deliberate new fixture, distinct from the replay. No such issue goes in the production feed.
 may['packet']['regions']['1']['X'][0][0]+=.02
 load();has('Combined monsoon final');has('INCOMPLETE');has('Missing: August')
 click('.rg-versions');click('#sheetbody [data-r=row0]');has('Final Monsoon Forecast');click('.rg-versions');click('#sheetbody [data-r=initial]');has('21.6%')
 packet=None;load();has('Combined monsoon final');has('INCOMPLETE');has('Missing: August');has('Update feed unavailable')
 click('#choose');click('[data-r=area26]');has('Revised Monsoon Outlook');has('No sample')
 assert 'Final Monsoon Forecast' not in body()
 assert p.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('tmd.swdIssue.')).length")==2
 assert not errors,errors
 print('PASS Shared feed browser simulation. Reused historical inputs blocked. Incomplete final refuses false total. Dated initial restored. Saved May survives offline. Central segregated.')
 p.unroute_all(behavior='wait');p.close()
 browser.close()
