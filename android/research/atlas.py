from sources import *
with nc.Dataset('raw/air.nc') as t,nc.Dataset('raw/gpcp.nc') as p:
 v=p['precip'][24:384].astype(float).reshape(30,12,72,144)
 v=(v*np.array(months[:360].days_in_month).reshape(30,12,1,1)).mean(axis=0)
 temp=t['air'][396:756].astype(float).reshape(30,12,73,144).mean(axis=0)
 write(A/'atlas.json',{'p':np.rint(v).astype(int).tolist(),'t':np.rint(temp*10).astype(int).tolist()})
b=json.load(open(A/'borders.json'))
e=json.load(open(A/'earth.json'))
def clip(a,scale):
 return [[round(q/scale,3) for q in path] for x,y,u,v,path in a if x<=78*scale and u>=60*scale and y<=38*scale and v>=23*scale]
write(A/'outline.json',[clip(a,1000) for a in b]+[clip(e[0],100)])
