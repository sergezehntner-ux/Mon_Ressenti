// v0.6.29 — fichiers applicatifs prioritaires au réseau, secours hors connexion.
const CACHE='mon-ressenti-v0.6.29-recherche-20261015';
const FILES=['./','./index.html','./atlas-termes.js','./style.css','./app.js','./knowledge-core.js?v=0.6.29','./report.js','./style.css?v=0.6.29','./app.js?v=0.6.29','./report.js?v=0.6.29','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==self.location.origin)return;
if(e.request.mode==='navigate'||/\.(?:js|css|html)$/.test(u.pathname)){
 e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('./index.html'))));
}else{e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))}
});
