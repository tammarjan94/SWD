"""Compare an exported TMD Lab month with the final CHIRPS v3 and GPCP grids."""
import argparse,calendar,csv,hashlib,json,math,subprocess
from datetime import date
from pathlib import Path
import netCDF4,numpy as np,rasterio

base=Path(__file__).resolve().parents[1]
sites={p['site']:p for p in json.loads((base/'app/assets/sites.json').read_text())}
with (base/'research/tmd27.csv').open() as f:
    ref={(int(x['site']),x['target'][-2:]):x for x in csv.DictReader(f)}
names={'27':'main','28':'trial','29':'v29'}
def valid(q,message):
    if not q:raise ValueError(message)
def label(x,cuts):return 0 if x<cuts[0] else 2 if x>cuts[1] else 1
def load(path):
    with path.open(encoding='utf-8-sig',newline='') as f:
        reader=csv.DictReader(f);rows=list(reader)
        versions=list(names) if 'v29_mm' in (reader.fieldnames or []) else ['27','28']
        expected=['issued_pkt','target','site','low','high']+[names[k]+'_'+q for k in versions for q in ['below','near','above','mm']]+['era5_mm']
        valid(reader.fieldnames==expected,'Use the unmodified 2.8 or 2.9 CSV header.')
    valid(len(rows)==18 and {int(r['site']) for r in rows}==sites.keys(),'Need all 18 locations exactly once.')
    when=rows[0]['target'];day=rows[0]['issued_pkt']
    first=date.fromisoformat(when+'-01');issue=date.fromisoformat(day)
    y,m=first.year,first.month
    valid(when==first.strftime('%Y-%m') and day==issue.isoformat() and 6<=m<=9 and (issue.year,issue.month)==(y,m-1),
          'Expected a May–August issue for the next month.')
    for r in rows:
        valid(r['target']==when and r['issued_pkt']==day and None not in r and None not in r.values(),'Mixed issues or malformed row.')
        p=sites[int(r['site'])];cuts=np.quantile(p['history']['p'][m-1:360:12],[1/3,2/3])
        valid(np.allclose(cuts,[float(r[q]) for q in ['low','high']],rtol=0,atol=1e-7),'Incorrect local thresholds.')
        for k in versions:
            v=[float(r[names[k]+'_'+q]) for q in ['below','near','above']]
            valid(all(0<=a<=1 for a in v) and abs(sum(v)-1)<1e-7,'Invalid probability.')
            valid(0<=float(r[names[k]+'_mm'])<100000,'Invalid rainfall estimate.')
        if r['era5_mm']:valid(0<=float(r['era5_mm'])<100000,'Invalid ERA5 total.')
    return rows,versions,y,m
def download(url,path):
    if path.exists():return
    path.parent.mkdir(exist_ok=True,parents=True)
    part=path.with_suffix(path.suffix+'.part')
    subprocess.run(['curl','-fsSL','--max-time','180','--retry','2',url,'-o',str(part)],check=True)
    part.replace(path)
def compute(path,folder,fetch=False):
    rows,versions,y,m=load(path)
    when=rows[0]['target']
    ch=folder/f'chirps-v3.0.{y}.{m:02d}.cog';gpcp=folder/'gpcp.nc'
    if fetch:
        download('https://data.chc.ucsb.edu/products/CHIRPS/v3.0/monthly/global/cogs/'+ch.name,ch)
        download('https://downloads.psl.noaa.gov/Datasets/gpcp/precip.mon.mean.nc',gpcp)
    with rasterio.open(ch) as src:
        valid(src.crs.to_epsg()==4326 and np.allclose(src.res,[.05,.05]),'Unexpected CHIRPS grid.')
        samples=src.sample([(s['lon'],s['lat']) for s in sites.values()],masked=True)
        values={i:float(s[0]) for i,s in zip(sites,samples,strict=True)}
    result=[]
    with netCDF4.Dataset(gpcp) as ds:
        time=ds['time'];dates=[d.strftime('%Y-%m') for d in netCDF4.num2date(time[:],time.units)]
        valid(dates.count(when)==1,'GPCP month missing or duplicated. Retry with a current archive.')
        valid(ds['precip'].units=='mm/day','Unexpected GPCP units.')
        lat,lon=ds['lat'][:],ds['lon'][:]
        valid(np.allclose(np.abs(np.diff(lat)),2.5) and np.allclose(np.abs(np.diff(lon)),2.5),'Unexpected GPCP grid.')
        for r in rows:
            i=int(r['site']);p=sites[i];q=ref[i,when[-2:]]
            series=ds['precip'][:,np.argmin(abs(lat-p['lat'])),np.argmin(abs(lon-p['lon']))]
            def total(year):
                a=float(series[dates.index(f'{year}-{m:02d}')])*calendar.monthrange(year,m)[1]
                valid(0<=a<10000,'Missing GPCP value.')
                return a
            gc=np.quantile([total(j) for j in range(1981,2011)],[1/3,2/3])
            valid(np.allclose(gc,[float(q[k]) for k in ['gpcp_low','gpcp_high']],rtol=0,atol=.002),'GPCP climatology changed. Review separately.')
            cc=[float(q['ch_low']),float(q['ch_high'])]
            c,g=values[i],total(y);valid(0<=c<10000,'Missing CHIRPS value.')
            out=dict(issued_pkt=r['issued_pkt'],target=when,site=i,place=q['place'],region=q['region'],
                     era5_mm=r['era5_mm'],obs=label(float(r['era5_mm']),[float(r['low']),float(r['high'])]) if r['era5_mm'] else '',
                     ch_mm=c,ch=label(c,cc),gpcp_mm=g,gpcp=label(g,gc))
            for k in versions:
                v=[float(r[names[k]+'_'+q]) for q in ['below','near','above']]
                pred=v.index(max(v));out['call'+k]=pred
                for field in ['obs','ch','gpcp']:out[field+'_hit'+k]=int(pred==out[field]) if out[field]!='' else ''
            result.append(out)
    return result,versions,[path,ch,gpcp]
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('batch',type=Path);parser.add_argument('grids',type=Path)
    parser.add_argument('output',type=Path);parser.add_argument('--download',action='store_true')
    a=parser.parse_args()
    rows,versions,inputs=compute(a.batch,a.grids,a.download)
    with a.output.open('x',newline='') as f:
        w=csv.DictWriter(f,fieldnames=rows[0]);w.writeheader();w.writerows(rows)
    print('Reported versions',versions,'for',rows[0]['target'])
    for source in ['obs','ch','gpcp']:
        complete=[r for r in rows if r[source]!='']
        print(source,'n',len(complete),'hits',[sum(x[source+'_hit'+k] for x in complete) for k in versions])
    print('ERA5 totals come from the supplied CSV. This check cannot authenticate a forecast or its issue time.')
    for path in inputs:print(hashlib.sha256(path.read_bytes()).hexdigest(),path.name)
if __name__=='__main__':main()
