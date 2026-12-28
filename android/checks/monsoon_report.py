"""Offline review, all case views. Chromium path can be supplied in CHROMIUM."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':857})
 p.set_default_timeout(4000);errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto((root/'docs/current/TMD-2.7-Monsoon.html').as_uri());p.context.set_offline(True)
 assert not errors,errors
 p.screenshot(path='/tmp/m27.png')
 def view(n):
  p.locator('nav button').nth(n).click()
  assert not p.evaluate("document.body.scrollWidth>innerWidth"),n
  assert not any(t in p.inner_text('main') for t in ['undefined','NaN','Invalid Date','Infinity'])
 for w in [320,393,763,1040]:
  p.set_viewport_size({'width':w,'height':872})
  for i in range(4):view(i)
 p.set_viewport_size({'width':384,'height':850});view(1)
 assert p.locator('#choice option').count()==288
 p.select_option('#group','0');assert p.locator('#choice option').count()==168
 p.select_option('#group','1');assert p.locator('#choice option').count()==120
 p.click('#reset');p.select_option('#change','Regression');assert p.locator('#choice option').count()==19
 p.click('#reset');p.select_option('#change','Recovered');assert p.locator('#choice option').count()==28
 p.click('#reset');p.select_option('#point','Shadi Palli');p.select_option('#year','2024');p.select_option('#month','8')
 assert p.locator('#choice option').count()==1
 p.locator('[data-day="26"]').click();assert '2024-08-27' in p.inner_text('#daytext')
 p.screenshot(path='/tmp/m27case.png')
 p.click('#reset')
 p.evaluate("""()=>{for(let i=0;i<288;i++){choose(i); if(document.body.scrollWidth>innerWidth||document.querySelectorAll('[data-day]').length!==data[i].rain.length||/undefined|NaN|Invalid Date/.test(document.getElementById('case').textContent))throw Error('Invalid '+i)}}""")
 view(2);p.select_option('#drRegion','KP');p.select_option('#drMonth','9');assert p.locator('#rho tr').count()==31
 assert not errors,errors
 print('PASS offline HTML. 288 case views and 8,784 daily comparisons, 168 misses, 120 correct, 19 regressions and 28 recoveries. Shadi Palli date selection and factor table. Widths 320, 393, 763 and 1040 px.')
 b.close()
