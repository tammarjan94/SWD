"""Check the mobile release offline with the same message protocol as the Android host."""
import json, os, zipfile, base64, hashlib
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

site=Path('.swd-build/site')
manifest=json.loads((site/'swd-android.json').read_text())
zip_path=site/('swd-'+manifest['sha256']+'.zip')
assert hashlib.sha256(zip_path.read_bytes()).hexdigest()==manifest['sha256']
origin='https://tammarjan94.github.io'
base=origin+'/SWD/'
kinds=dict(js='application/javascript',css='text/css',html='text/html',json='application/json',svg='image/svg+xml',png='image/png')
def serve(route):
    url=urlparse(route.request.url)
    if not route.request.url.startswith(base):
        return route.abort()
    name=url.path[len('/SWD/'):] or 'index.html'
    if name not in bundle.namelist():
        return route.abort()
    return route.fulfill(body=bundle.read(name),content_type=kinds.get(name.rsplit('.',1)[-1],'text/plain'))

with zipfile.ZipFile(zip_path) as bundle, sync_playwright() as driver:
    b=driver.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-gpu'])
    for width,height,theme in [(360,740,'light'), (412,875,'dark')]:
        page=b.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,service_workers='block',color_scheme=theme)
        page.clock.set_fixed_time('2026-12-29T07:00:00+05:00')
        page.set_default_timeout(8500)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script("localStorage.setItem('tmd.theme',JSON.stringify('"+theme+"'));")
        page.route('**/*',serve)
        page.goto(base,wait_until='domcontentloaded')
        page.wait_for_selector('[data-tab=now][aria-current=page]')
        assert page.evaluate("Boolean(window.SWDPhone&&window.Device&&document.querySelector('nav [aria-current=page]'))")
        page.evaluate("""()=>{
            const channel=new MessageChannel();
            window.testPort=channel.port1;window.sent=[];
            testPort.onmessage=e=>{
                const m=JSON.parse(e.data);
                sent.push(m);
                if(m.type==='ready')testPort.postMessage(JSON.stringify({state:'current'}));
                if(m.type==='check')testPort.postMessage(JSON.stringify({state:'offline',manual:true}));
            };
            window.postMessage('SWD_CHANNEL_1',location.origin,[channel.port2]);
        }""")
        def wait(js,arg=None):
            for attempt in range(85):
                if page.evaluate(js,arg):return
                page.wait_for_timeout(100)
            raise AssertionError((js,errors))
        wait("sent.some(m=>m.type==='ready')")
        page.locator('[data-tab=more]').click()
        page.locator('[data-phone-status]',has_text='Up to date').wait_for()
        assert not page.locator('a[download$=".apk"], [data-install-swd]').count()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && SWDPhone.ready()')
        if os.getenv('SNAP_DIR'):
            page.screenshot(path=Path(os.environ['SNAP_DIR'])/f'phone-{width}.png')
        page.locator('[data-phone-update]').click()
        wait("sent.some(m=>m.type==='check')")
        page.locator('[data-phone-status]',has_text='Will retry online').wait_for()
        page.locator('[data-tmd-qr]').click()
        assert not page.evaluate('SWDPhone.ready()')
        page.locator('#close').click()
        wait("SWDPhone.ready()")
        page.locator('[data-tab=seasons]').click()
        page.wait_for_selector('.rg-hero')
        assert 'Overall Sindh' in page.locator('#seasons').inner_text()
        if width==360:
            for ext,prefix in [('png',b'\x89PNG'),('pdf',b'%PDF-')]:
                page.locator('[data-r="'+ext+'"]').first.click()
                wait("ext=>sent.some(m=>m.type==='save'&&m.name.endsWith('.'+ext))",arg=ext)
                content=page.evaluate("ext=>sent.find(m=>m.type==='save'&&m.name.endsWith('.'+ext)).content",ext)
                assert base64.b64decode(content).startswith(prefix)
        # A 3.0.0 host has no WindActivity. Its packaged viewer is available offline.
        page.locator('[data-tab=earth]').click()
        deck=page.locator('#wind-deck')
        deck.locator('#brand').click()
        deck.locator('#query').fill('Karachi')
        deck.locator('button.match').first.click()
        assert 'Karachi' in deck.locator('#cityName').inner_text()
        assert page.evaluate('window.goBack()')
        page.locator('[data-tab=more]').click()
        assert not deck.count()
        # A native host advertises the isolated viewer. Back returns to the same tab.
        page.evaluate('testPort.postMessage(JSON.stringify({wind:true}))')
        wait('SWDPhone.hasWind')
        page.locator('[data-tab=earth]').click()
        wait("sent.some(m=>m.type==='wind')")
        assert page.locator('[data-tab=more][aria-current=page]').count()
        assert not errors,errors
        print('PASS Android web content',width,theme,'offline, update status, dialog guard, Seasonal')
        page.close()
    b.close()
