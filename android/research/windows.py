"""Check whether monthly evidence transfers to fully observed three-month windows."""
from finaldesign import *
from numpy.lib.stride_tricks import sliding_window_view
# 1 row per site, target month, forecast lead. Adjacent-month forecasts must originate at the same issue.
z=pd.read_csv(P/'v24/hindcasts.csv.gz').query("variable=='p' and months==3").reset_index(drop=True)
def bymonth(date):return (date.str[:4].astype(int)-1981)*12+date.str[-2:].astype(int)-1
def key(site,t,step):return (site*600+t)*12+step
lookup=pd.Index(key(v.site,v.target,v.step))
period=bymonth(z.target)
ix=np.array([lookup.get_indexer(key(z.site,period+j,z.lead+j)) for j in range(3)]).T
assert ix.min()>=0
col=v.i.values[ix[:,0]]
rain=arr.reshape(len(arr),-1)
ref=rain[:,np.arange(30)*12][:,0]
# Distribution over historical trajectories reweighted by the ratios at each forecast month.
def cases():
 rows=[]
 for m in range(12):
  block=z[period%12==m]
  ids=block.index;b=col[ids]
  starts=np.arange(0,360 if m<=9 else 348,12)+m
  obs=rain[b[:,None,None],starts[None,:,None]+np.arange(3)]
  total=obs.sum(axis=2)
  assert np.max(abs(total.mean(1)-block.normal))<1e-4
  lim=quant(total)
  # match JS sums for exact ties
  c=(total>lim[1,:,None]).astype(int)+1-(total<lim[0,:,None])
  cats=np.eye(3)[c]
  by=cls.reshape(len(arr),-1)[b[:,None,None],starts[None,:,None]+np.arange(3)]
  new=combined[ix[ids]]
  old=k[ix[ids]]
  ratio=np.take_along_axis(new/np.where(old>0,old,1),by.transpose(0,2,1),axis=2)
  for a in [0,.25,.5,.75,1]:
   w=np.prod(np.maximum(.01,ratio),axis=1)**a
   w/=w.sum(1,keepdims=True)
   est=(w[:,:,None]*cats).sum(1)
   value=(w*total).sum(1)
   rows.append(pd.DataFrame({'era':np.where(period[ids]<454,'fit',np.where(period[ids]>=480,'review','gap')),'a':a,'hit':(est.argmax(1)==block['class']),'bs':((est-np.eye(3)[block['class']])**2).sum(1),'mae':abs(value-block.actual),'wet':est[:,2],'false':(est.argmax(1)==2)&(block['class']!=2),'miss':(est.argmax(1)!=2)&(block['class']==2)}))
 return pd.concat(rows)
if __name__=='__main__':
 out=cases().groupby(['era','a']).agg({'hit':['mean','size'],'bs':'mean','mae':'mean','false':'sum','miss':'sum'})
 print(out)
 out.to_csv(P/'season-trials.csv')
