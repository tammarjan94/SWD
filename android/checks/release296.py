"""Compare the official TMD baseline with the signed update. No signing keys are used."""
from pathlib import Path
import sys,os,subprocess,zipfile,hashlib,json,re,csv,io
bt=Path(os.environ.get('BT',''))
def tool(name,*params):
 return subprocess.check_output([str(bt/name),*params],text=True,stderr=subprocess.STDOUT)
def inspect(file,code,version):
 sign=tool('apksigner','verify','--print-certs','--verbose',file)
 fingerprint=re.search(r'certificate SHA-256 digest: ([a-fA-F0-9]+)',sign).group(1).lower()
 assert fingerprint=='f1280960e7c9f0c27beebb91fe2ce7eb91364e65668eb9461a382e760aaae856'
 package=tool('aapt','dump','badging',file)
 assert f"package: name='pk.tmd.weather' versionCode='{code}' versionName='{version}'" in package
 assert "launchable-activity: name='pk.tmd.weather.Main'" in package
 assert "sdkVersion:'26'"in package and "targetSdkVersion:'34'"in package
 print('PASS',version,'code',code,'pk.tmd.weather.Main','signer SHA-256',fingerprint)
 return tool('aapt','dump','permissions',file)
old,new=sys.argv[1:3]
assert inspect(old,9,'2.7')==inspect(new,15,'2.9.6')
tool('zipalign','-c','4',new)
print('PASS same launcher, permissions, SDK levels and signing identity. Zip alignment verified.')
with zipfile.ZipFile(old)as a,zipfile.ZipFile(new)as b:
 assert b.testzip()==None
 def files(z):return {s for s in z.namelist() if s.startswith(('assets/','res/')) and not s.endswith('/')}
 f=files(a);g=files(b);assert f<=g
 changed=sorted(k for k in f if b.read(k)!=a.read(k))
 assert changed==['assets/index.html','assets/main.js','assets/panels.js','assets/season.js'],changed
 assert sorted(g-f)==['assets/annual.csv','assets/annual.html','assets/annual.json','assets/cases.tsv','assets/frozen.js','assets/frozen.json','assets/region.css','assets/region.js','assets/verification.json','assets/zones.json']
 print('PASS retained',len(f),'existing APK assets and resources. Only the following existing assets changed.',', '.join(changed))
 for name in ['engine.js','weather.js','rainfall.js','outlook.js','seasondata.js']:
  print('UNCHANGED',name,hashlib.sha256(b.read('assets/'+name)).hexdigest())
 for k in Path('app/assets').glob('*'):
  if k.is_file():assert k.read_bytes()==b.read('assets/'+k.name),k
 book=json.loads(b.read('assets/annual.json'))
 assert len(book)==24 and sum(len(r['periods'])for r in book)==408
 assert len(list(csv.DictReader(io.StringIO(b.read('assets/annual.csv').decode()))))==408
 lines=b.read('assets/cases.tsv').decode().splitlines()
 assert int(lines[0])==len(lines)-1==7248 and all(len(s.split('\t'))==20 for s in lines[1:])
 assert all(not s.lower().endswith(('.p12','.jks','.keystore','.pfx','.key','.pem'))for s in b.namelist())
 print('PASS packaged assets match project, 408 outlooks, 7248 separate historical cases.')
print('APK SHA-256',hashlib.sha256(Path(new).read_bytes()).hexdigest())
