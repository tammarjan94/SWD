"""Global context for short-range tracks. Run from the source root with the download directory as the first argument."""
from pathlib import Path
import sys,json,zipfile,shapefile
from shapely.geometry import LineString,Polygon
d=Path(sys.argv[1])
def emit(g,precision=1000):
 p=[(round(x*precision),round(y*precision)) for x,y,*_ in g.coords]
 x,y=zip(*p)
 return [min(x),min(y),max(x),max(y),[n for q in p for n in q]]
out={}
for key in ('roads','urban','rivers'):
 rows=[]
 r=shapefile.Reader(str(d/(key+'.zip')),encodingErrors='replace')
 for rec in r.iterShapeRecords():
  s=rec.shape
  if not s.points:continue
  x,y,u,v=s.bbox
  regional=not(u<59 or x>80 or v<22 or y>39)
  if not regional and (key=='roads' and rec.record[0]>6 or key=='urban' and rec.record[2]<150):continue
  for a,b in zip(s.parts,[*s.parts[1:],len(s.points)]):
   if b-a<2:continue
   g=LineString(s.points[a:b]).simplify(.003 if regional else .018,preserve_topology=False)
   if g.length<(.008 if regional else .04):continue
   rows.append(emit(g))
 out[key]=rows
 print(key,len(rows),flush=True)
places=[]
for line in zipfile.ZipFile(d/'places.zip').open('cities15000.txt'):
 a=line.decode('utf8').split('\t')
 n=int(a[14]); y,x=map(float,a[4:6])
 if n<75000 and not(59<=x<=80 and 22<=y<=39):continue
 places.append((n,a[2],round(y,4),round(x,4)))
out['places']=[x[1:] for x in sorted(places,reverse=True)]
Path('app/assets/terrain.json').write_text(json.dumps(out,separators=(',',':')))
