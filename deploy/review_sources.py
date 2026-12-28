"""Offline pre-publication review. Report flagged paths only, never credential contents."""
import io,os,re,subprocess,zipfile,collections
def git(*args):return subprocess.check_output(['git',*args])
risks=set(); counts=collections.Counter()
key=re.compile(rb'-----BEGIN (?:OPENSSH |EC |RSA |DSA |ENCRYPTED )?PRIVATE KEY-----|(?:gh[pousr]_[a-zA-Z0-9]{35,}|github_pat_[A-Za-z0-9_]{45,}|AKIA[A-Z0-9]{16}|AIza[0-9A-Za-z_-]{35}|sk-(?:proj-)?[A-Za-z0-9_-]{32,}|xox[baprs]-[0-9a-zA-Z-]{20,})')
def check(data,name,depth=0):
    counts['checked']+=1
    if re.search(r'(^|/)(\.env($|\.)|id_(rsa|ed25519)|credentials\.json|local\.properties|.*\.(key|jks|keystore|pfx|p12|pem|kdbx)$)',name,re.I):
        risks.add(('file',name))
    if key.search(data):risks.add(('credential',name))
    if name.endswith(('.py','.js','.ts','.txt','.md','.sh','.properties','.yaml','.yml','.env','.json','.toml','.java')) and re.search(rb'(?mi)^\s*(?:export\s+)?(?:NETLIFY_AUTH_TOKEN|GITHUB_TOKEN|GITHUB_PAT|TOKEN|API_KEY|STORE_PASSWORD|KEY_PASSWORD|PASSWORD)\s*=\s*["\x27]?[a-zA-Z0-9_.+/=-]{12,}',data):
        risks.add(('assignment',name))
    if b'@gmail.com' in data.lower():counts['gmail-address-files']+=1
    if depth<4 and data[:4]==b'PK\x03\x04':
        counts['archives']+=1
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                for f in z.infolist():
                    if f.is_dir():continue
                    if f.file_size>100_000_000 or f.flag_bits & 1:risks.add(('review',name));continue
                    check(z.read(f),name+'!'+f.filename,depth+1)
        except Exception:risks.add(('unreadable',name))
blobs=git('rev-list','--objects','--all').splitlines()
for line in blobs:
    sha,_,name=line.partition(b' ')
    if not name:continue
    raw=git('cat-file','-t',sha)
    if raw.strip()!=b'blob':continue
    counts['blobs']+=1
    check(git('cat-file','blob',sha),name.decode(errors='replace'))
emails=set(git('log','--all','--format=%ae%n%ce').splitlines())
counts['non-noreply-emails']=sum(b'noreply' not in x and not x.endswith(b'.local') for x in emails)
print('SWD-CHECK',dict(counts),'flagged entries',len(risks))
for kind,name in sorted(risks)[:20]:print('SWD-CHECK',kind,re.sub(r'[^A-Za-z0-9_/.!-]','_',name)[:125])
if risks:raise SystemExit(1)
