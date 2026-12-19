const PREFIX='car-trip-pwa-';
const CACHE=PREFIX+'v18-native-reminders-dec19';
const ASSETS=["./explapp-reminders.css","./explapp-reminders.js", "./explapp-base.v1.css", './trip-insights.js','./history-insights.js','./','./index.html','./manifest.json','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==location.origin||!url.href.startsWith(self.registration.scope))return;
  const isAsset=ASSETS.some(path=>new URL(path,self.registration.scope).href===url.href);
  if(!isAsset&&request.mode!=='navigate')return;
  event.respondWith(fetch(request).catch(async()=>{
    const cache=await caches.open(CACHE);
    return await cache.match(request)||(request.mode==='navigate'?await cache.match(new URL('./index.html',self.registration.scope).href):null)||Response.error();
  }));
});
