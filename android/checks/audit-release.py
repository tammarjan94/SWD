"""Run before building. Checks the old signed, previously reviewed APK's asset inventory."""
from pathlib import Path
from zipfile import ZipFile
import hashlib,sys,subprocess
R=Path(__file__).resolve().parents[1];A=R/'app/assets'
with ZipFile(sys.argv[1]) as old:
 files={x[7:]:old.read(x) for x in old.namelist() if x.startswith('assets/') and not x.endswith('/')}
 changed={n for n in files if files[n]!=(A/n).read_bytes()}
 new={f.name for f in A.iterdir()}-set(files)
 assert changed=={'seasondata.js','main.js','panels.js','season.js','rainfall.js','rainaudit.json','skill.json'},changed
 assert new=={'monsoon.json'},new
 for name in ['engine.js','weather.js']:
  print('PASS unchanged',name,hashlib.sha256(files[name]).hexdigest())
 assert not any(token in (A/'rainfall.js').read_text() for token in ['fetch(','Device.','XMLHttpRequest','eval(','localStorage','engine.js','liveClassic'])
 print('Reviewed changes',sorted(changed),sorted(new))
 print('PASS other',len(files)-len(changed),'assets, including weather feeds, global data, daily and weekly models, unchanged.')
