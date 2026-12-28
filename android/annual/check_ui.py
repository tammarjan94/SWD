"""Render and exercise every offline outlook in Chromium, plus real control clicks."""
from pathlib import Path
import os,sys,json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright()as pw:
 b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),args=["--no-sandbox","--disable-gpu","--disable-dev-shm-usage"],timeout=120000)
 page=b.new_page(viewport={'width':390,'height':844})
 errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
 page.set_default_timeout(90000)
 page.goto((ROOT/'app/assets/annual.html').as_uri());page.wait_for_selector('#lead .chip')
 page.locator('#province').select_option("3")
 page.locator('#area').select_option("5")
 page.locator('#seasons button').nth(3).click()
 assert 'Makran' in page.locator('#lead').inner_text()
 page.locator('#months button').nth(8).click()
 assert 'Historical estimate only' in page.locator('#lead').inner_text()
 page.locator('#zones button').first.click();page.locator('#period').select_option('13')
 assert 'Overall Balochistan' in page.locator('#lead').inner_text()
 page.locator('#more summary').click()
 assert 'model' in page.locator('#evidence').inner_text().lower()
 for width in [320,390,1000]:
  page.set_viewport_size({'width':width,'height':840})
  ans=page.evaluate('''()=>{
    let result=0;
    for(let a=0;a<24;a++)for(let p=0;p<17;p++){
     select(a,p);
     const f=book[a].periods[p];
     if(document.documentElement.scrollWidth>innerWidth || !document.querySelector('#lead').innerText.includes(book[a].name)
       || document.querySelector('#lead .chip').innerText!==cats[f.k]+' normal' || document.querySelectorAll('#map path').length!==5
       || document.querySelectorAll('#zones button').length!==6 || document.querySelectorAll('#months button').length!==12
       || /NaN|undefined|Infinity/.test(document.body.innerText))throw Error([a,p,document.documentElement.scrollWidth]);
     result++;
    }
    select(1,15);return result;
  }''')
  assert ans==408
  print('PASS',width,'px',ans,'views',flush=True)
  if len(sys.argv)>1:page.screenshot(path=str(Path(sys.argv[1])/('region-'+str(width)+'.png')),full_page=True)
 assert not errors,errors
 print('PASS all navigation, regional keys, map paths, class values, evidence and horizontal overflow checks.')
 b.close()
