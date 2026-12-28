"""Test eight monthly issues from the signed package and one persistent Chromium profile."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,os,sys,zipfile
from urllib.parse import urlparse,parse_qs

base=Path(__file__).resolve().parents[1]
raw=Path(sys.argv[1])
apk=zipfile.ZipFile(base/'TMD-2.9-Lab.apk')
expected={(x['target'],x['site']):x for x in json.loads((base/'results/predictions.json').read_text()) if x['target']>='2025-01'}

recent={(x['target'],x['site']):x for x in json.loads((base/'results/2.9/Forecasts.json').read_text()) if x['target']>='2025-01'}

def handler(route):
    u=urlparse(route.request.url)
    path=u.path[1:]
    args=parse_qs(u.query)
    if u.hostname!='tmd.invalid':return route.abort()
    if path.startswith('net/'):
        if path=='net/ersst' and args['year']==[ym[:4]]:
            return route.fulfill(body=(raw/(ym[:4]+'.asc')).read_bytes(),content_type='text/plain')
        if path=='net/nmme' and args['issue']==[ym] and args['variable']==['prate'] and args['model'][0] in ('NMME','CFSv2'):
            source=raw/(args['model'][0]+'.prate.'+ym+'.ENSMEAN.anom.nc')
            return route.fulfill(body=source.read_bytes(),content_type='application/octet-stream')
        return route.fulfill(status=503,body='offline')
    if 'assets/'+path not in apk.namelist():return route.fulfill(status=404)
    mime={'js':'application/javascript','css':'text/css','html':'text/html','json':'application/json'}[path.split('.')[-1]]
    return route.fulfill(body=apk.read('assets/'+path),content_type=mime+';charset=utf-8')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    profile=browser.new_context(timezone_id='Asia/Karachi',viewport={'width':393,'height':840})
    profile.route('**/*',handler)
    errors=[]
    archive=[]
    matched=set()
    for target in sorted({d for d,s in expected}):
        ym=target[:4]+'0'+str(int(target[-2:])-1)
        issue=ym[:4]+'-'+ym[-2:]
        page=profile.new_page()
        page.on('pageerror',lambda e:errors.append(e.stack))
        page.add_init_script(f"Date.now=()=>Date.parse('{issue}-19T05:00:00Z')")
        page.goto('https://tmd.invalid/index.html')
        page.click('button[data-tab=seasons]')
        page.wait_for_selector('#sPoint')
        for _ in range(150):
            batches=page.evaluate('async()=>await Lab.history()')
            if len(batches)==len(archive)+1:break
            page.wait_for_timeout(100)
        else:raise AssertionError((target,errors,page.locator('#sStatus').inner_text()))
        assert batches[:-1]==archive
        archive=batches
        batch=batches[-1]
        assert batch['version']=='2.9' and batch['day']==issue+'-19' and batch['target']==target and len(batch['rows'])==18
        for row in batch['rows']:
            key=(target,row['site'])
            assert key not in matched and row['actual'] is None
            ref=dict(expected[key],**recent[key])
            for name in ('mm27','mm28','prob27','prob28','cuts','mm29','prob29'):
                a,b=row[name],ref[name]
                if isinstance(a,list): assert len(a)==len(b) and max(abs(i-j) for i,j in zip(a,b))<1e-8, (key,name,a,b)
                else: assert abs(a-b)<1e-8, (key,name,a,b)
            for field,value in ref['g'].items():assert abs(row['guidance29'][field]-value)<1e-8,(key,field)
            assert row['protect']==ref['protect'] and row['veto']==ref['veto']
            matched.add(key)
        assert not errors,errors
        print('PASS',issue,'to',target,'18 three-model forecasts. Prior batches unchanged.',flush=True)
        page.close()
    assert matched==set(expected) and len(matched)==144 and len(archive)==8
    print('PASS 144 three-model forecasts from APK, matching cutoffs, probabilities and amounts to 1e-8. Simulated dates in Chromium.')
    browser.close()
