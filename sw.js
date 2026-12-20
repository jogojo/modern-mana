// Fait marcher le jeu sans réseau une fois chargé (appli d'écran d'accueil).
// La page est prise sur le réseau d'abord (pour avoir la dernière version), le reste dans le cache d'abord.
const CACHE = 'modern-mana';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then(async (c) => {
            await c.put(req, copy.clone());
            await prune(c, await copy.text());
          }));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./'))),
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)));
      }
      return res;
    })),
  );
});

/** Retire du cache le code des anciennes versions (assets/index-xxxx.js et .css que la page ne cite plus). */
async function prune(cache, html) {
  for (const req of await cache.keys()) {
    const m = new URL(req.url).pathname.match(/assets\/(index-[\w-]+\.(?:js|css))$/);
    if (m && !html.includes(m[1])) await cache.delete(req);
  }
}
