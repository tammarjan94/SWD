"""Independent rebuild in a temporary directory. Does not edit the supplied project."""
import sys,tempfile,shutil,zipfile,hashlib,subprocess,os
from pathlib import Path
D=Path(__file__).resolve().parent; P=D.parent
os.environ.update(OPENBLAS_NUM_THREADS='1',MKL_NUM_THREADS='1',OMP_NUM_THREADS='1',NUMEXPR_NUM_THREADS='1')
def digest(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def run(*args,cwd=P):
    subprocess.run([str(a) for a in args],cwd=cwd,check=True)
def main():
    if not __debug__:raise RuntimeError('Enable assertions')
    origin=D/'provenance/Sindh-R5.3-Handover.zip'
    assert digest(origin)=='2394df9738420cec53525436d339c705492960e7fc4fb4160f4ee3565a37b7b6'
    with tempfile.TemporaryDirectory() as tmp:
        work=Path(tmp)
        with zipfile.ZipFile(origin) as z:z.extractall(work)
        research=work/'Sindh-R5.3-Handover'
        run(sys.executable,'run.py',*(['--issue-only'] if '--quick' in sys.argv else []),cwd=research)
        destination=work/'region'
        destination.mkdir();(destination/'checks').mkdir()
        for f in ('calendar_data.py','freeze.py','split.json'):shutil.copy2(D/f,destination/f)
        shutil.copytree(P/'annual',work/'annual')
        saved=P/'app/assets'
        assets=work/'app/assets';assets.mkdir(parents=True)
        for f in ('annual.json','region.js','frozen.js'):shutil.copy2(saved/f,assets/f)
        run(sys.executable,'region/calendar_data.py',cwd=work)
        run(sys.executable,'region/freeze.py',research,cwd=work)
        # Check inference against both independently rebuilt inputs and the packaged inputs.
        for a in (saved,assets):
            run('node',D/'checks/replay.js',a)
            run('node',D/'checks/calendar.js',a)
        for f in ('frozen.json','verification.json','zones.json'):
            if digest(saved/f)!=digest(assets/f):
                raise ValueError(f+' differs. Use the reference dependency versions and single-threaded BLAS.')
        assert digest(destination/'checks/expect.json')==digest(D/'checks/expect.json')
        print('PASS original research digest, regenerated issue database, independent measurements, QA fixture and regional files.')
if __name__=='__main__':main()
