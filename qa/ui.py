"""Chromium integration against the APK asset graph or the production web worker."""
import os,sys,base64,zipfile,io,json
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
snap=Path(os.getenv('SNAP_DIR','/tmp/swd-checks'));snap.mkdir(exist_ok=True,parents=True)
mode=sys.argv[1]
web=mode in ('web','pages')
url=os.getenv('BASE_URL','http://127.0.0.1:8787/') if web else 'https://tmd.invalid/index.html'
grid=(root/'android/region/checks/NMME.prate.202612.ENSMEAN.anom.nc').read_bytes()
apk=None if web else zipfile.ZipFile(root/'android/out/SWD-2.9.7-Preview.apk')
labels=['Overall Sindh','Eastern Sindh','Southeastern Sindh','Lower Sindh','Upper Sindh','Coastal Sindh','Western Sindh','Central Sindh']
# The forecast model data is preserved. Test the new display policy and the explicit
# provisional monthly sum, rather than looking for above-normal rainfall amounts.
def saved_outlook(region,combined=False):
 a=root/'web/public'
 read=lambda k:json.loads((a/(k+'.json')).read_text())
 d={r['id']:r for r in read('annual') if r}
 d.update({r['id']:r for r in read('zones')['extra'] if r})
 d.update({r['id']:r for r in read('sindh')['areas'] if r})
 f=d[region]['periods'][15]
 v=sum(d[region]['periods'][m]['mm'] for m in (6,7,8,9)) if combined else f['mm']
 k=(0 if v<f['lo']-1e-7 else 2 if v>f['hi']+1e-7 else 1) if combined else f['k']
 return (f'{abs(100*(v/f["normal"]-1)):.1f}%' if k==2 else f'{v:.1f}'),k,f'{v:.1f}'
def serve(route):
 u=urlparse(route.request.url)
 if mode=='pages' and u.hostname==urlparse(url).hostname:
  if not u.path.startswith(urlparse(url).path):errors.append('Escaped Pages scope '+u.path)
  return route.continue_()
 if u.path=='/net/nmme' and 'issue=202612' in u.query:return route.fulfill(body=grid,content_type='application/octet-stream')
 if u.path=='/net/bulletin':return route.fulfill(body=(root/'web/public/bulletin.json').read_bytes(),content_type='application/json')
 if u.path.startswith('/net/') or u.hostname!=urlparse(url).hostname:return route.fulfill(status=503,body='Offline')
 if web:return route.continue_()
 name='assets/'+u.path[1:]
 if name not in apk.namelist():return route.fulfill(status=404,body='Missing')
 kinds=dict(js='application/javascript',css='text/css',html='text/html',json='application/json',svg='image/svg+xml',png='image/png')
 return route.fulfill(body=apk.read(name),content_type=kinds.get(name.rsplit('.',1)[-1],'text/plain'))
