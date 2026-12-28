"""Use the two signed APKs in one Chromium origin. This is a WebView storage simulation only."""
from pathlib import Path
import sys,zipfile,os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
old,new=[zipfile.ZipFile(n) for n in sys.argv[1:]]
apk=old
def serve(route):
 k=urlparse(route.request.url).path[1:]
 if '/' in k or 'assets/'+k not in apk.namelist():return route.fulfill(status=503,body='offline')
 return route.fulfill(body=apk.read('assets/'+k),content_type={'js':'application/javascript','css':'text/css','html':'text/html','json':'application/json','svg':'image/svg+xml'}.get(k.rsplit('.',1)[-1],'text/plain'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':393,'height':810},is_mobile=True,has_touch=True)
 p.set_default_timeout(60000);errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)));p.route('**/*',serve)
 p.add_init_script("""window.Device={page(){return ''},theme(){},status(){return 0},select(){},snapshot(){},copySeason(){},exportSeason(){}};
 window.Date=class extends Date{static now(){return Date.parse(window.mockTime||'2026-12-25T13:00:00Z')}};""")
 p.goto('https://tmd.invalid/index.html');p.click('[data-tab=seasons]')
 p.wait_for_selector('#seasons .heroS')
 p.wait_for_function("()=>document.querySelector('#seasons').innerText.includes('Climate inputs through')")
 a=p.evaluate("""async () => await SeasonData.list({site:0})""")
 print('Original records',[(x.get('version'),x.get('stamp'))for x in a]);assert len(a)==1 and a[0]['version']=='2.7'
 p.evaluate("""()=>localStorage.setItem('qa-persistence','same-origin')""")
 p.add_init_script("window.mockTime='2026-12-26T13:00:00Z'")
 p.add_init_script("window.opened=0;document.addEventListener('DOMContentLoaded',()=>{window.Device.regional=()=>window.opened++})")
 apk=new;p.reload();p.click('[data-tab=seasons]')
 p.wait_for_selector('#seasons .rg-hero')
 assert p.evaluate('window.opened')==0
 p.click('#rgLocal > summary')
 p.wait_for_selector('#seasons .heroS')
 p.wait_for_function("()=>document.querySelector('#seasons').innerText.includes('Climate inputs through')")
 c=p.evaluate("""async () => await SeasonData.list({site:0})""")
 print('After upgrade',[(x.get('version'),x.get('stamp'))for x in c]);assert a[0] in c and len(c) in (1,2) and all(t['version']=='2.7' for t in c)
 assert p.evaluate("localStorage.getItem('qa-persistence')")=='same-origin'
 assert p.locator('#regionalYear').count()==0
 assert p.evaluate('window.opened')==0
 assert not errors,errors
 print('PASS signed 2.7 to signed 2.9.6 same-origin storage simulation. An existing 12-month IndexedDB run survived byte-for-byte as JSON and local storage survived. Chromium simulation only.')
 b.close()
