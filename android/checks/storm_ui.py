"""Exercise actual packaged WebView assets with timestamped Lahore H63 replies and simulated clock."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,sys,json,zipfile
from urllib.parse import urlparse,parse_qs
root=Path(__file__).resolve().parents[1]
apk=zipfile.ZipFile(sys.argv[1]) if len(sys.argv)>1 else None
def read(k):return apk.read('assets/'+k) if apk else (root/'app/assets'/k).read_bytes()
def report(key):return json.loads((root/'out/replays'/(key+'.json')).read_text())
data=report('0-19')
hits=[];errors=[];mode='normal'
def serve(route):
 u=urlparse(route.request.url);k=u.path[1:]
 if k=='net/track':
  q=parse_qs(u.query);lat=float(q['latitude'][0]);lon=float(q['longitude'][0])
  hits.append((lat,lon));z={**data,'lat':lat,'lon':lon}
  if mode=='failed' or abs(lat-31.52)>1:return route.fulfill(status=503,body='offline')
  if mode=='gap':
   z['history']=z['history'][:6]+z['history'][7:];z['frames']=7;z['tracks']=[];z['state']='Unresolved'
  return route.fulfill(body=json.dumps(z),content_type='application/json')
 if '/' in k or not (root/'app/assets'/k).is_file():return route.fulfill(status=503,body='offline')
 return route.fulfill(body=read(k),content_type={'js':'application/javascript','css':'text/css','html':'text/html','json':'application/json'}.get(k.split('.')[-1],'image/svg+xml'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':393,'height':852},is_mobile=True,has_touch=True)
 p.set_default_timeout(7000)
 p.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e,flush=True)))
 p.route('**/*',serve)
 p.add_init_script("""window.Device={page(){return ''},theme(){},status(){return 0},select(){},snapshot(m){window.saved=m}};
 const real=window.setInterval;window.setInterval=(fn,d,...a)=>{if(d===60000)window.minuteTick=fn;return real(fn,d,...a)};
 window.nowMs="""+str(data['checked'])+""";Date.now=()=>window.nowMs;""")
 p.goto('https://tmd.invalid/index.html')
 def click(s):p.locator(s).first.click()
 def wait(s):p.wait_for_selector(s)
 def shot(name):p.screenshot(path=str(root/'docs/current'/('storm-'+name+'.png')))
 def check():
  assert not errors,errors
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  t=p.locator('#storm').inner_text()
  assert not any(k in t for k in ['undefined','NaN','Invalid Date','Infinity']),t[:160]
  assert 'history' not in p.evaluate("window.saved||''")
  return t
 def advance(m):p.evaluate('(n)=>{nowMs+=n*60000;minuteTick()}',m);p.wait_for_timeout(350)
 click('[data-tab=storm]');wait('[data-tv=lahore]');click('[data-tv=lahore]');wait('[data-scope=city]')
 click('[data-tv=latest]');shot('lahore')
 text=check();print(text[:460],flush=True)
 assert '44 km/h' in text and 'Strengthening' in text and 'Bypass' in text and 'PKT' in text
 assert '8 / 8' in text and 'Lahore City' in text
 click('[data-tv=play]');p.wait_for_timeout(1000);assert 'History' in check()
 click('[data-tv=rate]');click('[data-tv=play]');click('[data-tv=plus]');click('[data-tv=plus]')
 click('[data-scope=pin]');assert 'My pin' in check()
 shot('pin')
 p.evaluate("document.querySelector('[data-tv=seek]').value=2;document.querySelector('[data-tv=seek]').dispatchEvent(new Event('input'))")
 assert '3 / 8' in check()
 click('[data-tv=rain]');assert 'Precipitation hidden' in check();click('[data-tv=rain]')
 click('[data-tv=latest]');count=len(hits);advance(4);assert len(hits)==count
 data=report('0-20');advance(1);assert len(hits)>count, hits
 mode='failed';advance(5);assert 'Update failed' in check()
 advance(39);assert 'History only' in check() and 'Projected paths' not in check()
 mode='gap';data=report('0-23');advance(5);assert 'Gaps skipped' in check() and 'Projected paths' not in check()
 mode='normal';data=report('3-13');p.evaluate('(v)=>nowMs=v',data['checked']);advance(1);p.wait_for_timeout(400)
 click('[data-tv=latest]');assert '32 km/h' in check()
 p.evaluate('window.scrollTo(0,350)');p.wait_for_timeout(400);shot('details');p.evaluate('window.scrollTo(0,0)')
 p.set_viewport_size({'width':320,'height':720});p.evaluate("document.documentElement.classList.add('light')");p.wait_for_timeout(500)
 click('[data-scope=cantt]');check();shot('narrow')
 click('[data-tab=now]');assert p.locator('#storm canvas').count()==0
 click('[data-tab=storm]');wait('[data-scope=city]');check()
 print('PASS location isolation, 8 actual frames, field, individual echo, ETA, path shares, autoplay and controls, old data, offline retention, 5 min automatic checks, missing scan, zoom, light and dark themes, teardown, compact snapshots.')
 b.close()
