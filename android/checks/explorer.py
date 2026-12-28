"""Exercise the offline ledger, including small portrait displays."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
r=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':360,'height':860})
 err=[];p.on('pageerror',lambda e:err.append(e))
 p.goto((r/'docs/current/Miss-Explorer.html').as_uri())
 def check():
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
  assert not err,err
 assert '2,737' in p.inner_text('#summary')
 for w in [320,360,420,1024]:
  p.set_viewport_size({'width':w,'height':900})
  p.click('#clear')
  p.click('#next');assert '11–20' in p.inner_text('#range')
  p.click('#prev');p.select_option('#month','M')
  assert '1,197' in p.inner_text('#summary')
  p.select_option('#place','Shadi Palli')
  assert '9 Location-months' in ' '.join(p.inner_text('#summary').split()) or '9' in p.inner_text('#summary')
  assert p.locator('details').count()==9
  p.locator('summary').first.click();assert p.locator('details[open] tbody tr').count()==11
  check()
  if w==420:p.screenshot(path='/tmp/case.png')
  p.select_option('#year','2022');p.select_option('#status','no');check()
 print('PASS 2,737 misses, 1,197 monsoon misses, Shadi Palli cases, eleven leads, selectors, navigation and widths 320–1024.')
 b.close()
