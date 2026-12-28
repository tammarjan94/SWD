from playwright.sync_api import sync_playwright
from pathlib import Path
import os
src=Path(__file__).resolve().parents[1]/'TMD-2.9-Monsoon.html'
shots=Path(os.environ.get('SHOTS','/tmp'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':393,'height':830});errs=[];p.on('pageerror',lambda e:errs.append(e.stack))
 p.goto(src.as_uri());p.set_default_timeout(4000)
 assert not errs,errs
 p.click('#moreTrials summary')
 assert 'CFSv2 pilot' in p.inner_text('#trialGrid') and '65' in p.inner_text('#trialGrid')
 assert p.locator('#trialGrid tbody tr').count()==8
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
    assert str(n)+' forecasts' in p.inner_text('#trialSummary')
    assert p.locator('#trialGrid tbody tr').nth(5).locator('td').nth(1).inner_text()==('115' if id=='dev' else '61')
    shared,agreed=(113,37) if id=='dev' else (58,24)
    assert str(n-shared)+' of '+str(n) in p.inner_text('#ceiling')
    p.click('#inspectMisses');assert p.locator('#selected option').count()==shared
    p.select_option('#which','All missed · grids agree');assert p.locator('#selected option').count()==agreed
    p.click('#reset')
 print('PASS 113 development and 58 recent misses shared by all three models, including 37 and 24 with matching reference categories.')
 p.locator('[data-cell="1-8"]').click()
 assert p.locator('#selected option').count()==8
 assert p.input_value('#month')=='8' and p.input_value('#region')=='Punjab'
 p.click('#reset')
 assert p.evaluate("document.querySelector('#offset').innerText || document.querySelector('#offset').textContent")
 p.click('#nearby summary')
 assert '76' in p.inner_text('#offset')
 p.select_option('#which','Lost');assert p.locator('#selected option').count()==9
 p.select_option('#which','Recovered');assert p.locator('#selected option').count()==7
 p.select_option('#against','28');assert p.locator('#selected option').count()==9
 p.select_option('#which','Lost');assert p.locator('#selected option').count()==4
 p.select_option('#which','2.9 missed');assert p.locator('#selected option').count()==70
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
 p.fill('#paste',v.rsplit(',',1)[0]+',');p.click('#verify');assert 'cannot be replaced' in p.inner_text('#local'), p.inner_text('#local')
 p.click('#clear')
 p.fill('#paste',v.rsplit(',',1)[0]+',');p.click('#verify');assert '17 of 18 verified' in p.inner_text('#local')
 p.fill('#paste',v);p.click('#verify');assert '18 of 18 verified' in p.inner_text('#local')
 p.click('#clear');assert not p.inner_text('#local') and not errs,errs
 print('PASS 18-row local batch, duplicate rejection, incomplete ERA5 totals and clear.')
 for m in range(6,10):
    txt=p.evaluate('''m=>{
       const target='2025-0'+m;
       const rows=data.filter(x=>x.target===target).map(x=>({...x,cuts:[x.low,x.high],actual:x.observed_mm}));
       return Lab.csv({version:'2.9',day:'2025-0'+(m-1)+'-19',target,rows})
    }''',m)
    p.fill('#paste',txt);p.click('#verify')
    assert ('%s / 72 verified'%((m-5)*18)) in p.inner_text('#season'),p.inner_text('#local')
 assert '65 of 72' in p.inner_text('#season') and '33 / 72' in p.inner_text('#season')
 p.fill('#paste',txt.replace('2025-08-19','2025-08-20'));p.click('#verify');assert 'different forecast' in p.inner_text('#local')
 for bad in [txt.replace('2025-08-19','2025-08-32'),txt.replace('2025-09','2025-08'),txt.replace('2025-08-19','<img>')]:
    p.fill('#paste',bad);p.click('#verify');assert 'valid issue' in p.inner_text('#local')
 bad=txt.splitlines();cells=bad[1].split(',');cells[14]='1.1';bad[1]=','.join(cells)
 p.fill('#paste','\n'.join(bad));p.click('#verify');assert 'probabilities' in p.inner_text('#local')
 p.click('#clear');assert not p.inner_text('#season')
 old=p.evaluate('''()=>{
   const rows=data.filter(x=>x.target==='2025-06').map(x=>({...x,prob29:undefined,cuts:[x.low,x.high],actual:x.observed_mm}));
   return Lab.csv({day:'2025-05-19',target:'2025-06',rows})
 }''')
 p.fill('#paste',old);p.click('#verify')
 assert '18 of 18 verified' in p.inner_text('#local') and '2.9' not in p.inner_text('#local')
 assert not errs,errs
 print('PASS full 72-case season, edited reissues rejected, dates and probability checks, legacy 2.8 import')
 b.close()
