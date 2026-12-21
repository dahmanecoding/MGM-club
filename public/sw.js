const CACHE = 'mgm-app-v1';
const SHELL = ['/', '/?app=1', '/manifest.webmanifest', '/mgm-realm-map.webp', '/glory/terre-morenti-mobile.webp', '/glory/terre-morenti-desktop.webp', '/icons/mgm-crest.png', '/icons/mgm-favicon-48.png', '/icons/mgm-touch-180.png', '/icons/mgm-app-192.png', '/icons/mgm-app-512.png', '/icons/mgm-maskable-512.png', '/reference.css'];
self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL))); });
self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('mgm-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy)); }
    return response;
  }).catch(async () => (await caches.match(event.request)) || (event.request.mode === 'navigate' ? await caches.match('/') : undefined) || Response.error()));
});
