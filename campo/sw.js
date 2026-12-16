const cacheName='sigee-campo-rev-01';
const files=['/','/index.html','/campo.css','/app.js','/192.png','/512.png','/manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sigee-campo-')&&k!==cacheName).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method==='GET'&&u.origin===location.origin&&!u.search&&files.includes(u.pathname))
  e.respondWith(fetch(e.request).catch(()=>caches.match(e.request,{cacheName})));
});
