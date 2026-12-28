"""Optional Linux x86-64 setup. Downloads pinned public build tools only when explicitly run."""
from pathlib import Path
import hashlib,shutil,subprocess,tempfile,urllib.request
out=Path(__file__).resolve().parents[1]/'.android'
out.mkdir(mode=0o700,exist_ok=True)
files=[
('tools.zip','https://dl.google.com/android/repository/build-tools_r34-linux.zip','e858c4b60069d0431051b225d384413b1643e1289b00a4825aed347f25bd510f'),
('platform.zip','https://dl.google.com/android/repository/platform-34-ext7_r03.zip','16fdb74c55e59ae3ef52def135aec713508467bd56d7dabcd8c9be31fa8b20f3'),
('ecj.jar','https://repo.maven.apache.org/maven2/org/eclipse/jdt/ecj/3.33.0/ecj-3.33.0.jar','f7686c4960cf70c2ebc5c500a73a8cfc04541b730c18f1c5c21329889b137f45')]
for filename,url,expected in files:
 p=out/filename
 if not p.exists():
  with tempfile.TemporaryDirectory(dir=out) as temp:
   f=Path(temp)/filename
   with urllib.request.urlopen(url,timeout=150) as r, f.open('wb') as fh:shutil.copyfileobj(r,fh)
   if hashlib.sha256(f.read_bytes()).hexdigest()!=expected:raise SystemExit('Unexpected checksum for '+filename)
   f.rename(p)
 if hashlib.sha256(p.read_bytes()).hexdigest()!=expected:raise SystemExit('Unexpected checksum for '+filename)
 if filename.endswith('.zip'):subprocess.run(['unzip','-qo',str(p),'-d',str(out)],check=True)
print('Verified',out)
