/*
 * MueblesJP: service worker para usar la app sin conexión (por ejemplo, en el taller).
 * Lo genera el build a partir de pwa/sw.template.js (ver pwa/plugin.mjs): las constantes
 * VERSION y PRECACHE se reemplazan por la versión y la lista de archivos de esa publicación.
 *
 * - Al instalarse guarda la app entera (HTML, JS, CSS, íconos).
 * - Páginas: primero la red (para tener siempre la última versión) y, sin conexión, la guardada.
 * - Archivos con hash (assets/): de la caché; el resto: de la caché y se refresca en segundo plano.
 * - No toca pedidos que no sean GET ni de otros sitios (fuentes, registro de visitas).
 * - Una versión nueva queda esperando hasta que la página la acepte (mensaje SKIP_WAITING).
 */
const VERSION = '__VERSION__';
const CACHE = `mueblesjp-${VERSION}`;
const PRECACHE = __PRECACHE__;

const inScope = (path) => new URL(path, self.registration.scope).href;
// Los scripts de módulo se piden con Origin: sin ignoreVary no coinciden con lo guardado al instalar.
const MATCH = { ignoreVary: true };
const MATCH_PAGE = { ignoreVary: true, ignoreSearch: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(PRECACHE.map(inScope));
      // Si ya había una versión andando, esta queda esperando: se avisa a las páginas abiertas.
      if (self.registration.active) {
        const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of clients) client.postMessage({ type: 'mueblesjp:update-ready', version: VERSION });
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('mueblesjp-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req));
  } else if (url.pathname.includes('/assets/')) {
    event.respondWith(cacheFirst(req));
  } else {
    event.respondWith(staleWhileRevalidate(event, req));
  }
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put(req, res.clone());
    return res;
  } catch {
    return (
      (await cache.match(req, MATCH_PAGE)) ||
      (await cache.match(inScope('./'), MATCH)) ||
      (await cache.match(inScope('index.html'), MATCH)) ||
      Response.error()
    );
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, MATCH);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) await cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(event, req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, MATCH_PAGE);
  const refresh = fetch(req)
    .then(async (res) => {
      if (res.ok) await cache.put(req, res.clone());
      return res;
    })
    .catch(() => undefined);
  if (hit) {
    event.waitUntil(refresh);
    return hit;
  }
  return (await refresh) || Response.error();
}
