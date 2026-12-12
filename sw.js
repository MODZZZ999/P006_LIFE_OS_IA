const prefix='life-os:'+self.registration.scope+':';
const cacheName=prefix+'1.6.0';
const assets=['./','./index.html','./style.css','./main.js','./model.js','./defaults.js','./storage.js','./cloud.js','./cloud-config.js','./sync.js','./views.js','./forms.js','./assistant.js','./icons.js','./orb.js','./manifest.webmanifest','./apple-touch-icon.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(prefix) && key!==cacheName)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(event.request.mode==='navigate'?'./index.html':event.request);
    return cached||fetch(event.request);
  })());
});

