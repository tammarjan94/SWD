from playwright.sync_api import sync_playwright
from pathlib import Path
import os,sys
base=Path(sys.argv[1]);base.mkdir(parents=True,exist_ok=True)
with sync_playwright()as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM')or None,args=['--no-sandbox'])
 for w,h in [(390,844),(1360,920)]:
  page=b.new_page(viewport={'width':w,'height':h},offline=True);errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(Path('../TMD-2.9.2-Regional.html').resolve().as_uri());page.set_default_timeout(2100)
  assert not errors,errors
  assert 'Overall Sindh' in page.locator('.hero').inner_text()
  page.screenshot(path=str(base/f'app{w}.png'));print(w,'first view')
  def fits():
   assert page.evaluate('document.documentElement.scrollWidth')<=w,(w,page.evaluate('document.documentElement.scrollWidth'))
   assert not errors,errors
  fits()
  for i in range(0,24,6):
   page.locator(f'.picker [data-i="{i}"]').click()
   for j in range(1,6):
    page.select_option('#i',str(i+j));fits()
    assert len(page.locator('svg.map path').all())==5
  page.locator('.picker [data-i="0"]').click()
  page.click('[data-month="6"]');assert 'June 2027' in page.locator('h1').inner_text()
  page.select_option('#mode','multi');page.select_option('#m','9');page.select_option('#year','2025');fits()
  page.click('#inspect');assert 'Cases · 6' in page.inner_text('#app')
  page.select_option('#province','All');page.select_option('#bm','0');fits()
  assert '51/96' in page.inner_text('#app')
  page.select_option('#level','zone');assert '230/480' in page.inner_text('#app')
  page.select_option('#span','2025–26');page.select_option('#province','Sindh');page.click('#miss');fits()
  assert 'Cases · 18' in page.inner_text('#app')
  with page.expect_download() as f:page.click('#csv')
  assert len(f.value.path().read_text().splitlines())==19
  page.locator('[data-open]').first.click();fits()
  page.click('[data-page="test"]')
  for mode in ['dec','early','may','roll','multi']:
   page.select_option('#bmode',mode);page.select_option('#ref','GPCP');fits()
  page.click('[data-page="guide"]');page.click('#example');fits()
  assert 'Lower Sindh' in page.locator('.hero').inner_text()
  page.click('[data-page="input"]');page.click('#load');fits()
  assert 'families' in page.inner_text('#error')
  if os.getenv('WORK'):
   src=Path(os.environ['WORK'])
   page.select_option('#importMode','agg');page.set_input_files('#files',list(src.glob('NMME.*.202612.*.nc')));page.click('#load');page.wait_for_selector('#exitImport');fits()
   page.click('#exitImport');page.click('[data-page="input"]')
   page.set_input_files('#files',list((src/'../next/multi').glob('*.prate.202605.*.nc'))+[src/'../raw/CFSv2.prate.202605.ENSMEAN.anom.nc']);page.click('#load')
   page.wait_for_selector('#exitImport');fits()
  print(w,'passed offline, all areas, navigation, score panels, CSV, import and layout')
  page.close()
 b.close()
