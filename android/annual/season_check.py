"""Independent check. Uses only the pre-existing summer reference extract and archived issues."""
import csv
from collections import Counter
from model import *
def summer(k):
 a=load('summer')[k];return {f'{y}-{m:02}':a[(y-1981)*4+m-6]for y in range(1981,2027)for m in range(6,10)}
def main():
 for dataset in ['GPCC','CHIRPS','GPCP']:
  obs=summer(dataset)
  for mode in ['Previous month','Dec to monsoon']:
   for unit,loc in [('Provinces',range(0,24,6)),('Zones',[i for i in range(24) if i%6]),('Overall Sindh',[0]),('Sindh zones',range(1,6))]:
    hits=0;b=Counter()
    for i in loc:
     for p in (range(6,10) if mode=='Previous month' else [15]):
      z=ref(obs,p,i)
      for y in range(2019,2027):
       f=forecast(y,p,i,mode=='Previous month')
       k=cat(total(obs,y,p,i),z['lo'],z['hi']);b[k]+=1;hits+=int(f['k']==k)
    n=sum(b.values());print(dataset,mode,unit,hits,'/',n,round(100*hits/n,2),'% above-only',b[2],flush=True)
if __name__=='__main__':main()
