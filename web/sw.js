// Offline cache: app shell + Three.js + fonts. Network first for the shell, cache first for the rest.
const CACHE = 'mandarinni-v15';
const SHELL = ['./', './index.html', './main.js', './web.css', './manifest.webmanifest',
  '../app/styles.css', '../app/ui.js', '../app/scene.js', '../app/characters.js', '../app/core.js', '../app/lofi.js', '../app/users.js', '../app/store.js', '../assets/icon-192.png', '../assets/icon-512.png',
  '../assets/fonts/sacramento.woff2', '../assets/fonts/caveat.woff2', '../assets/fonts/outfit.woff2'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Never cache YouTube (lofi radio): its player scripts and live streams must always be fresh.
  if (/(^|\.)(youtube|youtube-nocookie|ytimg|googlevideo|ggpht)\.com$/.test(new URL(e.request.url).hostname)) return;
  // Never touch Vercel Web Analytics or the user counter: they must reach the network directly.
  if (/^\/(_vercel|api)\//.test(new URL(e.request.url).pathname)) return;
  const local = new URL(e.request.url).origin === location.origin;
  e.respondWith(local
    ? fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))
    : caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; })));
});
