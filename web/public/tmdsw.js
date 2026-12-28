// Keep the previously used interface and reference grids. Never cache weather responses, locations or the APK.
const key='tmd-weather-297-v1';
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const old of await caches.keys())if(old.startsWith('tmd-weather-')&&old!==key)await caches.delete(old);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(url.pathname==='/bulletin.json')return;
 if(url.origin!==location.origin||url.search||e.request.method!=='GET'||!(url.pathname==='/'||/^\/[a-z]+\.(js|css|json|svg|tsv|webmanifest)$/.test(url.pathname)))return;
 e.respondWith((async()=>{
  try{const res=await fetch(e.request);if(res.ok){const copy=res.clone();try{await (await caches.open(key)).put(e.request,copy)}catch{}}return res}
  catch{return (await caches.match(e.request))||Response.error()}
 })());
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow('/#'+(e.notification.data?.tab||'now')))});
