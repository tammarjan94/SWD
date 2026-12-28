"""A real browser checks the local Pages artifact, external forecast transport and offline shell."""
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

base=os.environ['BASE_URL']
with sync_playwright() as driver:
    browser=driver.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-gpu'])
    ctx=browser.new_context(viewport={'width':393,'height':835},is_mobile=True,has_touch=True)
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(base,wait_until='domcontentloaded')
    page.wait_for_selector('[data-tab=now][aria-current=page]')
    scope=page.evaluate('''async()=> {
      const sw=navigator.serviceWorker;
      async function active(){
        const reg=await sw.ready;
        if(!sw.controller)await new Promise(ok=>sw.addEventListener('controllerchange',ok,{once:true}));
        return reg.scope;
      }
      return Promise.race([active(),new Promise(resolve=>setTimeout(()=>resolve('timeout'),40000))]);
    }''')
    assert scope==base,scope
    assert page.evaluate("""async()=> {
      const r=await fetch('/bulletin.json',{cache:'no-store'});
      const feed=await r.json();
      return r.url===location.origin+'/SWD/bulletin.json'&&feed.records.some(x=>x.cycle==='202612'&&x.values.length===27);
    }""")
    weather=page.evaluate("""async()=> {
      try {
        const r=await fetch('/net/wx?latitude=25.52&longitude=69.23&current=temperature_2m',{signal:AbortSignal.timeout(15000)});
        return r.ok && r.url.startsWith('https://api.open-meteo.com/') && Number.isFinite((await r.json()).current.temperature_2m);
      } catch { return false; }
    }""")
    print('SWD-WEATHER', 'browser received the live forecast' if weather else 'live weather unavailable on this runner')
    if not weather:print('::warning::Live provider was unreachable from the test browser.')
    ctx.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    page.locator('[data-tab=seasons]').click()
    page.wait_for_selector('.rg-hero')
    assert 'Overall Sindh' in page.locator('#seasons').inner_text()
    assert urlparse(page.url).path=='/SWD/'
    assert not errors,errors
    print('SWD-PWA PASS scoped service worker, bulletin, offline restart and Seasonal')
    browser.close()
