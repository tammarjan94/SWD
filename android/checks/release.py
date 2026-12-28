"""Check the signed app against TMD 2.6 and the reviewed source tree.
Usage: python3 checks/release.py reference.apk candidate.apk
Use SDK_DIR or BT to set the path to a compatible Android build tools installation.
"""
from pathlib import Path
from subprocess import check_output,run
import hashlib,os,re,sys,zipfile
root=Path(__file__).resolve().parents[1]
bt=Path(os.environ.get("BT",Path(os.environ.get("SDK_DIR",root/".android"))/"android-14"))
engine="39e0a3267a7bfa299d6541f758b3c4f543a8c6fbdaafc64e79cd15ce27b20b3a"
cert="f1280960e7c9f0c27beebb91fe2ce7eb91364e65668eb9461a382e760aaae856"
def read(command,*args):
    return check_output([str(bt/command),*args],text=True)
def require(ok,why):
    if not ok:raise SystemExit(why)
def inspect(apk,code,name):
    info=read("aapt","dump","badging",apk)
    require(info.startswith(f"package: name='pk.tmd.weather' versionCode='{code}' versionName='{name}'"),"App identity mismatch")
    require("application-label:'TMD'" in info,"Unexpected label")
    digest=read("apksigner","verify","--verbose","--print-certs",apk)
    require("Number of signers: 1" in digest and "Signer #1 certificate SHA-256 digest: "+cert in digest,"Wrong certificate")
    run([bt/"zipalign","-c","4",apk],check=True)
    with zipfile.ZipFile(apk) as z:
        require(z.testzip() is None and len(z.namelist())==len(set(z.namelist())),"Damaged APK")
        require(all(not re.search(r"(?i)(?:\.p12|unlock|keystore|\.jks|\.pem|^owner/)",s) for s in z.namelist()),"Unexpected signing file")
        require(hashlib.sha256(z.read("assets/engine.js")).hexdigest()==engine,"5.6 changed")
        print("PASS",name,"package, label, version, single signer, alignment and engine")
        return {s:z.read(s) for s in z.namelist() if s.startswith("assets/")}
if __name__=="__main__":
    a=inspect(sys.argv[1],8,"2.6")
    b=inspect(sys.argv[2],9,"2.7")
    require(all(a[x]==b[x] for x in ["assets/engine.js","assets/weather.js"]),"Forecast pipeline changed")
    require(b=={"assets/"+p.name:p.read_bytes() for p in (root/"app/assets").iterdir()},"Packaged assets mismatch")
    print("PASS forecast loader and engine are byte-identical to 2.6")
    print("PASS all packaged assets match source")
    print("APK SHA-256",hashlib.sha256(Path(sys.argv[2]).read_bytes()).hexdigest())