with sync_playwright()as driver:
 b=driver.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-gpu'])
 for width,height,theme in [(393,835,'light'),(320,640,'dark'),(360,720,'light'),(412,875,'dark'),(680,850,'light')]:
  page=b.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,service_workers='block')
  if mode=='pages':page.clock.set_fixed_time('2026-12-29T07:00:00+05:00')
  page.set_default_timeout(7000)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda msg:print(msg.text[:180],flush=True)if msg.type=='error' and '503' not in msg.text and 'ERR_' not in msg.text else None)
  page.route('**/*',serve)
  page.add_init_script("localStorage.setItem('tmd.theme',JSON.stringify('"+theme+"'));")
  if not web:page.add_init_script("""window.Device={page(){return 'now'},theme(){},status(){return 0},select(){},snapshot(){},
    copySeason(v){window.copied=v},exportSeason(v,pdf,name){window.exported={v,pdf,name}},shareLink(){window.shared=true},regional(){throw Error('Unwanted navigation')}};""")
  def cap(n):page.screenshot(path=snap/(mode+str(width)+'-'+n+'.png'))
  def click(v):page.locator(v if v.startswith(('#','[','.'))else '[data-r="'+v+'"]').first.click()
  def tab(v):click('[data-tab="'+v+'"]')
  def modal(v):click('#sheetbody [data-r="'+v+'"]')
  def body():return page.locator('#seasons').inner_text()
  def assert_outlook(region,combined=False):
   value,k,old=saved_outlook(region,combined)
   hero=page.locator('.rg-hero').inner_text()
   assert value in hero,(region,value,hero)
   if k==2:assert old+' mm' not in hero and 'Above normal' in hero
  def fit():
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,'overflow')
   assert page.locator('#choose span').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(width,'truncated',page.locator('#choose').inner_text())
   assert not errors,errors
  try:
   page.goto(url,wait_until='domcontentloaded')
   page.wait_for_selector('[data-tab=now][aria-current=page]')
   assert 'SWD' in page.locator('#brand').text_content()
   city=page.locator('#choose').inner_text()
   tab('seasons');page.wait_for_selector('.rg-hero')
   assert_outlook(0,True);assert 'Overall Sindh' in body() and 'Local forecast tools' not in body()
   fit();cap('outlook')
   click('#choose');cap('regions')
   assert page.locator('#sheetbody .rg-list button').all_text_contents()==labels
   modal('area1');assert_outlook(1);fit()
   click('#choose');modal('area26');fit();assert_outlook(26);assert 'No sample' in body()
   click('.rg-more summary');assert '4/8' in body() and 'Naushahro Feroze' in body()
   click('#choose');modal('area2');fit();assert_outlook(2)
   click('year');modal('2026');fit()
   click('src');modal('src-chirps');assert 'CHIRPS' in body()
   click('basis');modal('common');assert 'Shared forecast' in body()
   click('7');assert 'July' in body();fit()
   click('#choose');modal('area0');click('15');click('#rgSkill summary');page.locator('#rgSkill').get_by_text('Season 12/15',exact=False).wait_for()
   click('basis');modal('own');click('#rgSkill summary');page.locator('#rgSkill').get_by_text('Season 13/15',exact=False).wait_for();fit()
   click('current');click('seasons');modal('13');assert 'Winter' in body()
   click('months');modal('12');assert 'December' in body()
   if width==393:
    for k in range(1,13):
     click('months');modal(str(k));fit()
    for k in [0,2,1,24,4,25,5,26]:
     click('#choose');modal('area'+str(k));fit()
    click('months');modal('1');assert 'January rainfall update' in body()
    click('versions');modal('initial');assert 'Reconstructed outlook' in body()
    click('#refresh');assert page.locator('#sheetbody [data-r="4"]').is_disabled()
    modal('1');page.wait_for_selector('#overlay',state='hidden')
    assert 'January rainfall update' in body()
    click('seasons');modal('15');cap('central')
    if not web:
     click('copy');assert 'Central Sindh' in page.evaluate('copied') and saved_outlook(26)[0] in page.evaluate('copied') and '140.4 mm' not in page.evaluate('copied')
     click('pdf');assert page.evaluate('exported.pdf && exported.name==="2027-06"')
     (snap/'export.png').write_bytes(base64.b64decode(page.evaluate('exported.v')))
     click('png');assert page.evaluate('!exported.pdf')
    else:
     for ext in ['png','pdf']:
      with page.expect_download()as item:click(ext)
      assert item.value.suggested_filename.endswith('.'+ext)
      item.value.save_as(snap/('download.'+ext))
    click('#choose');modal('area1');click('#rgSkill summary');page.wait_for_selector('.rg-skill')
    for pct in ('96.67%','91.11%','92.22%','86.67%','83.78%'):assert pct in body()
   tab('now');assert page.locator('#choose').inner_text()==city
   tab('more');cap('more')
   if mode=='pages':
    assert urlparse(page.url).path==urlparse(url).path
    shared=page.locator('a[href*="wa.me"]').get_attribute('href')
    assert parse_qs(urlparse(shared).query)['text']==[os.getenv('SWD_URL','https://tammarjan94.github.io/SWD/')]
    assert page.locator('a.swd-apk').get_attribute('href')==urlparse(url).path+'SWD-3.0.0.apk'
    assert page.locator('a.getandroid:not(.swd-apk)').get_attribute('href')==urlparse(url).path+'TMD-2.9.6.apk'
    click('.install-swd');assert 'Install SWD Weather' in page.locator('#sheettitle').inner_text();click('#close')
   elif web:
    assert 'tmd-rain-pk' in page.locator('a[href*="wa.me"]').get_attribute('href')
    assert page.locator('.getandroid').get_attribute('href')=='/TMD-2.9.6.apk'
   else:click('[data-whatsapp]');assert page.evaluate('shared')
   click('[data-tmd-qr]');assert page.locator('.tmd-qr-sheet img').evaluate('async img=>{await img.decode();return img.naturalWidth>0}');click('#close')
   tab('seasons');page.wait_for_selector('.rg-hero');fit()
   print('PASS',mode,width,theme,'Today, Seasonal, districts, historical comparisons, preferences, sharing',flush=True)
   page.close()
  except:
   cap('failure');print('FAIL',width,errors,page.locator('body').inner_text()[:480],flush=True);raise
 b.close()
