const CACHE = 'sahih-v569';
const FILES = ['./', './index.html', './app.js', './pbounds.js', './style.css', './dman.json', './d0.gz', './d1.gz', './d2.gz', './d3.gz', './d4.gz', './d5.gz', './d6.gz', './d7.gz', './index.json', './rebuild1.json', './alt.json', './logo.webp', './hidden.json', './weak.json', './alias.json', './narr.json', './salawat.ttf', './LaylaThuluth.woff2', './Tajawal-Bold.ttf', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
// files the app cannot start without: a cache missing any of these must never replace a working one
const CORE = ['./index.html', './app.js', './pbounds.js', './style.css', './dman.json', './d0.gz', './index.json', './hidden.json'];
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const older = (await caches.keys()).filter((k) => k !== CACHE);
    await Promise.all(FILES.map(async (f) => {
      try { await c.add(f); }
      catch (err) {
        for (const k of older) {
          try { const m = await caches.match(f, { cacheName: k, ignoreSearch: true }); if (m) { await c.put(f, m); return; } } catch (e2) {}
        }
      }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    let complete = true;
    for (const f of CORE) { if (!(await c.match(f, { ignoreSearch: true }))) { complete = false; break; } }
    if (complete) {
      const ks = await caches.keys();
      await Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)).catch(() => {}); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || Response.error()))
  );
});
