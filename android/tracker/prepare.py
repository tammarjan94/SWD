from datetime import datetime,timedelta,timezone
from pathlib import Path
import sys,hashlib
from PIL import Image
from download import url
import numpy as np
d=Path(sys.argv[1])
root=Path(__file__).parent
out=Path('out/replays');out.mkdir(parents=True,exist_ok=True)
with (root/'sources.csv').open('w') as src:
 print('window,utc,png_sha256,url',file=src)
 for n,start in enumerate((root/'windows.txt').read_text().splitlines()+(root/'extra.txt').read_text().splitlines()):
  with (out/(str(n)+'.bin')).open('wb') as file:
   for j in range(34):
    t=datetime.fromisoformat(start).replace(tzinfo=timezone.utc)+timedelta(minutes=j*15)
    f=d/t.strftime('%Y%m%dT%H%M.png')
    if not f.exists():
     print(f'{n},{t.isoformat()},MISSING,"{url(t)}"',file=src)
     file.write((-int(t.timestamp())*1000).to_bytes(8,'big',signed=True))
     continue
    a=np.asarray(Image.open(f).convert('RGBA'),dtype=np.int32)
    assert a.shape==(161,161,4)
    values=np.where(a[:,:,3]<90,0,1+(510-a[:,:,0]-a[:,:,1])//70).astype('uint8')
    file.write((int(t.timestamp())*1000).to_bytes(8,'big'));file.write(values.tobytes())
    print(f'{n},{t.isoformat()},{hashlib.sha256(f.read_bytes()).hexdigest()},"{url(t)}"',file=src)
