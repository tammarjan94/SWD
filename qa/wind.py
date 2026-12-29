"""Test the Earth tab with deterministic fields and no third-party dependencies."""
import base64, os
from playwright.sync_api import sync_playwright

base=os.environ['BASE_URL']
# A uniform westerly 5 m/s field and a level-specific 10 m/s field.
count=720*361
def grid(key):
    return base64.b64encode(bytes([100 if key=='w700' else 50,0])*count+bytes(2*count)).decode()

with sync_playwright() as driver:
    b=driver.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-gpu'])
    for width,height in [(360,740),(900,750)]:
        page=b.new_page(viewport=dict(width=width,height=height),is_mobile=True,has_touch=True,service_workers='block')
        page.set_default_timeout(12000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        stamp=page.evaluate('Math.floor(Date.now()/10800000)*10800000')
        def serve(route):
            url=route.request.url
            if url==base+'data/wind.json':
                return route.fulfill(json={'schema':1,'frames':{str(stamp):['w0','w700']}})
            for key in ('w0','w700'):
                if url==base+'data/wind-'+str(stamp)+'-'+key+'.json':
                    return route.fulfill(json=dict(schema=1,key=key,stamp=stamp,data=grid(key)))
            if url.startswith(base):return route.continue_()
            route.abort()
        page.route('**/*',serve)
        page.goto(base,wait_until='domcontentloaded')
        page.locator('[data-tab=now][aria-current=page]').wait_for()
        page.locator('[data-tab=earth]').click()
        deck=page.locator('#wind-deck')
        def click(key):deck.locator('#'+key).click()
        click('brand')
        deck.locator('#query').fill('Karachi')
        deck.locator('button.match').first.click()
        deck.locator('#readings button',has_text='18.0 km/h').wait_for()
        click('cross')
        click('height')
        deck.locator('#choices button',has_text='700 hPa').click()
        assert deck.locator('#heightText').inner_text()=='700 hPa'
        click('analysis')
        deck.locator('#wxStatus',has_text='700 hPa').wait_for()
        click('analysis')
        click('satellite')
        deck.locator('#choices',has_text='Cloud').wait_for()
        click('dismiss')
        click('explain')
        deck.locator('#choices',has_text='Expert').wait_for()
        click('dismiss')
        click('motion')
        click('plus')
        click('focus')
        assert not page.locator('nav').is_visible()
        click('focus')
        assert page.locator('nav').is_visible()
        assert page.evaluate('location.hash')=='#earth'
        page.locator('[data-tab=now]').click()
        assert not deck.count()
        page.locator('[data-tab=earth]').click()
        deck.locator('#brand').wait_for()
        assert deck.count()==1
        assert not errors,errors
        print('PASS SWD Wind 1.3',width,'city, wind grid, 700 hPa, Analysis, Satellite, Smart, focus, clean return')
        page.close()
    b.close()
