"""WFP Pakistan COD-AB (HDX) September 2024 edition. TMD custom district groupings.
The one-based ordinals below refer exclusively to the checked source snapshot.
"""
import hashlib,json,sys,zipfile
from pathlib import Path
import numpy as np
import shapely as sh
from rasterio import features,Affine
def seq(a,b):return list(range(a,b+1))
zones={
 'Sindh':{
 'Southeast Sindh':[131,132,133],
 'East Sindh':[117,118,134,135,136],
 'Lower Sindh':[111,112,113,115,119]+seq(120,125),
 'Upper Sindh':[126,128,130,137,138,139],
 'Western Sindh':[114,116,127,129]},
 'Punjab':{
 'North Punjab · Potohar':seq(99,103),
 'Northeast Punjab':seq(85,90),
 'Central & East Punjab':seq(81,84)+seq(91,94)+seq(104,106),
 'South Punjab':seq(74,76)+seq(95,98),
 'Western Punjab':seq(77,80)+seq(107,110)},
 'KPK':{
 'Northern KPK · Malakand':seq(58,66),
 'Eastern KPK · Hazara':seq(45,52),
 'Central KPK':seq(67,73),
 'Western KPK':seq(53,57)+[40,42,44],
 'Southern KPK':[38,39,41,43]},
 'Balochistan':{
 'North Balochistan':seq(17,20)+[26,29]+seq(30,32)+[34,35,36],
 'East Balochistan':seq(11,16)+[25,27,28,33],
 'Central Balochistan':[2,3,6,7],
 'Western Balochistan':seq(21,24),
 'Makran & southern coast':[1,4,5,8,9,10]}}
def simplify(g):
 z=g.simplify(.022,preserve_topology=True)
 return [[[round(x,3),round(y,3)]for x,y in p.exterior.coords] for p in sh.get_parts(z)if p.geom_type=='Polygon'and p.area>.0008]
def build(work):
 archive=work/'admin.zip';assert hashlib.sha256(archive.read_bytes()).hexdigest()=='ae98370d142a166647e786f9c6011ce8ccabe210d8746cb0d23c2dfb1fc8d5ec'
 d=json.loads(zipfile.ZipFile(archive).read('pak_admin3.geojson'))['features']
 names={'Sindh':'Sindh','KPK':'Khyber Pakhtunkhwa','Punjab':'Punjab','Balochistan':'Balochistan'}
 entries=[];polys=[];order=[];districts=[]
 for p,groups in zones.items():
  ids=[j for a in groups.values()for j in a];assert sorted(ids)==[j+1 for j,t in enumerate(d)if t['properties']['adm1_name']==names[p]]
  pid=len(entries);entries.append(dict(id=pid,name='Overall '+p,province=p,level='province',size=len(ids),children=list(range(pid+1,pid+6))))
  poly=[]
  for zone,ii in groups.items():
   i=len(entries);g=[d[k-1] for k in ii];dd=[q['properties']for q in g]
   for q in dd:districts.append((q['adm3_pcode'],q['adm3_name'],zone,p))
   shape=sh.union_all([sh.make_valid(sh.geometry.shape(q['geometry'])) for q in g]);assert shape.area>.1
   poly.append(shape);polys.append((shape,i));order.append(i)
   centre=max((q for q in sh.get_parts(shape) if q.geom_type=="Polygon"),key=lambda q:q.area).representative_point()
   entries.append(dict(centre=[round(centre.x,3),round(centre.y,3)],id=i,name=zone,province=p,level='zone',parent=pid,districts=[q['adm3_name'] for q in dd],map=simplify(shape)))
  entries[pid]['map']=simplify(sh.union_all(poly))
 assert len(districts)==len({d[0]for d in districts})==138
 import csv
 with open('data/Districts.csv','w')as f:
  w=csv.writer(f);w.writerow(['WFP code','District in source','TMD region','Province']);w.writerows(districts)
 # One subcell, one zone. Same fractional area weights for each product.
 mask=features.rasterize(polys,out_shape=(1650,1900),transform=Affine(.01,0,60,0,-.01,39),fill=255,dtype='uint8')
 y=39-.01*(np.arange(1650)+.5);x=60+.01*(np.arange(1900)+.5)
 area=(6371.0088**2*np.deg2rad(.01)*(np.sin(np.deg2rad(y+.005))-np.sin(np.deg2rad(y-.005))))
 def sel(coords):
  r,c=coords
  for p in range(0,24,6):
   for i in range(p+1,p+6):yield i,np.where(mask[r,c]==i)[0]
 rr,cc=np.where(mask!=255);ww=area[rr];lat=y[rr];lon=x[cc]
 index={'chirps':(rr//5)*380+cc//5,'gpcc':(rr//25)*76+cc//25,'gpcp':((lat+90)//2.5).astype(int)*144+(lon//2.5).astype(int),
        'noaa':(90-np.rint(lat)).astype(int)*360+np.rint(lon).astype(int)}
 grid={'chirps':330*380,'gpcc':66*76,'gpcp':72*144,'noaa':360*181}
 weights={n:np.zeros((24,l))for n,l in grid.items()}
 for i,k in sel((rr,cc)):
  for n,a in index.items():weights[n][i]=np.bincount(a[k],weights=ww[k],minlength=grid[n])
 for n,w in weights.items():
  for p in range(0,24,6):w[p]=w[p+1:p+6].sum(0)
  assert np.allclose(w.sum(1),weights['chirps'].sum(1))
 for e in entries:
  i=e['id'];a=weights['noaa'][i];e['km2']=round(float(a.sum()));e['weights']=[[int(k),float(a[k]/a.sum())]for k in np.where(a>0)[0]]
  e['cells']={n:int(np.count_nonzero(w[i]))for n,w in weights.items()}
  print(e['name'],e['km2'],e['cells'])
 assert (weights['chirps'].sum(0)<=62).all()
 np.savez_compressed(work/'weights.npz',**weights)
 Path('data/regions.json').write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':')))
if __name__=='__main__':build(Path(sys.argv[1]))
