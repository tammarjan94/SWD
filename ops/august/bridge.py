"""Local-only adapter around the unmodified Recovery13 refusal/evidence service.

No upload, branch write, credential, scientific grant or operational prediction executor.
Run with Python 3.12 and assertions enabled. Use a persistent private POSIX volume.
"""
from pathlib import Path
import argparse, datetime as dt, hashlib, importlib, json, os, re, shutil, subprocess, sys, tempfile, zipfile

REPO=Path(__file__).resolve().parents[2]
SEED=REPO/'web/public/august-status.json'
R13_SHA='3676e2f6229eac1596ca840b6260a447b15fe703f5cf32e67cb4a50b55224d1e'
MANIFEST_SHA='bdce0c022984e15e469f50386d88f2443da4a4babbfd3e6f3f21c2dbfb638a89'
UTC=dt.timezone.utc

def digest(path):
    with path.open('rb') as stream: return hashlib.file_digest(stream,'sha256').hexdigest()

def outside(path,*roots):
    p=path.resolve()
    if any(p.is_relative_to(r.resolve()) or r.resolve().is_relative_to(p) for r in roots):
        raise ValueError('PRIVATE_PATH_REQUIRED')
    return p

def check_runtime(runtime):
    root=runtime.resolve()
    manifest=root/'SHA256SUMS'
    if digest(manifest)!=MANIFEST_SHA: raise ValueError('RECOVERY13_MANIFEST_CHANGED')
    for line in manifest.read_text().splitlines():
        expected,name=line.split('  ',1); p=root/name
        if not p.resolve().is_relative_to(root) or p.is_symlink() or not p.is_file() or digest(p)!=expected:
            raise ValueError('RECOVERY13_FILE_CHANGED:'+name)
    # No grant or backup can be introduced through this integration.
    policy=json.loads((root/'registry/automatic.json').read_text())
    if policy['operational_qualified'] is not False or policy['approved_backups']!={}:
        raise ValueError('SCIENTIFIC_GATE')
    return root

def install(archive,dest):
    dest=outside(dest,REPO)
    if dest.exists(): raise FileExistsError('RUNTIME_EXISTS')
    if digest(archive)!=R13_SHA: raise ValueError('RECOVERY13_ZIP_CHANGED')
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent,prefix='.august-install-') as temp:
        t=Path(temp)
        with zipfile.ZipFile(archive) as bundle:
            for name in bundle.namelist():
                if not (t/name).resolve().is_relative_to(t) or not name.startswith('Recovery13/'):
                    raise ValueError('UNSAFE_ZIP')
            bundle.extractall(t)
        root=check_runtime(t/'Recovery13')
        subprocess.run([sys.executable,'-B',str(root/'verify.py')],cwd=root,check=True)
        if dest.exists(): raise FileExistsError('RUNTIME_EXISTS')
        root.rename(dest)

def load_runtime(runtime):
    root=check_runtime(runtime)
    sys.path.insert(0,str(root/'code'))
    service=importlib.import_module('service')
    if Path(service.__file__).resolve()!=root/'code/service.py' or service.RELEASE or service.ALLOWED:
        raise ValueError('SCIENTIFIC_GATE')
    return service

def blank_feed():
    data=json.loads(SEED.read_text())
    if data['qualified'] is not False or data['mode']!='RESEARCH_LOCKED' or data['records']!=[]:
        raise ValueError('INTEGRATION_SEED_CHANGED')
    return data

def project(service,home,clock):
    """Read the verified archive. Ignore the SIMULATION namespace entirely."""
    data=blank_feed()
    for p in sorted((home/'EVIDENCE_ONLY').glob('*.json')):
        z=service.verify_issue(home,p)
        if (z['mode']!='EVIDENCE_ONLY' or z['public'] is not False or
            z['status']!='WITHHELD' or z['mm'] is not None or z['A3'] is not None or
            z['backup_activated'] is not False or service.parse(z['recorded'])>clock or
            p.name!=f"{z['year']}-05-01.json" or z['year']<2027):
            raise ValueError('NON_REAL_OR_INVALID_ARCHIVE')
        data['records'].append(dict(year=z['year'],mode=z['mode'],status=z['status'],
            mm=None,A3=None,public=False,backup_activated=False,cutoff=z['exclusive'],
            issue_pk=z['issue_pk'],recorded=z['recorded'],reasons=z['reasons'],missing=z['missing'],
            record_sha256=service.get(p)['record_sha256'],code_sha256=z['code_sha256'],
            input_manifest_sha256=z['input_manifest_sha256']))
    return data

