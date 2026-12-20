const K = ' "metropol-v$([int]const K = 'metropol-v138';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(K).then(c => c.addAll(['./', 'index.html', 'logo.png', 'ikon192.png', 'manifest.json']))); });
self.addEventListener('activate', e => e.waitUntil((async () => { const a = await caches.keys(); await Promise.all(a.filter(x => x !== K).map(x => caches.delete(x))); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const k = r.clone(); caches.open(K).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { d = { metin: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.baslik || 'Metropol Panel', { body: d.metin || '', icon: 'ikon192.png', badge: 'ikon192.png', tag: d.etiket || 'duyuru', renotify: true, requireInteraction: !!d.kalici, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data.url || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { for (const c of l) if ('focus' in c) { c.postMessage({ url }); return c.focus(); } return clients.openWindow(url); }));
});
.Groups[1].Value+1)" ';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(K).then(c => c.addAll(['./', 'index.html', 'logo.png', 'ikon192.png', 'manifest.json']))); });
self.addEventListener('activate', e => e.waitUntil((async () => { const a = await caches.keys(); await Promise.all(a.filter(x => x !== K).map(x => caches.delete(x))); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const k = r.clone(); caches.open(K).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { d = { metin: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.baslik || 'Metropol Panel', { body: d.metin || '', icon: 'ikon192.png', badge: 'ikon192.png', tag: d.etiket || 'duyuru', renotify: true, requireInteraction: !!d.kalici, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data.url || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { for (const c of l) if ('focus' in c) { c.postMessage({ url }); return c.focus(); } return clients.openWindow(url); }));
});
