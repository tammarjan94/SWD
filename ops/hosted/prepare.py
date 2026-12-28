"""Create a disposable copy of the SWD hosted source without an account binding."""
from pathlib import Path
import sys,shutil,json,hashlib
here=Path(__file__).resolve().parent
root=here.parents[1]
def signature(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def prepare(dest,web,overlay):
    if dest.exists(): raise SystemExit('Use a new, empty destination path.')
    expected=json.loads((here/'release-files.json').read_text())
    paths={}
    for f,digest in expected.items():
        rel=Path(f)
        if rel.is_absolute() or '..' in rel.parts or rel.parts[0] in {'.openai','.git'}:
            raise SystemExit('Invalid release path')
        src=overlay/rel if (overlay/rel).is_file() else web/rel
        if not src.is_file() or src.is_symlink() or signature(src)!=digest:
            raise SystemExit('Release file mismatch at '+f)
        paths[rel]=src
    dest.mkdir(parents=True)
    for rel,src in paths.items():
        (dest/rel).parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src,dest/rel)
        if rel.suffix=='.sh': (dest/rel).chmod(0o755)
    assert not (dest/'public/bulletin.json').exists()
    print('Verified',len(paths),'release files. Production binding excluded.')
if __name__=='__main__':
    if len(sys.argv)!=2:raise SystemExit('Usage: python ops/hosted/prepare.py NEW_DIRECTORY')
    prepare(Path(sys.argv[1]).resolve(),root/'web',here/'web')
