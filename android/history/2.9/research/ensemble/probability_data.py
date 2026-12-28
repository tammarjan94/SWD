"""Extract CPC NMME monthly probabilities for the forecast immediately after each issue.
Use validated HTTP byte ranges from classic NetCDF files to avoid downloading global grids.
"""
import calendar,concurrent.futures,hashlib,json,subprocess,sys,re,time,datetime
from pathlib import Path
import numpy as np
from scipy.io import netcdf_file
here=Path(__file__).resolve().parent
sites=json.loads((here/'../../app/assets/sites.json').read_text())
def sample(a,partial=False):
    out={}
    for site in sites:
        x=site['lon'];y=90-site['lat'];r=int(y);c=int(x);dx=x-c;dy=y-r
        b=a[r:r+2,c:c+2].astype(float)
        if partial and not np.isfinite(b).all():
            w=np.array([[(1-dy)*(1-dx),(1-dy)*dx],[dy*(1-dx),dy*dx]])
            mask=np.isfinite(b)
            out[site['site']]=float((b[mask]*w[mask]).sum()/w[mask].sum()) if w[mask].sum()>0 else None
            continue
        assert np.isfinite(b).all() and (abs(b)<10000).all()
        out[site['site']]=float((1-dy)*((1-dx)*b[0,0]+dx*b[0,1])+dy*((1-dx)*b[1,0]+dx*b[1,1]))
    return out
def getranges(url,ranges):
    q=','.join(f'{a}-{b}' for a,b in ranges)
    raw=subprocess.run(['curl','--max-time','45','-fsSL','-r',q,'-D','-',url],capture_output=True,check=True).stdout
    if b'Content-Range:' not in raw and b'content-range:' not in raw.lower():
        raise ValueError('Source did not honor ranges')
    pieces={}
    for m in re.finditer(rb'(?i)content-range: *bytes (\d+)-(\d+)/(\d+)',raw):
        a,b,N=map(int,m.groups())
        offset=raw.index(b'\r\n\r\n',m.end())+4
        pieces[a,b]=raw[offset:offset+b+1-a]
        assert len(pieces[a,b])==b+1-a
    assert set(ranges)==set(pieces),(len(pieces),len(ranges))
    return N,pieces
def fetch(cache,year,m):
    key=f'{year}{m:02d}'
    root='https://ftp.cpc.ncep.noaa.gov/NMME/prob/'
    url=root+(f'historical/{m:02d}0100/ENSMEAN.' if year<2019 or cache.name=='histcheck' else 'netcdf/')+f'prate.{key}.prob.mon.nc'
    datafile=cache/(key+'.nc')
    if not datafile.exists():
        stride=181*360*4
        ranges=[(0,8191)]+[(3360+(1+9*j)*stride+50*1440-512,3360+(1+9*j)*stride+70*1440+512) for j in range(3)]
        N,pieces=getranges(url,ranges)
        assert N<9000000
        with datafile.with_suffix('.part').open('wb') as f:
            f.truncate(N)
            for (a,b),piece in pieces.items(): f.seek(a);f.write(piece)
        datafile.with_suffix('.part').replace(datafile)
    with netcdf_file(datafile,'r',mmap=True) as d:
        v=d.variables;n=(year-1960)*12+m-1
        assert v['initial_time'][0]==n and (v['target'][:2]==[n,n+1]).all()
        assert np.array_equal(v['lon'][:],np.arange(360)) and np.array_equal(v['lat'][:],np.arange(90,-91,-1))
        creation=datetime.datetime.strptime(d.creation_date.decode().strip(),'%a %b %d %H:%M:%S %Y')
        out={'source':url,'issue':f'{year}-{m:02d}','created':creation.isoformat(),'prob':{}}
        data=[];h=hashlib.sha256()
        for j,k in enumerate(['below','norm','above']):
            p=v['prob_'+k]
            assert p.shape==(9,181,360)
            start=p.data.ctypes.data-d._mm_buf.ctypes.data+181*360*4
            assert abs(start-(3360+(1+9*(2-j))*181*360*4))<=512
            field=p[1].copy()
            h.update(field[52:69,56:80].tobytes())
            assert np.nanmin(field[52:69,56:80])>=0
            data.append(sample(field,True))
            del p
        del v
        out['sha256_region']=h.hexdigest()
        for site in data[0]:
            if any(f[site] is None for f in data):
                assert all(f[site] is None for f in data)
                out['prob'][site]=None
                continue
            a=np.array([f[site] for f in data])
            if abs(a.sum()-100)<.01:a/=100
            assert abs(a.sum()-1)<.001 and a.min()>=0,a
            out['prob'][site]=(a/a.sum()).tolist()
    return out
def main(cache):
    cache.mkdir(exist_ok=True,parents=True)
    def work(pair):
        for attempt in range(2):
            try: return fetch(cache,*pair)
            except Exception as e:
                if attempt: print('ERROR',pair,repr(e)[:160],flush=True)
                time.sleep(1)
    keys=[(y,m) for y in range(1982,2027) for m in range(5,9)]
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        rows=list(ex.map(work,keys))
    print('CPC probability fields',sum(x is not None for x in rows),'of',len(keys))
    out={f'{y}-{m+1:02d}':row for (y,m),row in zip(keys,rows) if row}
    (cache/'sample.json').write_text(json.dumps(out,separators=(',',':'),allow_nan=False))
    if len(out)==len(keys):(here/'probabilities.json').write_text((cache/'sample.json').read_text())
if __name__=='__main__':main(Path(sys.argv[1]))
