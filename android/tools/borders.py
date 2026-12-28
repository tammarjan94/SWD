"""Build the optional Earth tab atlas from three pinned Natural Earth line archives.
Run with a directory containing the unmodified ne_10m_*.zip files. Python 3.9+.
"""
import hashlib, json, struct, sys, zipfile
from pathlib import Path

archives = {
    "admin_0_boundary_lines_land": "16ead035f539c8b6c23650c5845d86ad3556553e7456bdf9b4730210f26aacbe",
    "admin_1_states_provinces_lines": "86acd56ce6c0e47f5fa79725591533b5766f26d6ed1437b086f2b8d4028fe456",
    "admin_0_boundary_lines_disputed_areas": "d9eedd54bcc222d25a41438dc1c547a4034e787f228ad04273038995bca27301"
}

def segments(data,db):
    fields, stride = struct.unpack_from("<HH",db,8)
    assert db[32:42].lower()==b"featurecla" and db[48]==32
    pos = 100
    while pos < len(data):
        index, size = struct.unpack_from(">2i", data, pos)
        start = fields+stride*(index-1)+1
        feature = db[start:start+32].decode("ascii").strip()
        pos += 8
        end = pos + 2*size
        typ = struct.unpack_from("<i", data, pos)[0]
        if typ:
            assert typ in (3, 13, 23) and end <= len(data)
            parts, count = struct.unpack_from("<2i", data, pos + 36)
            indices = struct.unpack_from("<%di" % parts, data, pos + 44) + (count,)
            start = pos + 44 + parts*4
            for a, b in zip(indices, indices[1:]):
                pts = []
                for x, y in struct.iter_unpack("<2d", data[start+16*a:start+16*b]):
                    assert abs(x) < 180.001 and abs(y) < 90.001
                    p = round(x*1000), round(y*1000)
                    if not pts or pts[-1] != p:
                        pts.append(p)
                if len(pts) > 1:
                    yield feature,pts
        pos = end

def simplify(line, tolerance):
    # Project each vertex onto a bounded segment. Retain original endpoints.
    keep = {0, len(line)-1}
    stack = [(0,len(line)-1)]
    while stack:
        i,j = stack.pop()
        ax,ay = line[i]
        dx,dy = line[j][0]-ax,line[j][1]-ay
        d2 = dx*dx+dy*dy or 1
        best,at = tolerance*tolerance,None
        for k in range(i+1,j):
            x,y = line[k][0]-ax,line[k][1]-ay
            t = max(0,min(1,(x*dx+y*dy)/d2))
            dist = (x-t*dx)**2+(y-t*dy)**2
            if dist > best:
                best,at = dist,k
        if at is not None:
            keep.add(at)
            stack.extend(((i,at),(at,j)))
    # A long straight section on a flat map can curve substantially on the globe.
    vertices = [line[i] for i in sorted(keep)]
    result = [vertices[0]]
    for (x,y),(u,v) in zip(vertices,vertices[1:]):
        count = max(1,(max(abs(x-u),abs(y-v))+349)//350)
        result.extend((round(x+(u-x)*i/count),round(y+(v-y)*i/count)) for i in range(1,count+1))
    return result

def layer(folder,key,other):
    src = folder/("ne_10m_"+key+".zip")
    if not src.exists():
        src = folder/(key+".zip")
    if hashlib.sha256(src.read_bytes()).hexdigest()!=archives[key]:
        raise ValueError("Unexpected archive "+key)
    rows = []
    with zipfile.ZipFile(src) as z:
        data = z.read("ne_10m_"+key+".shp")
        db = z.read("ne_10m_"+key+".dbf")
    for feature,line in segments(data,db):
        if key.startswith("admin_1") and feature not in ("Admin-1 boundary","Admin-1 region boundary","Admin-1 statistical boundary"):
            continue
        if feature in ("Overlay limit","Reference line","Lease limit"):
            continue
        ambiguous = key=="admin_0_boundary_lines_land" and not feature.startswith("International boundary")
        points = simplify(line,10 if key.startswith("admin_1") else 6)
        for start in range(0,len(points)-1,80):
            section = points[start:start+81]
            if len(section)==2 and section[0]==section[-1]:
                continue
            xs,ys = zip(*section)
            (other if ambiguous else rows).append([min(xs),min(ys),max(xs),max(ys),[v for p in section for v in p]])
    print(key,len(rows),"segments,",sum(len(r[4])//2 for r in rows),"vertices")
    return rows

if __name__=="__main__":
    out = Path(__file__).resolve().parents[1]/"app"/"assets"/"borders.json"
    other = []
    layers = [layer(Path(sys.argv[1]),k,other) for k in archives]
    layers[2].extend(other)
    print("Dashed international lines",len(layers[2]))
    out.write_text(json.dumps(layers,separators=(",",":"))+"\n")
    print(out.name,out.stat().st_size,"bytes")

