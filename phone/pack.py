"""Package only web resources for the SWD Android WebView."""
from pathlib import Path
from hashlib import sha256
import json,re,zipfile
root=Path(__file__).resolve().parents[1]
site=root/'.swd-build/site'
version=json.loads((site/'swd-release.json').read_text())['version']
assert re.fullmatch('[a-f0-9]{24}',version)
source={p.name:p.read_bytes() for p in site.iterdir() if p.is_file()
        and p.suffix in ('.js','.css','.png','.svg','.json','.html','.csv','.tsv')
        and p.name not in ('swd-android.json','swd-release.json','tmdsw.js','install.js','bulletin.json','bulletin-status.json')}
def patch(name,pattern,repl):
    result,n=re.subn(pattern,lambda m:repl,source[name].decode(),flags=re.S)
    if n!=1:raise ValueError(f'Expected one {pattern!r} in {name}, found {n}')
    source[name]=result.encode()
patch('index.html',r'<script defer src="install.js"></script>','<script defer src="phone.js"></script>')
patch('index.html',r'<link rel="manifest"[^>]+>','')
patch('index.html',r'<button class="apk" .*?</button>','')
patch('index.html',r'content="default-src', "content=\"frame-src 'none'; default-src")
patch('index.html',r"worker-src 'self'","worker-src 'none'")
patch('web.js',r" if\('serviceWorker' in navigator\)window.addEventListener.*?\.catch\(\(\)=>\{\}\)\);","")
patch('web.js',r' function download\(blob,name\)\{.*?\n \}'," function download(blob,name){window.SWDPhone.save(blob,name)}")
patch('web.js',r' const canNotify=.*?;\n'," const canNotify=()=>window.SWDPhone.permitted;\n")
patch('web.js',r' const openExternal=.*?;\n'," const openExternal=url=>window.SWDPhone.open(url);\n")
patch('web.js',r"  if\(n&&!canNotify\(\)\)\{.*?  \}\n  write\('alerts'", """  if(n&&!canNotify()&&!await window.SWDPhone.request()){
    toast('Allow notifications in Android settings to enable alerts.');n=0;
  }
  write('alerts'""")
patch('web.js',r"  const options=\{body,tag:.*?\n  try\{const reg=.*?\n","  window.SWDPhone.notify(kind,title,body);\n")
patch('web.js',r"  settings\(\)\{.*?\},\n  locate", "  settings(){window.SWDPhone.settings()},\n  locate")
patch('panels.js',r'   <button type="button" data-install-swd.*?</a>\n   <div class="tmd-share"',"""   <button type="button" class="phone-update" data-phone-update>
    <span class="phone-badge"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6M9 12l2 2 4-4"/></svg></span>
    <span><b>Automatic updates</b><small data-phone-status>Checking GitHub…</small></span>
    <span class="phone-check">Check</span></button>
   <div class="tmd-share\"""")
patch('panels.js',r'SWD \d+\.\d+\.\d+</span>','SWD 3.0.0</span>')
patch('panels.js',r'Alerts enabled for this browser session\.','Alerts enabled while SWD is active.')
patch('panels.js',r'Web alerts work.*?Data delays','Alerts run while SWD is open. Data delays')
patch('panels.js','Home screen shortcuts','Starting screen')
patch('panels.js',r'Choose a starting tab\..*?</p>','Choose the first screen to see when you open SWD.</p>')
patch('main.js',r"sheet\('SWD \d+\.\d+\.\d+'","sheet('SWD 3.0.0'")
patch('main.js',r"This browser stores","SWD stores")
patch('main.js',r"Browser alerts run while SWD is active\..*?</p>","SWD checks GitHub Pages for interface updates. Alerts work while the app is active.</p>")
patch('main.js',r"pin\?'Select Add to Home Screen.*?;return;","pin?'Starting screen saved.':'Could not save your preference.';return;")
patch('main.js','unavailable in this browser','unavailable on this device')
patch('web.js','allow location in your browser','allow location in Android settings')
patch('panels.js','Browser notification settings','Android notification settings')
source['web.css']+=b"""
.phone-update{display:flex;align-items:center;text-align:left;width:100%;gap:12px;background:var(--card);border:1px solid var(--line);color:var(--ink);padding:14px;margin:0 0 14px;border-radius:18px;font-size:15px}
.phone-update small{display:block;font-size:12px;color:var(--muted);margin-top:4px;font-weight:500;line-height:1.4}
.phone-badge,.phone-check{color:var(--accent);display:flex;align-items:center;justify-content:center}
.phone-badge{width:36px;height:36px;border-radius:50%;background:color-mix(in srgb,var(--accent) 12%,transparent);flex:none}
.phone-check{margin-left:auto;font-size:13px;font-weight:650}
"""
source['phone.js']=(root/'phone/phone.js').read_bytes()
assert 'https://tammarjan94.github.io/SWD/' in source['web.js'].decode()
assert not any(b'chatgpt.site' in s for s in source.values())
assert sum(map(len,source.values()))<30*1024*1024
tmp=site/'swd-android.tmp'
with zipfile.ZipFile(tmp,'w') as out:
    for name,data in sorted(source.items()):
        assert len(data)<=6*1024*1024 and re.fullmatch(r'[a-zA-Z0-9_-]+\.[a-z]+',name),name
        out.writestr(zipfile.ZipInfo(name),data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=7)
payload=tmp.read_bytes()
digest=sha256(payload).hexdigest()
tmp.replace(site/('swd-'+digest+'.zip'))
manifest=dict(schema=1,version=version,sha256=digest,bytes=len(payload))
(site/'swd-android.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n')
print('SWD Android web release',version,digest,len(source),'files',len(payload),'bytes')
