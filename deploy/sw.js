'use strict';
const base = __SWD_PATH__;
const prefix = 'swd-web-'+base+'-';
const cacheName = prefix+'__SWD_BUILD__';
const precache = __SWD_FILES__;
const eligible = new Set(precache);
self.addEventListener('install', event => event.waitUntil((async()=>{
  const c = await caches.open(cacheName);
  // Failure to warm a cache must not break a successful online release.
  await Promise.allSettled(precache.map(async p=>{
    const r=await fetch(p,{cache:'no-cache'});
    if(r.ok)await c.put(p,r);
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async()=>{
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix) && name!==cacheName) await caches.delete(name);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin!==self.location.origin || event.request.method!=='GET' || url.search || !eligible.has(url.pathname)) return;
  event.respondWith((async()=>{
    const store=await caches.open(cacheName).catch(()=>null);
    try{
      const r=await fetch(event.request,{cache:'no-cache'});
      if (r.ok) {
        if(store)await store.put(event.request,r.clone()).catch(()=>{});
        return r;
      }
      if (r.status < 500) return r;
      return (await store?.match(event.request)) || r;
    } catch { return (await store?.match(event.request)) || Response.error(); }
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(base+'#'+(e.notification.data?.tab || 'now')));
});
