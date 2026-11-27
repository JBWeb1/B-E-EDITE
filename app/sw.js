// B-E Motion service worker: lets the installed app open and work offline.
//
// - Page loads (navigations): network first, falling back to the cached app
//   so it still opens without a connection.
// - Everything else from this site (scripts, styles, icons) and Google Fonts:
//   served from the cache straight away and refreshed in the background.
//
// Bump VERSION to drop old caches after a change to this file.
const VERSION = 'v2';
const CACHE = `bem-${VERSION}`;
const SHELL = ['./', './index.html', './manifest.webmanifest', './favicon.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('bem-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!sameOrigin && !fonts) return;
  // Media the user imports is played from blob: URLs and never reaches here.

  if (req.mode === 'navigate') {
    // Only a real page is kept as the app's copy: an error page (e.g. a 404 while the
    // site is being republished) is never saved, and the saved app opens instead.
    event.respondWith(
      fetch(req)
        .then(async (res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('./index.html', copy));
            return res;
          }
          return (await caches.match('./index.html')) || res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      const network = fetch(req)
        .then((res) => {
          if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
