"""Last gate for both builds. No signing credentials are read."""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
import json
r=Path(__file__).resolve().parents[1]
assets=r/'android/app/assets'
for apk in (r/'android/out').glob('*.apk'):
 with ZipFile(apk)as z:
  assert z.testzip() is None
  for f in assets.iterdir():
   assert z.read('assets/'+f.name)==f.read_bytes()
 print('PASS',apk.name,'all assets identical, SHA-256',sha256(apk.read_bytes()).hexdigest())
for f in (r/'web/public').iterdir():
 assert f.read_bytes()==(r/'web/dist/client'/f.name).read_bytes(),f.name
print('PASS all',len(list((r/'web/public').iterdir())),'public assets match production build.')
for n in ['apk-ui','web-ui']:
 log=(r/'evidence'/(n+'.log')).read_text()
 assert log.count('PASS')==5 and 'FAIL' not in log and 'Error' not in log
for n in ['rollover','feed','rebuild','worker','regression','overall']:
 log=(r/'evidence'/(n+'.log')).read_text()
 assert 'PASS' in log and 'Traceback' not in log and 'FAIL' not in log
assert sha256((assets/'qr.png').read_bytes()).hexdigest()=='398241ea51764a7d023e44a6c3421f26c71b416f3568009c75c57d47ac627aef'
if (r/'.swd-build/site/TMD-QR.png').exists():
 assert (r/'.swd-build/site/TMD-QR.png').read_bytes()==(assets/'qr.png').read_bytes()
assert sha256((r/'web/public/TMD-2.9.6.apk').read_bytes()).hexdigest()=='27d9d67ba2d8a0f09b287ffdf75cce20f80b599f5b36467f7567a0a12dc74f8b'
print('PASS QR bytes and previous official download.')
assert (r/'web/public/bulletin.json').read_bytes()==(assets/'issued.json').read_bytes()
v=json.loads((assets/'issued.json').read_text())['records']
assert len(v)==1 and v[0]['m']==1 and v[0]['kind']=='month'
print('PASS current issue feed contains only the January update from 7 December 2026. No fabricated future issue.')
