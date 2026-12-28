"""Exercise unmodified packaged assets on a virtual TMD origin, using Chromium and no real network."""
from playwright.sync_api import sync_playwright
import json,zipfile,sys,shutil,os
from pathlib import Path
from urllib.parse import urlparse,parse_qs
base=Path(__file__).resolve().parents[1]; shots=Path(os.environ.get('SHOTS','/tmp'))
apk=zipfile.ZipFile(base/'TMD-2.9-Lab.apk')
raw=Path(sys.argv[1]) if len(sys.argv)>1 else None
ver=Path(sys.argv[2]) if len(sys.argv)>2 else None
sites=json.loads(apk.read('assets/sites.json'))
for f in (base/'app/assets').iterdir():assert apk.read('assets/'+f.name)==f.read_bytes()
def handler(route):
    u=urlparse(route.request.url);path=u.path[1:];q=parse_qs(u.query)
    if u.hostname!='tmd.invalid':return route.abort()
    if path.startswith('net/'):
        if raw and path=='net/ersst' and q['year']==['2025']:
            return route.fulfill(body=(raw/'2025.asc').read_bytes(),content_type='text/plain')
        if raw and path=='net/nmme' and q['issue']==['202505'] and q['variable']==['prate']:
            return route.fulfill(body=(raw/(q['model'][0]+'.prate.202505.ENSMEAN.anom.nc')).read_bytes(),content_type='application/octet-stream')
        if ver and path=='net/archive':
            v=next(s for s in sites if float(q['latitude'][0])==s['lat'])
            a=json.loads((ver/f"era2025-{v['site']}.json").read_text());a['daily']={k:b[:30] for k,b in a['daily'].items()}
            return route.fulfill(json=a)
        return route.fulfill(status=503,body='offline')
    if 'assets/'+path not in apk.namelist():return route.fulfill(status=404)
    t={'js':'application/javascript','css':'text/css','html':'text/html','json':'application/json'}[path.split('.')[-1]]
    route.fulfill(body=apk.read('assets/'+path),content_type=t+';charset=utf-8')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':393,'height':840},timezone_id='Asia/Karachi')
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.stack))
    page.route('**/*',handler)
    page.add_init_script("Date.now = ()=> Date.parse('2025-05-19T05:00:00Z')")
    page.set_default_timeout(10000)
    def until(code):
        for i in range(100):
            if page.evaluate(code):return
            page.wait_for_timeout(100)
        raise AssertionError(code)
    try:
        page.goto('https://tmd.invalid/index.html')
        page.click('button[data-tab=seasons]')
        page.wait_for_selector('#sPoint');until("!document.querySelector('#sStatus').textContent.includes('Refreshing')")
        if raw:
            until("document.querySelector('#seasons').textContent.includes('CFSv2 · coastal waters')")
            state=page.evaluate('async()=>await Lab.history()')
            assert state[0]['version']=='2.9' and all(len(r['prob29'])==3 for r in state[0]['rows'])
            assert len(state)==1 and len(state[0]['rows'])==18 and state[0]['target']=='2025-06'
            assert len(page.evaluate('async()=>Lab.csv((await Lab.history())[0])'))<12000
            page.evaluate('''async()=>{const row=(await Lab.history())[0]; row.rows[1].mm27=-100; await Lab.store(row)}''')
            assert page.evaluate('async()=>await Lab.history()')==state
            print('PASS archived network replay, three-way 18-point write, CSV and duplicate-run protection')
        page.click('[data-s=review]')
        page.wait_for_selector('.labmeter')
        assert '74 / 144' in page.inner_text('#seasons') and '76 / 144' in page.inner_text('#seasons') and '69 / 144' in page.inner_text('#seasons')
        for width in [320,360,393,760]:
            page.set_viewport_size(dict(width=width,height=850));page.wait_for_timeout(80)
            assert page.evaluate('document.body.scrollWidth<=innerWidth'),width
            page.screenshot(path=shots/f'app{width}.png')
        page.set_viewport_size(dict(width=393,height=850))
        page.select_option('#sPoint','6')
        until("document.querySelector('#seasons').textContent.includes('Lahore · monthly results')")
        page.wait_for_timeout(300)
        page.click('.heroS details:nth-of-type(1) summary')
        assert 'Punjab' in page.inner_text('.heroS')
        page.locator('#seasons article').nth(1).locator('details summary').first.click()
        assert 'CHIRPS v3' in page.locator('#seasons article').nth(1).inner_text()
        page.locator('.heroS details:nth-of-type(2) summary').click()
        assert 'Punjab by month' in page.inner_text('.heroS') and 'August' in page.inner_text('.heroS')
        print('PASS three-model replay, 320/360/393/760 px, location and detail controls')
        for mode in [1,2,0]:page.click(f'[data-mode="{mode}"]')
        for k in range(8):page.click(f'[data-panes="{k}"]')
        page.click('[data-s=review]');page.wait_for_selector('.labmeter')
        if raw and ver:
            page.evaluate("Date.now=()=>Date.parse('2025-07-12T00:00:00Z')")
            page.click('[data-panes="6"]');page.click('button[data-s=verifyLab]')
            until("document.querySelector('#labStatus').textContent.includes('18 of 18 verified')")
            latest=page.evaluate("async()=>await Lab.history()")
            obs=json.loads((base/'research/observations.json').read_text())
            for a,before in zip(latest[0]['rows'],state[0]['rows']):
                assert a['actual']==next(v['actual'] for v in obs if v['site']==a['site'] and v['target']=='2025-06')
                assert dict(a,actual=None)==before
            print('PASS retrospective verification of 18 saved triples under simulated dates. Original forecast fields preserved.')
        assert not errors,errors
        print('PASS all eight Seasonal pages and all three modes. No uncaught JS errors.')
    except Exception:
        print('ERR',errors,page.locator('body').inner_text()[:650]);raise
    finally:b.close()