def snapshot(service,home,clock,year):
    """Export a new immutable review snapshot beside the private store.
    Never modify checked-in assets or publish. Require archive continuity.
    """
    with service.lock(home):
        data=project(service,home,clock)
        years=[x['year'] for x in data['records']]
        if year not in years: raise ValueError('ISSUE_MISSING')
        if any(y>year for y in years): raise ValueError('EARLIER_SNAPSHOT_REQUEST')
        folder=service.confined(home,'review')
        for p in sorted(folder.glob('*.json')):
            old=service.get(p)
            before=old['records']
            if old!={**blank_feed(),'records':before} or before!=data['records'][:len(before)]:
                raise ValueError('ARCHIVE_CONTINUITY_LOST')
        body=service.encode(data)
        dest=service.confined(home,f'review/{year}-05-01.json')
        try: service.seal(dest,body)
        except FileExistsError:
            if dest.read_bytes()!=body: raise ValueError('SNAPSHOT_CHANGED')
        return dest

def tick(service,home):
    """Use the real clock; sealed issues are replay-verified, never rewritten."""
    when=service.now(); year=when.year
    existing=service.archive_path(home,year,'EVIDENCE_ONLY')
    if when>=service.cut(year) and existing.exists():
        service.verify_issue(home,existing)
        result={'action':'ALREADY_SEALED','status':'WITHHELD','mm':None,'A3':None,'record':str(existing)}
    else:
        try: result=service.schedule(home)
        except FileExistsError:
            # Another process may have completed a close while this job waited for its lock.
            service.verify_issue(home,existing)
            result={'action':'ALREADY_SEALED','status':'WITHHELD','mm':None,'A3':None,'record':str(existing)}
    if result['action'] in ('CLOSE','ALREADY_SEALED'):
        result['review_snapshot']=str(snapshot(service,home,service.now(),year))
    return result

def monitor(service,home):
    t=service.now(); y=t.year
    if t<service.cut(y)+dt.timedelta(hours=12): return {'action':'MONITOR','status':'NOT_DUE'}
    p=service.archive_path(home,y,'EVIDENCE_ONLY')
    if not p.exists(): return {'action':'MONITOR','status':'ARCHIVE_MISSING'}
    service.verify_issue(home,p)
    return {'action':'MONITOR','status':'SEALED_WITHHELD'}

def main():
    if not __debug__: raise RuntimeError('Run without -O')
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('action',choices=['install','plan','tick','monitor','snapshot'])
    p.add_argument('--runtime',type=Path,required=True)
    p.add_argument('--archive',type=Path,help='Exact original Recovery13 ZIP for install')
    p.add_argument('--store',type=Path,help='Persistent private root outside SWD and runtime')
    p.add_argument('--year',type=int,help='Snapshot existing sealed year only')
    a=p.parse_args()
    try:
        root=outside(a.runtime,REPO)
        if a.action=='install':
            if a.archive is None: p.error('--archive required')
            install(a.archive,root); print('PASS: original runtime installed and verified'); return 0
        service=load_runtime(root)
        if a.store is None: p.error('--store required')
        home=outside(a.store,REPO,root)
        if a.action=='plan':
            out={'action':service.due(service.now()),'status':'RESEARCH_LOCKED','qualified':False,
                 'mm':None,'A3':None,'public':False}
        elif a.action=='tick': out=tick(service,home)
        elif a.action=='monitor': out=monitor(service,home)
        else:
            if a.year is None: p.error('--year required')
            out={'action':'LOCAL_SNAPSHOT','path':str(snapshot(service,home,service.now(),a.year)),
                 'public':False,'status':'WITHHELD'}
        print(json.dumps(out,indent=2))
        return 2 if out.get('status')=='ARCHIVE_MISSING' else 0
    except Exception as e:
        print(json.dumps({'status':'WITHHELD','mm':None,'A3':None,'public':False,
                          'reason':type(e).__name__,'detail':str(e)}))
        return 2

if __name__=='__main__': sys.exit(main())
