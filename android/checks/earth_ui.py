"""Exercise TMD's local Earth UI with a simulated Android bridge.
Python 3.10+, Playwright and Chromium. Set CHROMIUM to an existing binary if needed.
Pass a signed APK as an optional argument to exercise its packaged assets.
All HTTP requests are handled locally. This test never contacts Earth Nullschool.
"""
import asyncio,os,sys,zipfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright

assets=Path(__file__).resolve().parents[1]/'app/assets'
types={'js':'application/javascript','css':'text/css','html':'text/html','json':'application/json','svg':'image/svg+xml'}
err=[]

async def route(r):
 u=urlparse(r.request.url)
 if u.hostname!='tmd.invalid':return await r.abort()
 if u.path.startswith('/net/'):return await r.fulfill(status=503,body='Offline')
 name=u.path.lstrip('/')
 if '/' in name or name.rsplit('.',1)[-1] not in types:return await r.abort()
 if len(sys.argv)>1:
  with zipfile.ZipFile(sys.argv[1]) as apk:data=apk.read('assets/'+name)
 else:data=(assets/name).read_bytes()
 return await r.fulfill(body=data,content_type=types[name.rsplit('.',1)[-1]])

async def boot(p):
 b=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
 pg=await b.new_page(viewport={'width':393,'height':851},is_mobile=True,has_touch=True)
 pg.set_default_timeout(15000)
 pg.on('pageerror',lambda e:err.append(str(e)))
 await pg.route('**/*',route)
 await pg.add_init_script("""window.Device={
  locate(n){window.gpsReply(n,[25.5210332,69.2308432,300],'')},cancel(){},
  page(){return ''},theme(){},status(){return 0},select(){},snapshot(){}
 };""")
 await pg.goto('https://tmd.invalid/index.html')
 return b,pg


