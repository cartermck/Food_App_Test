// Shelf Price Check service worker (task F7): keeps the site and the last price file on the phone,
// so the site still opens with no signal, and picks up new monthly data on the next open.
//
// - Price file (data/*.json): answer from the phone's copy straight away, fetch a fresh copy in the
//   background, and if it changed, store it and tell the page, which swaps in the new numbers.
//   So new data shows within one visit of being published, not days later.
// - Pages: network first, phone's copy when offline.
// - Other files (scripts, styles, fonts; their names change on every build): phone's copy first.
// Only files from this site are cached. Nothing typed into the site ever reaches here.

const CACHE = 'spc-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

// The page sends the files it loaded on the first visit, before this worker was in charge.
self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || msg.type !== 'cache-urls' || !Array.isArray(msg.urls)) return;
  const urls = msg.urls.filter((u) => typeof u === 'string' && new URL(u).origin === self.location.origin);
  event.waitUntil(caches.open(CACHE).then((c) => Promise.all(urls.map((u) => c.add(u).catch(() => undefined)))));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (/\/data\/[^/]+\.json$/.test(url.pathname)) {
    event.respondWith(priceFile(event, req));
  } else if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req));
  } else {
    event.respondWith(cacheFirst(req));
  }
});

async function priceFile(event, req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req, { ignoreSearch: true, ignoreVary: true });
  // Copy the phone's version before handing it to the page: once the page reads it, it can't be read again.
  const cachedCopy = cached ? cached.clone() : null;
  const fresh = (async () => {
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (!res.ok) return null;
      const before = cachedCopy ? await cachedCopy.text() : null;
      const after = await res.clone().text();
      await cache.put(req, res.clone());
      if (before !== null && before !== after) {
        const clients = await self.clients.matchAll({ type: 'window' });
        clients.forEach((c) => c.postMessage({ type: 'prices-updated' }));
      }
      return res;
    } catch {
      return null;
    }
  })();
  if (cached) {
    event.waitUntil(fresh);
    return cached;
  }
  return (await fresh) ?? new Response('offline', { status: 503 });
}

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true, ignoreVary: true })) ?? (await cache.match(self.registration.scope, { ignoreVary: true })) ?? Response.error();
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req, { ignoreVary: true });
  if (cached) return cached;
  const res = await fetch(req);
  if (res.ok) await cache.put(req, res.clone());
  return res;
}
