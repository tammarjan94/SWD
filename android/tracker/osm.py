"""Derive Lahore administrative outlines and regional transport/water lines from Geofabrik Pakistan. ODbL 1.0."""
import osmium,json,sys,re
from shapely import wkb,geometry,ops
from pathlib import Path
source=Path(sys.argv[1])
box=geometry.box(73.3,30.63,75.4,32.5)
factory=osmium.geom.WKBFactory()
polys={16117507:'city',16108409:'cantt',16117666:'district'}
out={}
lines={'roads':[],'river':[]}
def points(s):return [[round(x,5),round(y,5)] for x,y in s.coords]
class Extract(osmium.SimpleHandler):
 def area(self,a):
  if a.from_way() or a.orig_id() not in polys:return
  g=wkb.loads(factory.create_multipolygon(a),hex=True).simplify(.00065)
  print(polys[a.orig_id()],g.bounds,g.area,g.contains(geometry.Point(74.3587,31.5204)),flush=True)
  out[polys[a.orig_id()]]=[points(i) for p in getattr(g,'geoms',[g]) for i in [p.exterior,*p.interiors]]
 def way(self,w):
  road=w.tags.get('highway') in ('motorway','trunk','primary')
  if not road and w.tags.get('waterway')!='river':return
  try:g=wkb.loads(factory.create_linestring(w),hex=True)
  except Exception:return
  if g.intersects(box):lines['roads' if road else 'river'].append(g)
Extract().apply_file(str(source/'pak.pbf'),locations=True,idx='flex_mem')
assert 'city'in out and 'district'in out
for k,v in lines.items():
 s=ops.linemerge(v).intersection(box).simplify(.0012,preserve_topology=False)
 out[k]=[points(l) for l in s.geoms if l.length>.004]
Path('app/assets/lahore.json').write_text(json.dumps(out,separators=(',',':')))
