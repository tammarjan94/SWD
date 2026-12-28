"""Browser entry point, offline by default. Optional real file import with a simulated date."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
raw=Path(sys.argv[1]) if len(sys.argv)>1 else None
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    err=[];requests=[]
    profile=br.new_context(timezone_id='Asia/Karachi',viewport={'width':393,'height':840})
    p=profile.new_page()
    p.on('pageerror',lambda e:err.append(e.stack))
    def route(r):
        requests.append(r.request.url)
        return r.abort()
    p.route('https://**/*',route)
    p.set_default_timeout(7000)
    def until(code):
        for attempt in range(100):
            if p.evaluate(code):return
            p.wait_for_timeout(80)
        raise AssertionError((code,p.locator('#msg').inner_text(),err))
    if raw:p.add_init_script("Date.now=()=>Date.parse('2025-05-19T05:00:00Z')")
    p.goto((base/'TMD-2.9-Seasonal.html').as_uri())
    try:
        p.wait_for_selector('#sPoint')
        until("!document.querySelector('#sStatus').textContent.includes('Refreshing')")
        p.click('[data-s=review]')
        assert '74 / 144' in p.inner_text('#seasons')
        for w in [320,393,760]:
            p.set_viewport_size({'width':w,'height':840})
            assert p.evaluate('document.body.scrollWidth<=innerWidth')
            p.screenshot(path=Path(os.environ.get('SHOTS','/tmp'))/f'portable{w}.png')
        for i in (1,2,0):p.click(f'[data-mode="{i}"]')
        for i in range(8):p.click(f'[data-panes="{i}"]')
        assert not requests and not err, (requests,err)
        print('PASS portable edition, offline by default, all eight pages and three modes, no network requests')
        p.click('#network')
        p.set_input_files('#files',{'name':'fake.nc','mimeType':'application/octet-stream','buffer':b'bad input'})
        until("document.querySelector('#msg').textContent.includes('Import failed')")
        if raw:
            files=[{'name':'ersst.v5.2025.asc','mimeType':'text/plain','buffer':(raw/'2025.asc').read_bytes()}]
            for model in ['NMME','CFSv2']:
                name=model+'.prate.202505.ENSMEAN.anom.nc'
                files.append({'name':name,'mimeType':'application/octet-stream','buffer':(raw/name).read_bytes()})
            p.set_input_files('#files',files)
            until("document.querySelector('#msg').textContent.includes('Validated 3')")
            until("async()=> (await Lab.history()).length===1")
            batch=p.evaluate('async()=>(await Lab.history())[0]')
            assert len(batch['rows'])==18 and batch['version']=='2.9'
            data=json.loads((base/'results/2.9/Forecasts.json').read_text())
            for row in batch['rows']:
                ref=next(x for x in data if x['target']=='2025-06' and x['site']==row['site'])
                assert max(abs(x-y) for x,y in zip(row['prob29'],ref['prob29']))<1e-8
            p.click('#network');p.click('#network')
            with p.expect_download() as event:p.click('#exportRows a')
            record=event.value
            assert record.suggested_filename=='TMD-2025-06-0-verified.csv'
            csvdata=record.path().read_text()
            assert csvdata==p.evaluate('async()=>Lab.csv((await Lab.history())[0])')
            assert len(csvdata.splitlines())==19
            review=profile.new_page();review.goto((base/'TMD-2.9-Monsoon.html').as_uri())
            review.click('#localLog summary');review.fill('#paste',csvdata);review.click('#verify')
            assert '0 of 18 verified' in review.inner_text('#local'),review.inner_text('#local')
            review.close()
            print('PASS offline CSV download and import of all 18 untouched unverified records into Monsoon.')
            assert not requests
            print('PASS offline NOAA and ERSST file validation and 18-site comparison with the locked June 2025 forecast')
        p.click('#allow')
        until("document.querySelector('#network').textContent==='Online'")
        p.wait_for_timeout(500)
        assert requests and not err,(requests,err)
        print('PASS online switch with intercepted provider requests and network failure')
    except Exception:
        print(p.inner_text('body')[:490],err)
        raise
    finally:br.close()
