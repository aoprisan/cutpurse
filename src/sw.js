/**
 * Cutpurse service worker source. Not bundled: `scripts/pwa-plugin.mjs` fills in
 * the two placeholders at build time and emits `dist/sw.js`.
 *
 * The whole game is a handful of files, so all of it is precached at install and
 * one online visit is enough to play with no network. Installs are atomic: a new
 * build lands in its own cache, so the cached page and its bundle always match.
 */
const VERSION = '__CACHE_VERSION__';
// Cache storage is shared by every site on the origin (all of <user>.github.io):
// only ever delete caches carrying our own prefix.
const PREFIX = 'cutpurse-';
const CACHE = PREFIX + VERSION;
const PRECACHE = __PRECACHE__;

// A connection that is up but dead never answers; past this, use the cached page.
const NAV_TIMEOUT_MS = 3000;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // cache: 'reload' so a stale HTTP cache can't seed the precache
      .then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(req.mode === 'navigate' ? page(req) : asset(req));
});

/**
 * Network-first so deploys show up. The response is deliberately not cached: a
 * new page paired with the old build's bundle would not start offline.
 */
async function page(req) {
  const fresh = fetch(req);
  let timer;
  const timeout = new Promise(r => { timer = setTimeout(r, NAV_TIMEOUT_MS); });
  const res = await Promise.race([fresh.catch(() => undefined), timeout]);
  clearTimeout(timer);
  if (res) return res;
  const cache = await caches.open(CACHE);
  return (await cache.match('./')) ?? fresh;
}

/** Cache-first: bundle names are content-hashed, so a changed file is a new URL. */
async function asset(req) {
  const cache = await caches.open(CACHE);
  return (await cache.match(req, { ignoreSearch: true })) ?? fetch(req);
}
