// SoundLab: service worker mínimo para poder instalar la web como app.
// No guarda nada en caché: siempre pide la versión más reciente a la red.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(fetch(e.request))});
