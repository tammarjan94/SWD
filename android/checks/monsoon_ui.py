"""Playwright integration tests from APK assets, with recorded 2026 feeds and a controlled device clock."""
import pathlib,os,zipfile,sys,json
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
zipf=zipfile.ZipFile(sys.argv[1]) if len(sys.argv)>1 else None
def asset(k):return zipf.read('assets/'+k) if zipf else (root/'app/assets'/k).read_bytes()
def serve(rt):
 u=urlparse(rt.request.url);k=u.path[1:]
 if k=='net/ersst':
  assert u.query=='year=2026';events.append('sea')
  if mode=='both':return rt.fulfill(body=(pathlib.Path(os.environ['SST'])/'2026.asc').read_bytes(),content_type='text/plain')
 if k=='net/nmme' and 'NMME' in u.query and mode=='both':
  events.append('grid');assert '202607' in u.query
  return rt.fulfill(body=(pathlib.Path(os.environ['SST'])/'NMME.prate.202607.ENSMEAN.anom.nc').read_bytes(),content_type='application/octet-stream')
 if '/' in k or not (root/'app/assets'/k).is_file():return rt.fulfill(status=503,body='offline')
 return rt.fulfill(body=asset(k),content_type={'js':'application/javascript','css':'text/css','html':'text/html','json':'application/json','svg':'image/svg+xml'}.get(k.rsplit('.',1)[-1],'text/plain'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 for mode in ['both','offline']:
  p=b.new_page(viewport={'width':360,'height':795},is_mobile=True,has_touch=True)
  p.set_default_timeout(9000)
  events=[];errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('**/*',serve)
  p.add_init_script("""window.Device={page(){return ''},theme(){},status(){return 0},select(){},snapshot(){},copySeason(){},exportSeason(){}};
  window.Date=class extends Date{static now(){return Date.parse('2026-07-14T13:00:00Z')}};""")
  p.goto('https://tmd.invalid/index.html')
  p.click('[data-tab=seasons]');p.click('#rgLocal > summary')
  p.wait_for_selector('#seasons .heroS')
  p.wait_for_function("()=>document.querySelector('#seasons').innerText.includes('Climate inputs through')")
  text=p.inner_text('#seasons')
  assert 'August 2026' in text and 'Above normal · final' in text and 'sea' in events,text[:1300]
  if mode=='both':
   assert 'grid' in events and 'ERSST v5' in text and 'NMME · Bay of Bengal' in text,text[-1650:]
   obj=p.evaluate('''async()=> (await SeasonData.list({site:0})).at(-1)''')
   assert obj['version']=='2.7' and obj['items'][1]['inputs']['sea'] and obj['items'][1]['inputs']['areas']
   assert all(v['inputs']==None for v in obj['items']if v['lead']!=1)
   # Local test fixtures only. Two versions for a future month must produce one score.
   p.evaluate('''async()=>{const site='0';const rows=[1,2].map(i=>({site,id:'mock'+i,day:'2025-07-14',stamp:i,version:'2.7',drivers:{},items:[{lead:1,date:'2025-08',forecasts:{},prob:i===1?[0,0,1]:[1,0,0],cuts:[40,80],actual:[98,25]}]}));await SeasonData.save(rows)}''')
   p.reload();p.click('[data-tab=seasons]');p.click('#rgLocal > summary');p.wait_for_selector('#seasons .heroS')
   p.wait_for_function("()=>document.querySelector('#seasons').innerText.includes('Climate inputs through')")
   p.locator('[data-panes="6"]').first.click()
   assert '1 of 1 · 100%' in p.inner_text('#seasons')
  else:assert 'Monthly ERSST unavailable' in text and 'No basin correction' in text
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
  assert not errors,errors
  print('PASS',mode,'seasonal integration',events,flush=True);p.close()
 b.close()
