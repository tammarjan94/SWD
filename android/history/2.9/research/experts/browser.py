"""Browser verification, optionally with real grids, a simulated device date and an original-format export."""
from pathlib import Path
import sys,os
from playwright.sync_api import sync_playwright
here=Path(__file__).resolve().parent
url=(here.parents[1]/'TMD-2.9.1.html').as_uri()
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':390,'height':844},timezone_id='Asia/Karachi')
 p.set_default_timeout(6000)
 errors=[];network=[]
 p.on('pageerror',lambda e: (print('Browser error',e),errors.append(e)))
 p.route('https://**/*',lambda r:(network.append(r.request.url),r.abort()))
 p.goto(url)
 def shot(file):
  if 'SHOTS'in os.environ:p.screenshot(path=Path(os.environ['SHOTS'])/(file+'.png'))
 def goto(i):p.locator('nav button').nth(i).click()
 def no_scroll():assert p.evaluate('document.body.scrollWidth<=innerWidth'),p.evaluate('[document.body.scrollWidth,innerWidth]')
 def stat(t):assert t in p.locator('#stats').inner_text(),p.locator('#stats').inner_text()
 def select(k,s):p.locator('#'+k).select_option(s)
 shot('m390');stat('80/144')
 for width in [320,390,765,1100]:
  p.set_viewport_size({'width':width,'height':850})
  for k in [0,1,2,3]:
   goto(k);no_scroll()
   if width==320:shot('tiny'+str(k))
   if width==1100:shot('wide'+str(k))
 print('PASS research screens at 320, 390, 765 and 1,100 px')
 goto(0);select('period','2021–26');stat('200/432');select('model','29');stat('223/432')
 goto(0);p.click('[data-reg="Punjab"]');stat('20/32');select('mo','June')
 assert '/8' in p.inner_text('#stats')
 goto(0);select('match','Recovered');assert '22 of 144' in p.inner_text('#caseCount')
 p.click('#next');assert '2 / 3' in p.inner_text('#num')
 select('ref','ch');stat('68/144');select('ref','gpcp');stat('55/144')
 with p.expect_download()as dx:p.click('#dl')
 assert len(dx.value.path().read_text().splitlines())==145
 goto(1);stat('24/45');select('model','Umair Dero');stat('25/45');select('ref','full');stat('18/36')
 select('ref','gauge');select('reg','GB');assert 'No matching' in p.inner_text('#how')
 select('ref','chirps');select('reg','Pakistan');select('model','Ghulam Murtaza');stat('41/64')
 goto(2);stat('137/384');select('ref','chirp');stat('138/384');select('period','2024');stat('19/64')
 print('PASS region and model changes, dates, gauges, both satellite scores, missing-site handling, paging and export')
 goto(4);f=p.frame_locator('#frame');f.locator('#sPoint').wait_for(state='visible')
 f.locator('[data-s=review]').click();assert '74 / 144' in f.locator('#seasons').inner_text()
 shot('old');goto(3)
 print('PASS embedded original 2.9 Seasonal and Review')
 if len(sys.argv)>1:
  scratch=Path(sys.argv[1])
  files=[str(x.resolve())for d in [scratch/'raw',scratch/'next/multi']for x in d.glob('*.prate.202505*.nc')if not x.name.startswith('NMME')]
  def issue():
   p.set_input_files('#gridFiles',files);p.set_input_files('#pairFile',scratch/'next/pair.csv');p.click('#run')
   p.wait_for_function('!document.querySelector("#run").disabled')
   assert p.locator('#newResult table tr').count()==19,p.inner_text('#newMsg')
  issue();assert not p.locator('#keep').count()
  p.evaluate("Date.now=()=>Date.parse('2025-05-20T08:00:00Z')")
  issue();p.click('#keep');p.wait_for_function('document.querySelector("#savedNote").textContent.includes("saved")')
  p.click('#keep');p.wait_for_function('document.querySelector("#savedNote").textContent.includes("already")')
  with p.expect_download()as dx:p.click('#receipt')
  assert 'current' in dx.value.suggested_filename
  dx.value.save_as(scratch/'next/simulated.json')
  print('PASS replay separated, simulated May 2025 first issue, duplicate protection and receipt export')
 assert not network and not errors,(network,errors)
 print('PASS offline defaults and no uncaught JS errors')
 b.close()
