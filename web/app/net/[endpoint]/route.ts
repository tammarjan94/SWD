// Browser counterpart of TMD Network.java, Climate.address and Scan.read.
// Requests accept only the app's preconfigured providers. No forwarded credentials.
const weather:Record<string,string>={
 wx:'https://api.open-meteo.com/v1/forecast',
 season:'https://seasonal-api.open-meteo.com/v1/seasonal',
 archive:'https://archive-api.open-meteo.com/v1/archive',
 air:'https://air-quality-api.open-meteo.com/v1/air-quality',
 members:'https://ensemble-api.open-meteo.com/v1/ensemble',
 runs:'https://single-runs-api.open-meteo.com/v1/forecast',
 search:'https://geocoding-api.open-meteo.com/v1/search'
};
const fixed:Record<string,string>={
 nino:'https://psl.noaa.gov/data/correlation/nina34.anom.data',
 dmi:'https://psl.noaa.gov/gcos_wgsp/Timeseries/Data/dmi.had.long.data',
 ao:'https://psl.noaa.gov/data/correlation/ao.data',
 nao:'https://psl.noaa.gov/data/correlation/nao.data',
 rmm:'https://www.bom.gov.au/clim_data/IDCKGEM000/rmm.74toRealtime.txt',
 radar:'https://api.rainviewer.com/public/weather-maps.json'
};
export function target(u:URL){
 const k=u.pathname.split('/').pop()||'',q=u.searchParams;
 let dest='',type='application/json',max=2_500_000,ttl=180;
 const v=(key:string)=>q.get(key)||'';
 if(!/^[a-z]+$/.test(k)||u.search.length>5000||q.has('apikey')||q.has('callback'))return null;
 if(Object.hasOwn(weather,k)){
  if(k==='search'){if(!v('name').trim()||v('name').length>160||+v('count')>100)return null;ttl=3600}
  else{
   const a=v('latitude').split(','),b=v('longitude').split(',');
   if(a.length>120||a.length!==b.length||!a.every(n=>n.trim()&&Math.abs(+n)<=90)||!b.every(n=>n.trim()&&Math.abs(+n)<=180))return null;
   if(k==='archive')ttl=3600;
  }
  if(v('format')&&v('format')!=='json')return null;
  dest=weather[k]+'?'+q.toString();
 }else if(k==='gibs'||k==='eu'){
  const isMap=v('request')==='GetMap';
  if(!isMap&&v('request')!=='GetCapabilities')return null;
  if(isMap&&(!(+v('width')>0&&+v('width')<=2500&&+v('height')>0&&+v('height')<=2500)||v('format')!=='image/png'))return null;
  if(Array.from(q.keys()).some(n=>!['service','request','version','layers','styles','srs','bbox','width','height','format','transparent','time','exceptions','crs'].includes(n.toLowerCase())))return null;
  dest=(k==='eu'?'https://view.eumetsat.int/geoserver/ows':'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi')+'?'+q.toString();
  type=isMap?'image/png':'application/xml';max=10_000_000;ttl=isMap?900:120;
 }else if(Object.hasOwn(fixed,k)){
  dest=fixed[k];type=k==='radar'?'application/json':'text/plain';ttl=k==='radar'?120:7200;
 }else if(k==='tile'){
  const path=v('path'),z=v('z'),lat=v('lat'),lon=v('lon');
  if(!/^\/v2\/radar\/[a-zA-Z0-9_-]{1,64}$/.test(path)||!['5','6'].includes(z)||!lat||!lon||!(Math.abs(+lat)<72&&Math.abs(+lon)<=180))return null;
  dest=`https://tilecache.rainviewer.com${path}/256/${z}/${Number(lat).toFixed(6)}/${Number(lon).toFixed(6)}/2/0_0.png`;type='image/png';ttl=900;
 }else if(k==='india'){
  const file=v('file');
  if(file&&(!/^Cyclone\/[A-Za-z0-9_ ./-]{1,180}\.geojson$/i.test(file)||file.includes('..')))return null;
  dest='https://dss.imd.gov.in/dwr_img/GIS/'+(file?file.replaceAll(' ','%20'):'marine.php?action=cyclone_geojson_files');
 }else if(k==='jtwc'){
  const file=v('file');
  if(file&&!/^(io|wp|sh|ep|cp)[0-9]{4}$/.test(file))return null;
  dest='https://www.metoc.navy.mil/jtwc/'+(file?'products/'+file+'.tcw':'rss/jtwc.rss');type='text/plain';
 }else if(k==='ersst'){
  const y=v('year');if(!/^20\d\d$/.test(y))return null;
  dest=`https://www.ncei.noaa.gov/pub/data/cmb/ersst/v5/ascii/ersst.v5.${y}.asc`;type='text/plain';ttl=7200;
 }else if(k==='nmme'){
  const i=v('issue'),m=v('model'),t=v('variable');
  if(!/^20\d\d(0[1-9]|1[012])$/.test(i)||!['CFSv2','NMME'].includes(m)||!['prate','tmp2m'].includes(t))return null;
  dest=`https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/${i}0800/${m}.${t}.${i}.ENSMEAN.anom.nc`;
  type='application/octet-stream';ttl=86400;max=4_400_000;
 }else return null;
 return {dest,type,max,ttl};
}
const fail=(status:number)=>new Response('Weather source unavailable',{status,headers:{'Cache-Control':'no-store','Content-Type':'text/plain'}});
export async function GET(request:Request) {
 const spec=target(new URL(request.url));
 if(!spec)return fail(400);
 if(request.headers.get('sec-fetch-site')==='cross-site'||request.headers.get('sec-fetch-dest')==='document')return fail(403);
 const {dest,type,max,ttl}=spec;
 try{
  const res=await fetch(dest,{headers:{'User-Agent':'TMD/2.9.6 (weather viewer)','Accept':'*/*'},redirect:'manual',
    signal:AbortSignal.timeout(18300),cf:{cacheTtlByStatus:{'200-299':ttl,'300-599':0},cacheEverything:true}} as RequestInit);
  if(!res.ok||Number(res.headers.get('content-length'))>max||!res.body)return fail(503);
  const mime=(res.headers.get('content-type')||'').toLowerCase();
  if(mime.includes('text/html')||(type==='image/png'&&!mime.includes(type)))return fail(502);
  const reader=res.body.getReader(),parts:Uint8Array[]=[];let count=0;
  while(true){const {value,done}=await reader.read();if(done)break;count+=value.byteLength;if(count>max){await reader.cancel();return fail(502)}parts.push(value)}
  const arr=new Uint8Array(count);let offset=0;for(const p of parts){arr.set(p,offset);offset+=p.length}
  const headers=new Headers({'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age='+Math.min(ttl,120),'Cross-Origin-Resource-Policy':'same-origin'});
  const warn=res.headers.get('warning');if(warn&&/^[ -~]{1,1023}$/.test(warn))headers.set('X-Image-Warning',warn);
  if(type==='image/png'&&arr[0]!==137)return fail(502);
  if(type==='application/json'&&!['{','['].includes(new TextDecoder().decode(arr.slice(0,90)).trim()[0]))return fail(502);
  return new Response(arr,{headers});
 }catch{return fail(503)}
}