async def main():
 async with async_playwright() as p:
  b,pg=await boot(p)
  await pg.wait_for_selector('#refresh:not([disabled])')
  async def tab(k):await pg.click('button[data-tab='+k+']')
  async def press(k):await pg.click('#earth [data-earth='+k+']')
  async def vis():return await pg.evaluate("getComputedStyle(document.querySelector('#earth canvas')).visibility")
  async def ready():
   for _ in range(40):
    if await pg.evaluate("document.querySelector('#earth canvas').width>0 && document.querySelector('#earth canvas').getContext('2d').getImageData(0,0,2,2).data[3]>0"):return
    await pg.wait_for_timeout(50)
   raise AssertionError("Map did not appear")
  await tab('earth')
  await ready()
  await pg.wait_for_timeout(520)
  await press('in');await press('in')
  await press('guide')
  await pg.click('#close')
  await press('home')
  await press('states');await press('cities')
  await tab('more')
  await pg.click('[data-theme=light]')
  await tab('earth')
  await ready()
  for k in ['cities','states']:
   assert await pg.get_attribute('[data-earth='+k+']','aria-pressed')=='false'
   await press(k)
  for w,h in [(320,640),(360,720),(393,851),(412,897),(690,360),(832,412),(480,320),(1000,800)]:
   await pg.set_viewport_size(dict(width=w,height=h))
   await pg.wait_for_timeout(250)
   dims=await pg.evaluate("""()=>{
    const get=q=>document.querySelector(q).getBoundingClientRect();
    const r=get('#earth canvas'),b=get('#earth'),n=get('nav'),u=get('header');
    return [r.width,r.height,document.body.scrollWidth,b.top-u.bottom,n.top-b.bottom,[...document.querySelectorAll('nav button,.elayers button,.etools button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.innerText)]
   }""")
   print('viewport',w,h,dims,flush=True)
   assert dims[0]==w and dims[1]>=75 and dims[2]<=w and abs(dims[3])<2 and abs(dims[4])<2 and not dims[5],dims
  await press('full');assert await pg.is_hidden('nav')
  assert await pg.evaluate('goBack()');assert await pg.is_visible('nav')
  print('PASS offline Earth, layers, light theme, 8 sizes, full screen, navigation')
  await pg.set_viewport_size(dict(width=393,height=851))
  await tab('now')
  await pg.evaluate("""() => {
   window.frameLog=[];window.mapLog=[];window.closeLog=[];
   Object.assign(window.Device,{
    earthFrame(...a){frameLog.push(a)},
    earthMap(...a){mapLog.push(a)},
    earthClose(id){closeLog.push(id)},
    earthBrowser(path){window.externalHash=path}
   })
  }""")
  await tab('earth')
  async def simulate():
   a=await pg.evaluate('mapLog.at(-1)')
   f=await pg.evaluate('frameLog.at(-1)')
   assert a[0]==f[0] and f[1]==f[4]==393 and f[5]>400 and f[6]==False,(a,f)
   await pg.evaluate('([i,s,r])=>{let f=frameLog.at(-1);earthState(i,"view",[f[4],f[5],false,s])}',a)
   await pg.wait_for_timeout(650)
   return a
  token,path,reload=await simulate()
  print('View',token,path,flush=True)
  assert path=='current/wind/surface/level/orthographic=69.23,25.52,2279'
  assert await vis()=='visible'
  assert await pg.evaluate("getComputedStyle(document.documentElement).backgroundColor")=='rgba(0, 0, 0, 0)'
  assert await pg.evaluate("getComputedStyle(document.querySelector('.eglobe')).backgroundColor")=='rgba(0, 0, 0, 0)'
  await pg.evaluate('id=>earthState(id,"moving",null)',token)
  await pg.wait_for_timeout(90);assert await vis()=='hidden'
  await pg.evaluate('id=>{earthState(id,"settle",null);earthState(id,"view",[393,577,false,"current/wind/isobaric/500hPa/orthographic=65.24,28.06,1400/loc=69.746,25.122"])}',token)
  await pg.wait_for_timeout(850);assert await vis()=='visible'
  await press('in')
  t,p2,re=await simulate()
  assert p2=='current/wind/isobaric/500hPa/orthographic=65.24,28.06,2170'
  await pg.evaluate('id=>earthState(id,"view",[393,577,true,"current/wind/surface/level/orthographic=69.23,25.52,2279"])',token)
  await pg.wait_for_timeout(320);assert await vis()=='hidden'
  await pg.evaluate('id=>earthState(id,"view",[393,577,false,"current/wind/surface/level/winkel3=65.24,28.06,1400"])',token)
  await pg.wait_for_timeout(330);assert await vis()=='hidden'
  assert 'paused' in await pg.inner_text('.epoint')
  await press('reset');assert (await simulate())==[token,path,True]
  print('PASS bridge simulation, drag, layers and zoom, open menu, unsupported projection and reset')
  await press('guide');await pg.wait_for_timeout(120)
  assert await pg.evaluate('frameLog.at(-1)[6]')
  await pg.click('[data-cmd=external]')
  assert await pg.evaluate('window.externalHash')==path
  assert not await pg.evaluate('frameLog.at(-1)[6]')
  await pg.click('#choose')
  await pg.fill('#query','-33.86785,151.20732');await pg.press('#query','Enter')
  await pg.wait_for_timeout(160)
  t,p2,_=await simulate()
  assert token!=t and '151.21,-33.87' in p2 and await pg.is_visible('#earth')
  await pg.evaluate('id=>earthState(id,"error",null)',token)
  assert await pg.evaluate("!document.querySelector('.eglobe').classList.contains('ebase')")
  await pg.click('#choose');await pg.click('#gps')
  await pg.wait_for_timeout(120)
  t,p2,_=await simulate()
  assert p2==path and 'My location' in await pg.inner_text('#choose')
  await pg.evaluate('id=>earthState(id,"error",null)',t)
  await ready()
  assert 'Retry' in await pg.inner_text('.epoint')
  await press('retry');assert (await simulate())==[t,path,True]
  await pg.evaluate('goBack()')
  assert await pg.is_visible('#now')
  assert await pg.evaluate('typeof earthState')=='undefined'
  assert not err,err
  print('PASS browser link, search and simulated GPS, stale event rejection, offline recovery, back and cleanup')
  await b.close()
asyncio.run(main())

