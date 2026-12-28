"""Exercise the signed weather assets with the same four native navigation values."""
import os, sys, zipfile
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

with zipfile.ZipFile(sys.argv[1]) as apk, sync_playwright() as driver:
    def serve(route):
        name = 'assets/' + urlparse(route.request.url).path[1:]
        if name not in apk.namelist():
            return route.fulfill(status=503, body='Offline')
        kinds = dict(js="application/javascript", css="text/css", html="text/html", json="application/json", svg="image/svg+xml")
        return route.fulfill(body=apk.read(name), content_type=kinds.get(name.rsplit('.', 1)[-1], 'text/plain'))

    browser = driver.chromium.launch(executable_path=os.environ.get("CHROMIUM"),args=["--no-sandbox"])
    for action, target in [('now', 'now'), ('points', 'seasons'), ('storm', 'storm'), ('', 'now')]:
        page = browser.new_page(viewport={'width': 360, 'height': 640}, is_mobile=True, has_touch=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', serve)
        page.add_init_script('window.action=' + repr(action) + """;window.Device={
            page(){const value=window.action;window.action='';return value},
            theme(){},status(){return 0},select(){},snapshot(){},copySeason(){},exportSeason(){},regional(){}
        }""")
        page.goto('https://tmd.invalid/index.html')
        page.wait_for_function("() => typeof window.tmdOpen === 'function' && window.action === ''")
        page.wait_for_selector('#'+target)
        if action == 'points':
            page.wait_for_selector('#seasons .rg-hero')
            assert not page.locator('#regionalYear').count()
        assert not errors, errors
        print('PASS', action or 'default', 'opens', target, 'via simulated native bridge')
        page.close()
    browser.close()
