// Service worker: يخزّن واجهة البرنامج حتى تفتح بسرعة. طلبات Supabase تروح دائماً للشبكة.
const C = 'wos-v3';
const SHELL = ['./', 'index.html', 'config.js', 'manifest.json', 'logo.jpg', 'icon-192.png', 'favicon.png', 'vendor/supabase-js-2.45.4.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
