"""Reconstruct Lower and Coastal Sindh with the existing area model. Keep 2.9.5 data intact."""
import sys,json,zipfile,hashlib,tempfile,gzip,shutil,calendar
from pathlib import Path
import numpy as np
from scipy.io import netcdf_file
import netCDF4 as nc
from rasterio import features,Affine
import shapely as sh
OUT=Path(__file__).resolve().parent
A=OUT.parent/'annual'
sys.path.insert(0,str(A))
from geometry import zones,simplify
import model as M
src=Path(sys.argv[1])
def check(path,digest):
 with open(path,'rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()==digest,path
check(src/'admin.zip','ae98370d142a166647e786f9c6011ce8ccabe210d8746cb0d23c2dfb1fc8d5ec')
d=json.loads(zipfile.ZipFile(src/'admin.zip').read('pak_admin3.geojson'))['features']
def group(ids):return sh.union_all([sh.make_valid(sh.geometry.shape(d[j-1]['geometry'])) for j in ids])
inland=[115,119]
coast=[i for i in zones['Sindh']['Lower Sindh'] if i not in inland]
entries=[];polys=[]
for z,ii in enumerate([inland,coast]):
 geom=group(ii)
 pt=max((q for q in sh.get_parts(geom) if q.geom_type=='Polygon'),key=lambda q:q.area).representative_point()
 entries.append(dict(id=24+z,centre=[round(pt.x,3),round(pt.y,3)],name=['Lower Sindh','Coastal Sindh'][z],level='zone',parent=0,province='Sindh',districts=[d[i-1]['properties']['adm3_name'] for i in ii],map=simplify(geom)))
 polys.append((geom,z+1))
trans=Affine(.01,0,60,0,-.01,39)
mask=features.rasterize(polys,out_shape=(1650,1900),transform=trans,fill=0,dtype='uint8')
# Preserve overlap priority at the border of the existing regional groups.
orig=features.rasterize([(group(ii),i) for i,ii in enumerate([ix for groups in zones.values() for ix in groups.values()],1)],out_shape=mask.shape,transform=trans,fill=0,dtype='uint8')
mask[orig!=3]=0
assert (mask>0).sum()==(orig==3).sum()
rr,cc=np.where(mask)
y=39-.01*(rr+.5);x=60+.01*(cc+.5)
a=6371.0088**2*np.deg2rad(.01)*(np.sin(np.deg2rad(y+.005))-np.sin(np.deg2rad(y-.005)))
W={}
for k,idx,n in [('noaa',(90-np.rint(y)).astype(int)*360+np.rint(x).astype(int),181*360),('gpcc',(rr//25)*76+cc//25,66*76)]:
 w=np.stack([np.bincount(idx,weights=a*(mask[rr,cc]==z),minlength=n) for z in (1,2)])
 assert np.allclose(w.sum(0),np.load(A/'data/weights.npz')[k][3],atol=.00001)
 W[k]=w
for j,item in enumerate(entries):
 w=W['noaa'][j];item['weights']=[[int(i),float(w[i]/w.sum())] for i in np.where(w>0)[0]];item['km2']=round(w.sum())
def avg(field,k):
 v=field.ravel();w=W[k];ok=np.isfinite(v)&(abs(v)<15000)
 if k=='gpcc':ok&=v>=0
 mass=w[:,ok].sum(1);assert np.all(mass/w.sum(1)>.8)
 return (w[:,ok]@v[ok]/mass).round(7).tolist()
def sources(k):
 for line in (A/'data'/(k+'.sha256')).read_text().splitlines():
  h,url=line.split();yield src/url.split('/')[-1],h
data={'regions':entries,'history':{},'issue':{}}
for path,sha in sorted(sources('GPCC')):
 y=int(path.name.split('_')[4])
 if y>=2025 or y==2011:continue
 print(path,flush=True);check(path,sha)
 with tempfile.TemporaryDirectory() as f:
  n=Path(f)/'data.nc'
  with gzip.open(path,'rb') as z,n.open('wb') as b:shutil.copyfileobj(z,b,1048576)
  with nc.Dataset(n) as ds:
   dates=nc.num2date(ds['time'][:],ds['time'].units)
   assert np.allclose(ds['lat'][204:270],38.875-np.arange(66)*.25)and np.allclose(ds['lon'][960:1036],60.125+np.arange(76)*.25)
   for dt,row in zip(dates,ds['precip'][:,204:270,960:1036].astype(float).filled(np.nan)):
    if dt.year<=2010 or dt.year in M.nearest(2027):
     key=dt.strftime('%Y-%m')
     data['history'][key]=avg(row,'gpcc')
for path,sha in sources('CPC'):
 if '202612' not in path.name or not ('prate' in path.name or 'tmp2m' in path.name):continue
 check(path,sha)
 name,var=path.name.split('.202612')[0].rsplit('.',1)
 with netcdf_file(path,mmap=False)as ds:
  assert list(ds.variables['target'][1:9])==list(range((2027-1960)*12,(2027-1960)*12+8))
  for j in range(1,9):
   values=ds.variables['fcst'][j].astype(float)
   if var=='prate':values*=86400*calendar.monthrange(2027,j)[1]
   item=data['issue'].setdefault(j,{'models':{}});am=avg(values,'noaa')
   if name=='NMME':item['r' if var=='prate' else 't']=am
   else:item['models'][name]=am
assert len(data['history'])==384
(OUT/'split.json').write_text(json.dumps(data,separators=(',',':'),allow_nan=False))
print('Region inputs verified',[(z['name'],z['km2'],z['districts'])for z in entries])
