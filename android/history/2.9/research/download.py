"""Download fixed public forecast vintages. No validation rainfall is requested here."""
from concurrent.futures import ThreadPoolExecutor
import subprocess,sys
from pathlib import Path
root=Path(sys.argv[1]);root.mkdir(exist_ok=True,parents=True)
def fetch(row):
    url,filename=row
    path=root/filename
    if path.is_file():return
    temp=path.with_suffix('.part')
    r=subprocess.run(['curl','-fsSL','--max-time','60','--retry','2','--retry-delay','2',url,'-o',str(temp)],capture_output=True)
    if r.returncode or temp.stat().st_size<50000:
        print('Unavailable',filename,r.stderr.decode()[:150],flush=True)
        temp.unlink(missing_ok=True)
    else:temp.replace(path)
def sources():
    for y in range(2018,2027):
        yield f'https://www.ncei.noaa.gov/pub/data/cmb/ersst/v5/ascii/ersst.v5.{y}.asc', f'{y}.asc'
    for model,var in [('NMME','prate'),('NMME','tmp2m'),('CFSv2','prate')]:
        for y in range(2018,2027):
            for m in [5,6,7,8]:
                ym=f'{y}{m:02d}'
                file=f'{model}.{var}.{ym}.ENSMEAN.anom.nc'
                yield 'https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+ym+'0800/'+file,file
if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=4) as pool:list(pool.map(fetch,sources()))
