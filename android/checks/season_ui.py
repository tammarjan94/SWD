"""Local Chromium/UI tests, with Android bridge stub and archived ECMWF response."""
import os
from playwright.sync_api import sync_playwright
import sys,base64,pathlib,json,zipfile
from urllib.parse import urlparse
root=pathlib.Path(__file__).resolve().parents[1]
asset=root/'app/assets'
apk=zipfile.ZipFile(sys.argv[1]) if len(sys.argv)>1 else None
def serve(route):
 u=urlparse(route.request.url);k=u.path[1:]
 if k=='net/season':return route.fulfill(body=(root/'checks/data/seas.json').read_bytes(),content_type='application/json')
 if '/' in k or not (asset/k).is_file():return route.fulfill(status=503,body='offline')
 return route.fulfill(body=apk.read('assets/'+k) if apk else (asset/k).read_bytes(),content_type={'js':'application/javascript','css':'text/css','html':'text/html','json':'application/json'}[k.split('.')[-1]])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':393,'height':851},is_mobile=True,has_touch=True)
 p.set_default_timeout(60000)
 errors=[]
 p.on('pageerror',lambda e:(errors.append(str(e)),print('Error',str(e),flush=True)))
 p.route('**/*',serve)
 p.add_init_script("""window.Device={page(){return ''},theme(){},status(){return 0},select(){},snapshot(){},copySeason(s){window.copy=s},exportSeason(s,p,n){window.file=[s,p,n]}};
 window.Date=class extends Date{static now(){return Date.parse('2026-12-25T13:00:00Z')}};""")
 p.goto('https://tmd.invalid/index.html')
 def click(x):p.locator(x).first.click()
 def tab(i):click('[data-panes="'+str(i)+'"]')
 def shot(n):p.screenshot(path='/tmp/'+n+'.png')
 def check():
  assert p.evaluate('document.body.scrollWidth<=innerWidth'),p.evaluate('document.body.scrollWidth')
  t=p.locator('#seasons').inner_text()
  assert not any(x in t for x in ['NaN','undefined','Invalid Date','Infinity']),(t[:220])
 click('[data-tab=seasons]');click('#rgLocal > summary')
 p.wait_for_selector('#seasons .heroS')
 p.wait_for_timeout(550)
 print(p.locator('#seasons').inner_text()[:650])
 assert 'Rainfall evidence' in p.inner_text('#seasons')
 shot('dash')
 click('.months [data-months="7"]')
 assert 'July 2027' in p.inner_text('#seasons')
 shot('july')
 tab(6)
 p.select_option('#sInspect','Monsoon')
 t=p.inner_text('#seasons')
 assert '2.6 accuracy' in t and '2.7 accuracy' in t and 'Month by month' in t
 assert 'One month ahead' in t and '44.8%' in t and 'Monsoon casebook' in t and '41.7%' in t
 p.select_option('#sReviewFilter','miss')
 check()
 p.select_option('#sReviewFilter','all')
 p.locator("details summary").filter(has_text="Jun 2021").first.click()
 assert "CHIRPS v3" in p.inner_text('#seasons')
 p.select_option('#sInspect','lead1/Monsoon')
 assert '129 correct' in p.inner_text('#seasons')
 print("Lead-one review, casebook, satellite data and filters passed.")
 shot('results')
 tab(0)
 for n in range(12):
  click('.months [data-months="'+str(n)+'"]');check()
 click('.months [data-months="1"]')
 click('[data-s=copy]');assert 'TMD' in p.evaluate('window.copy')
 for k in ['png','pdf']:
  p.evaluate('window.file=null');click('[data-s='+k+']')
  p.wait_for_function('window.file!==null')
  raw,pdf,dt=p.evaluate('window.file')
  assert pdf==(k=='pdf') and dt=='2027-01'
  pathlib.Path('/tmp/export.png').write_bytes(base64.b64decode(raw))
 for w in [320,393,670]:
  p.set_viewport_size({'width':w,'height':840})
  for i in range(8):
   tab(i);check()
   if w==393:shot('tab'+str(i))
   if i==1 and w==393:
    for k in p.locator('#sChart option').evaluate_all('a=>a.map(x=>x.value)'):
     p.select_option('#sChart',k);check()
    print('Chart selector checked',flush=True)
   if i==3:
    for k in ['wd','low','wet','p','t','floodrain','sst']:
     p.select_option('#sLayer',k);check()
    p.select_option('#sLayer','p')
   if i==7:
    p.fill('#sAsk','Which years are similar?');click('[data-s=ask]');assert 'matches' in p.inner_text('#sAnswer')
  click('[data-mode="1"]');check()
  for i in range(8):tab(i);check()
  click('[data-mode="2"]');check()
  assert 'Next 30 days' in p.inner_text('#seasons')
  click('[data-mode="0"]');check()
 print('PASS month, season, week, chart, report, views, widths, local Q&A')
 if not p.locator('#sSource').evaluate('e=>e.open'):click('#sSource > summary')
 for option in p.locator('#sPoint option').evaluate_all('a=>a.map(x=>x.value)'):
  p.select_option('#sPoint',option);check()
 tab(3);click('g[data-site="0"] circle:last-child');assert p.input_value('#sPoint')=='0'
 click('[data-tab=more]');click('[data-theme=light]');click('[data-tab=seasons]');click('#rgLocal > summary');p.wait_for_selector('#sPoint',state='attached');shot('light')
 p.evaluate("""localStorage.setItem('tmd.place',JSON.stringify({lat:51.5,lon:-.1,name:'London',tz:'Europe/London'}))""")
 p.reload();click('[data-tab=seasons]');click('#rgLocal > summary');p.wait_for_selector('#sPoint',state='attached')
 for i in range(8):tab(i);check()
 assert not errors,errors
 print('PASS point selection, light theme, world reference, no JS failures')
 b.close()
