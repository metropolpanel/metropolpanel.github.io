const K = 'metropol-v64';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(K).then(c => c.addAll(['./', 'index.html', 'logo.png', 'ikon192.png', 'manifest.json']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(a => Promise.all(a.filter(x => x !== K).map(x => caches.delete(x))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const k = r.clone(); caches.open(K).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});
