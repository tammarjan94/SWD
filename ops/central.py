"""Split only the calendar's Eastern group. Reuse the checked raster and forecast procedures."""
import sys, json, zipfile, tempfile, gzip, shutil, calendar, csv
from pathlib import Path
import numpy as np
from scipy.io import netcdf_file
import netCDF4 as nc
from rasterio import features,Affine
import shapely as sh
from fetch import a as A, manifest, digest
OUT=Path(__file__).parent
sys.path.insert(0,str(A))
from geometry import zones,simplify
import model as M,brief as B
src=Path(sys.argv[1])
files=[]
for n,sha,url in manifest():
 p=src/n
 assert digest(p)==sha,p
 files.append(p)
print('Verified source hashes',len(files),flush=True)
d=json.loads(zipfile.ZipFile(src/'admin.zip').read('pak_admin3.geojson'))['features']
def group(ids):return sh.union_all([sh.make_valid(sh.geometry.shape(d[j-1]['geometry'])) for j in ids])
east=[117,118,135]
central=[134,136]
groups={2:east,1:[131,132,133],24:[115,119],4:zones['Sindh']['Upper Sindh'],25:[111,112,113,*range(120,126)],5:zones['Sindh']['Western Sindh'],26:central}
ids=[i for g in groups.values() for i in g]
assert sorted(ids)==[i for i,t in enumerate(d,1) if t['properties']['adm1_name']=='Sindh']
assert sorted(east+central)==zones['Sindh']['East Sindh']
labels=['Eastern Sindh','Southeastern Sindh','Lower Sindh','Upper Sindh','Coastal Sindh','Western Sindh','Central Sindh']
with (OUT/'districts.csv').open('w') as f:
 w=csv.writer(f);w.writerow(['Region','District','WFP identifier'])
 for label,g in zip(labels,groups.values()):
  for i in g:
   v=d[i-1]['properties'];w.writerow([label,v['adm3_name'],v['adm3_pcode']])
print('29 unique districts. Groups:',[(k,len(v))for k,v in groups.items()])
entries=[];polys=[]
for z,ii in enumerate([east,central]):
 geom=group(ii)
 pt=max((q for q in sh.get_parts(geom) if q.geom_type=='Polygon'),key=lambda q:q.area).representative_point()
 entries.append(dict(id=[2,26][z],centre=[round(pt.x,3),round(pt.y,3)],name=['Eastern Sindh','Central Sindh'][z],level='zone',parent=0,province='Sindh',districts=[d[i-1]['properties']['adm3_name'] for i in ii],map=simplify(geom)))
 polys.append((geom,z+1))
trans=Affine(.01,0,60,0,-.01,39)
mask=features.rasterize(polys,out_shape=(1650,1900),transform=trans,fill=0,dtype='uint8')
# Preserve overlap priority at the border of the existing regional groups.
orig=features.rasterize([(group(ii),i) for i,ii in enumerate([ix for groups in zones.values() for ix in groups.values()],1)],out_shape=mask.shape,transform=trans,fill=0,dtype='uint8')
mask[orig!=2]=0
assert (mask>0).sum()==(orig==2).sum()
rr,cc=np.where(mask)
y=39-.01*(rr+.5);x=60+.01*(cc+.5)
a=6371.0088**2*np.deg2rad(.01)*(np.sin(np.deg2rad(y+.005))-np.sin(np.deg2rad(y-.005)))
W={}
for k,idx,n in [('noaa',(90-np.rint(y)).astype(int)*360+np.rint(x).astype(int),181*360),('gpcc',(rr//25)*76+cc//25,66*76)]:
 w=np.stack([np.bincount(idx,weights=a*(mask[rr,cc]==z),minlength=n) for z in (1,2)])
 assert np.allclose(w.sum(0),np.load(A/'data/weights.npz')[k][2],rtol=0,atol=.00001)
 W[k]=w
for j,item in enumerate(entries):
 w=W['noaa'][j];item['weights']=[[int(i),float(w[i]/w.sum())] for i in np.where(w>0)[0]];item['km2']=round(w.sum())
def avg(field,k):
 v=field.ravel();w=W[k];ok=np.isfinite(v)&(abs(v)<15000)
 if k=='gpcc':ok&=v>=0
 mass=w[:,ok].sum(1);assert np.all(mass/w.sum(1)>.8)
 return (w[:,ok]@v[ok]/mass).round(7).tolist()
print('Reconstructed every original East NOAA and GPCC grid cell.',[(r['name'],r['districts'],r['km2']) for r in entries],flush=True)
data={'regions':entries,'history':{},'issue':{}}
for path in sorted(files):
 if not path.name.startswith('gpcc'):continue
 with tempfile.TemporaryDirectory() as f:
  n=Path(f)/'data.nc'
  with gzip.open(path,'rb') as z,n.open('wb') as b:shutil.copyfileobj(z,b,1048576)
  with nc.Dataset(n) as ds:
   dates=nc.num2date(ds['time'][:],ds['time'].units)
   assert np.allclose(ds['lat'][204:270],38.875-np.arange(66)*.25)and np.allclose(ds['lon'][960:1036],60.125+np.arange(76)*.25)
   for dt,row in zip(dates,ds['precip'][:,204:270,960:1036].astype(float).filled(np.nan)):
    key=dt.strftime('%Y-%m')
    assert key not in data['history']
    data['history'][key]=avg(row,'gpcc')
 print('Checked GPCC through',max(data['history']),flush=True)
for path in files:
 if path.suffix!='.nc':continue
 prefix,stamp=path.name.split('.ENSMEAN')[0].rsplit('.',1)
 name,var=prefix.rsplit('.',1)
 with netcdf_file(path,mmap=False)as ds:
  assert list(ds.variables['target'][1:9])==list(range((int(stamp[:4])+1-1960)*12,(int(stamp[:4])+1-1960)*12+8))
  for j in range(1,9):
   values=ds.variables['fcst'][j].astype(float)
   if var=='prate':values*=86400*calendar.monthrange(int(stamp[:4])+1,j)[1]
   item=data['issue'].setdefault(stamp,{}).setdefault(str(j),{'models':{}});am=avg(values,'noaa')
   if name=='NMME':item['r' if var=='prate' else 't']=am
   else:item['models'][name]=am
assert len(data['history'])==549 and len(data['issue'])==9
(OUT/'partition.json').write_text(json.dumps(data,separators=(',',':'),allow_nan=False))
