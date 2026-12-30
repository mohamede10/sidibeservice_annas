// Service worker de développement : permet de tester le mode hors ligne
// pendant `next dev` (next-pwa désactive le caching en développement).
// En production, /sw.js généré par next-pwa prend le relais.

const PAGES_CACHE = 'sidibe-dev-pages-v1';
const API_CACHE = 'sidibe-dev-api-v1';
const ASSETS_CACHE = 'sidibe-dev-assets-v1';
const MEDIA_CACHE = 'sidibe-dev-media-v1';
const OFFLINE_URL = '/~offline';

const MEDIA_RE = /\.(?:png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|eot)$/i;
const ASSET_RE = /\.(?:js|css)$/i;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(PAGES_CACHE).then(async (cache) => {
      try {
        const res = await fetch(OFFLINE_URL, { cache: 'no-store' });
        if (res && res.ok) await cache.put(OFFLINE_URL, res);
      } catch {
        // ignore
      }
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Supprime les anciens caches de dev inutilisés (garde les autres)
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith('sidibe-dev-') && ![PAGES_CACHE, API_CACHE, ASSETS_CACHE, MEDIA_CACHE].includes(name))
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

async function cacheMatch(cache, request) {
  const direct = await cache.match(request);
  if (direct) return direct;
  try {
    const url = new URL(request.url);
    if (url.searchParams.has('_rsc')) {
      return await cache.match(request, { ignoreSearch: true });
    }
  } catch {
    // ignore
  }
  return undefined;
}

async function networkFirst(request, cacheName, timeoutMs) {
  const cache = await caches.open(cacheName);
  try {
    const networkPromise = fetch(request);
    const response =
      timeoutMs && timeoutMs > 0
        ? await Promise.race([
            networkPromise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
          ])
        : await networkPromise;

    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => {});
      return response;
    }
    const cached = await cacheMatch(cache, request);
    return cached || response;
  } catch (error) {
    const cached = await cacheMatch(cache, request);
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js' || url.pathname === '/dev-sw.js') return;
  if (url.pathname.startsWith('/_next/webpack-hmr')) return;
  if (url.pathname.includes('hot-update')) return;

  // Navigation complète de page
  if (request.mode === 'navigate') {
    event.respondWith(
      networkFirst(request, PAGES_CACHE, 8000).catch(async () => {
        const cache = await caches.open(PAGES_CACHE);
        const cached = await cacheMatch(cache, request);
        if (cached) return cached;
        const offline = await cache.match(OFFLINE_URL);
        if (offline) return offline;
        return new Response(
          '<!doctype html><html lang="fr"><body style="font-family:sans-serif;background:#070b14;color:#fff;padding:32px"><h1>Vous êtes hors ligne</h1><p>Réessayez lorsque la connexion sera rétablie.</p></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      })
    );
    return;
  }

  // API (GET uniquement, déjà filtré)
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      networkFirst(request, API_CACHE, 6000).catch(
        () =>
          new Response(
            JSON.stringify({
              success: false,
              offline: true,
              error: 'Vous êtes hors ligne. Cette action nécessite une connexion Internet.',
            }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          )
      )
    );
    return;
  }

  // Images, polices, icônes
  if (MEDIA_RE.test(url.pathname)) {
    event.respondWith(
      networkFirst(request, MEDIA_CACHE, 8000).catch(() => new Response('', { status: 503 }))
    );
    return;
  }

  // Assets Next.js (JS/CSS) et fichiers statiques
  if (url.pathname.startsWith('/_next/') || url.pathname.startsWith('/uploads/') || ASSET_RE.test(url.pathname)) {
    event.respondWith(
      networkFirst(request, ASSETS_CACHE, 6000).catch(() => new Response('', { status: 503 }))
    );
    return;
  }

  // Requêtes RSC Next.js et autres ressources
  event.respondWith(
    networkFirst(request, PAGES_CACHE, 6000).catch(() => new Response('', { status: 503 }))
  );
});
