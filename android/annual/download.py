from pathlib import Path
import concurrent.futures as cf,subprocess,os
def pull(data):
 url,n=data
 d=Path('raw')/n;d.parent.mkdir(exist_ok=True)
 if d.is_file():return
 for attempt in range(6):
  r=subprocess.run(['curl','-fsSL','--http1.1','--max-time','900','-C','-','--retry','2','-o',str(d)+'.part',url+n],capture_output=True)
  if r.returncode==0:break
 if not r.returncode:os.replace(str(d)+'.part',d)
 print(n,'OK' if not r.returncode else r.stderr[-100:],flush=True)
 if r.returncode:raise IOError(n)
def noaa(k,model='NMME',field='prate'):return ('https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/'+k+'0800/',model+'.'+field+'.'+k+'.ENSMEAN.anom.nc')
def gp(k):return ('https://opendata.dwd.de/climate_environment/GPCC/GPCC_Precipitation_Analysis_Monthly/Version_2025/025_degree/','gpcc_precipitation_analysis_monthly_'+k+'_v2025_025.nc.gz')
if __name__=='__main__':
 jobs=[noaa('202612',q)for q in ['NMME','CFSv2','NCAR_CCSM4','NCAR_CESM1','CanESM5','GEM5.2_NEMO']]+[noaa('202612','NMME',k)for k in ['tmp2m','tmpsfc','z200']]+[('https://downloads.psl.noaa.gov/Datasets/gpcp/','precip.mon.mean.nc')]
 jobs+=[noaa(str(y)+'12')for y in range(2018,2026)]+[noaa(f'{y}{m:02}')for y in range(2019,2027)for m in range(1,12)if (y,m)<=(2026,8)]
 gpcc=[gp(str(y)+'_'+str(min(y+4,2024)))for y in range(1981,2025,5)]+[gp(f'{y}_{m:02}') for y in [2025,2026] for m in (1,2,3,4,5,10,11,12) if(y,m)<=(2026,9)]
 with cf.ThreadPoolExecutor(3)as pool,cf.ThreadPoolExecutor(2)as two:
  a=pool.map(pull,gpcc);b=two.map(pull,jobs);list(a);list(b)
