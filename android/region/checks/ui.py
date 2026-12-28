"""Exercise the actual APK asset graph with the TMD WebView host interface."""
from pathlib import Path
import os,sys,zipfile,base64
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
with zipfile.ZipFile(sys.argv[1]) as apk,sync_playwright() as driver:
 def serve(route):
    u=urlparse(route.request.url);p='assets/'+u.path[1:]
    if p=='assets/net/nmme' and 'issue=202612' in u.query and os.getenv('GRID'):
        return route.fulfill(body=Path(os.environ['GRID']).read_bytes(),content_type='application/octet-stream')
    if p not in apk.namelist():return route.fulfill(status=503,body='Offline')
    kinds=dict(js='application/javascript',css='text/css',html='text/html',json='application/json',svg='image/svg+xml')
    return route.fulfill(body=apk.read(p),content_type=kinds.get(p.rsplit('.',1)[-1],'text/plain'))
 b=driver.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 for width,height,theme in [(393,830,'light'),(360,720,'dark'),(320,640,'light'),(412,870,'dark'),(680,840,'light')]:
    p=b.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=2 if width==393 else 1)
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda msg:print(msg.text) if msg.type=='error' and not '503' in msg.text else None)
    p.route('**/*',serve)
    p.add_init_script("""localStorage.setItem('tmd.theme',JSON.stringify('"""+theme+"""'));
      window.init='points';window.Device={page(){const s=init;init='';return s},theme(){},status(){return 0},select(){},snapshot(){},
       copySeason(v){window.copied=v},exportSeason(v,pdf,name){window.exported={v,pdf,name}},regional(){throw Error('Unwanted navigation')}};
    """)
    def capture(n):p.screenshot(path=out/(str(width)+'-'+n+'.png'))
    def click(v):p.locator(v if v.startswith(('#','[','.'))else '[data-r="'+v+'"]').first.click()
    def body():return p.locator('#seasons').inner_text()
    def fit():
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,'overflow')
        assert p.locator('#choose span').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(width,'truncated region',p.locator('#choose').inner_text())
        assert 'EXPERIMENTAL' not in body().upper() and 'Shadi Palli' not in body()
        assert not errors,errors
    p.goto('https://tmd.invalid/index.html')
    p.wait_for_selector('.rg-hero')
    capture('outlook')
    assert 'Southeastern Sindh' in p.locator('#choose').inner_text()
    assert '293.6' in body() and '2027' in body()
    fit()
    if os.getenv('SNAP'):p.close();continue
    click('#choose');capture('regions');click('area25');assert '243.3' in body();fit()
    click('#choose');click('area24');assert '198.9' in body()
    click('year');click('2026');fit();capture('review')
    click('src');click('#sheetbody [data-r="src-chirps"]');assert 'CHIRPS' in body()
    click('basis');click('common');assert 'Shared forecast' in body()
    click('7');assert 'July' in body();fit()
    click('15');click('current');click('seasons');click('#sheetbody [data-r="13"]');assert 'Winter' in body()
    click('months');click('#sheetbody [data-r="12"]');assert 'December' in body()
    click('#choose');click('prov6');click('area9');fit()
    click('#choose');click('prov12');click('area12');fit()
    click('#choose');click('prov18');click('area23');fit()
    click('#choose');click('prov0');click('area1');click('[data-tab="now"]')
    assert 'Shadi Palli' in p.locator('#choose').inner_text()
    click('[data-tab="seasons"]');p.wait_for_selector('.rg-hero');fit()
    if width==393:
        click('copy');assert 'Southeastern Sindh' in p.evaluate('copied') and '293.6' in p.evaluate('copied')
        click('pdf');assert p.evaluate('exported.pdf && exported.name==="2027-06"')
        (out/'export.png').write_bytes(base64.b64decode(p.evaluate('exported.v')))
        click('png');assert p.evaluate('!exported.pdf')
        click('#rgSkill > summary');p.wait_for_selector('.rg-skill')
        for pct in ('96.67%','91.11%','92.22%','86.67%','83.78%','52.84%'):assert pct in body()
        click('#rgLocal > summary');p.wait_for_selector('#rgLocal .heroS')
        assert '30 days' in body()
        click('[data-tab="more"]');click('[data-tab="seasons"]');p.wait_for_selector('.rg-hero')
        click('#refresh')
        if os.getenv('GRID'):
            click('#sheetbody [data-r="1"]');p.wait_for_selector('[data-r="original"]');assert '2026 update' in body()
            click('original');assert 'Dec 2026 outlook' in body()
        else:p.locator('#close').click()
        for m in range(1,13):
            click('months');click('#sheetbody [data-r="'+str(m)+'"]');fit()
        click('0');fit();click('png')
        (out/'year.png').write_bytes(base64.b64decode(p.evaluate('exported.v')))
        click('year');click('2022');click('#choose');click('area2')
        click('src');click('#sheetbody [data-r="src-climat41749"]')
        click('9');fit();capture('gauge')
        assert p.locator('.rg-stats b').all_inner_texts()==['—','—']
        click('15');assert p.locator('.rg-stats b').all_inner_texts()==['—','—']
        click('current');click('#choose');click('area1');click('year');click('2022');fit()
        assert 'ERA5' in p.locator('.rg-controls').inner_text()
        click('current');click('#choose');click('area2')
        click('[data-tab="now"]');click('[data-tab="seasons"]')
        assert p.locator('#choose span').inner_text()=='Eastern Sindh'
        assert p.evaluate('JSON.parse(localStorage.getItem("tmd.place")).name')=='Shadi Palli'
        p.reload();p.wait_for_selector('.rg-hero');assert p.locator('#choose span').inner_text()=='Eastern Sindh'
    assert not errors,errors
    print('PASS',width,height,theme,'same Seasonal route, selector, annual calendar, historical sources, both comparison modes, saved location')
    p.close()
 b.close()
