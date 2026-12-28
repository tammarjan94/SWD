from playwright.sync_api import sync_playwright
from pathlib import Path
import os
src=Path(__file__).resolve().parents[1]/'TMD-2.8-Monsoon.html'
shots=Path(os.environ.get('SHOTS','/tmp'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':393,'height':830});errs=[];p.on('pageerror',lambda e:errs.append(e.stack))
 p.goto(src.as_uri());p.set_default_timeout(4000)
 assert not errs,errs
 for w in [320,360,393,765,1040]:
    p.set_viewport_size({'width':w,'height':830})
    p.screenshot(path=shots/f'report{w}.png',full_page=True)
    assert p.evaluate('document.body.scrollWidth<=innerWidth'),w
    p.click('[data-group=place]')
    assert p.evaluate('document.body.scrollWidth<=innerWidth'),w
    p.click('[data-group=region]')
 for id,n in [('dev',288),('test',144)]:
    p.click('#'+id);assert p.locator('#selected option').count()==n
    assert p.evaluate('''()=>{for(let i=0;i<b.length;i++){
     show(i);const r=b[i];if(!document.querySelector('#case').innerText.includes(r.place))return false;
     if(document.querySelectorAll('[data-day]').length!==r.rain.length)return false;
     if(Math.abs(r.rain.reduce((z,v)=>z+v,0)-r.observed_mm)>.001)return false;
    }return true}''')
 p.select_option('#which','Lost');assert p.locator('#selected option').count()==16
 p.select_option('#which','Recovered');assert p.locator('#selected option').count()==9
 p.click('#reset');p.select_option('#region','Sindh');p.select_option('#point','Shadi Palli');p.select_option('#month','8')
 assert p.locator('#selected option').count()==2
 p.click('#next');p.click('[data-day="8"]');assert '9 August' in p.inner_text('#day')
 p.select_option('#region','Punjab');assert p.locator('#selected option').count()==8
 assert not errs,errs
 print('PASS all 432 case views, 13176 PKT point-days, region, point, change and day filters. Widths 320 to 1040 px.')
 # Exercise the local, separate scorecard using the exact application CSV encoder.
 p.add_script_tag(path=str(src.parent/'app/assets/outlook.js'))
 p.add_script_tag(path=str(src.parent/'app/assets/lab.js'))
 p.click('#localLog summary')
 v=p.evaluate('''()=>{
 const rows=data.filter(x=>x.target==='2025-06').map(x=>({...x,cuts:[x.low,x.high],actual:x.observed_mm}));
 return Lab.csv({day:'2025-05-19',target:'2025-06',rows})
 }''')
 p.fill('#paste',v);p.click('#verify')
 assert '18 of 18 verified' in p.inner_text('#local'), p.inner_text('#local')
 q=v.splitlines()
 p.fill('#paste','\n'.join(q[:-1]+[q[1]]));p.click('#verify');assert 'exactly once' in p.inner_text('#local')
 p.fill('#paste',v.rsplit(',',1)[0]+',');p.click('#verify');assert '17 of 18 verified' in p.inner_text('#local'), p.inner_text('#local')
 p.click('#clear');assert not p.inner_text('#local') and not errs,errs
 print('PASS 18-row local batch, duplicate rejection, incomplete ERA5 totals and clear.')
 b.close()
