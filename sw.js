// v962: كل نشر كان بيعمل كاش جديد فيعيد تنزيل الأيقونات والخطوط كلها (٧٣٠ ك.ب) مع كل فتح بعد تصحيح — بقت بتتنقل من الكاش القديم بدل ما تنزل تاني
// v963: نفس كود v962 — النشر ده لقياس تكلفة الفتح بعد النشر على الجهاز
const CACHE = 'sahih-v965';
// v573: بيانات الأحاديث في كاش مستقل عن رقم الإصدار — كل نشر جديد كان بيعيد تنزيل ٤٫٦ ميجا لكل مستخدم
const DATA = 'sahih-data-v1';
// ملفات بتتغيّر مع كل تصحيح: تُحدَّث دايمًا عند تثبيت نسخة جديدة
const CHANGING = ['./', './index.html', './app.js', './pbounds.js', './isnad.js', './style.css', './manifest.webmanifest'];
// ملفات ثابتة ما بتتغيّرش: تُنزَّل مرة واحدة بس على الجهاز، وما بتنزلش تاني مع كل نشر
const STATIC = ['./logo.webp', './salawat.ttf', './LaylaThuluth.woff2', './Tajawal-Bold.ttf', './icons/icon-192.webp', './icons/icon-512.webp', './icons/maskable-192.webp', './icons/maskable-512.webp'];
const FILES = CHANGING.concat(STATIC);
const DATA_FILES = ['./dman.json', './d0.gz', './d1.gz', './d2.gz', './d3.gz', './d4.gz', './d5.gz', './d6.gz', './d7.gz', './index.json', './rebuild1.json', './alt.json', './hidden.json', './weak.json', './alias.json', './narr.json', './isnad.js'];
const isData = (u) => DATA_FILES.some((f) => u.pathname.endsWith(f.slice(1)));
// files the app cannot start without: a cache missing any of these must never replace a working one
const CORE = ['./index.html', './app.js', './pbounds.js', './style.css', './dman.json', './d0.gz', './index.json', './hidden.json'];
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const d = await caches.open(DATA);
    // v962: الملفات الثابتة تُنزَّل مرة واحدة؛ لو موجودة في كاش الهيكل ما بنعيدش تنزيلها مع كل نشر
    await Promise.all(STATIC.map(async (f) => {
      try {
        if (await c.match(f, { ignoreSearch: true })) return;
        const m = await caches.match(f, { ignoreSearch: true });
        if (m) { await c.put(f, m); return; }
        await c.add(f);
      } catch (err) {}
    }));
    // الملفات المتغيّرة: تُحدَّث في نفس الكاش الثابت
    await Promise.all(CHANGING.map(async (f) => {
      try {
        const r = await fetch(f, { cache: 'reload' });
        if (r && r.ok) await c.put(f, r);
      } catch (err) {
        try { if (!(await c.match(f, { ignoreSearch: true }))) await c.add(f); } catch (e2) {}
      }
    }));
    // البيانات: تنزيل مرة واحدة بس؛ بعد كده كاش البيانات بيفضل ويُحدَّث من الشبكة عند الاستخدام
    await Promise.all(DATA_FILES.map(async (f) => {
      try { if (await d.match(f, { ignoreSearch: true })) return; await d.add(f); } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const d = await caches.open(DATA);
    let complete = true;
    for (const f of CORE) {
      if (!(await c.match(f, { ignoreSearch: true })) && !(await d.match(f, { ignoreSearch: true }))) { complete = false; break; }
    }
    if (complete) {
      const ks = await caches.keys();
      await Promise.all(ks.filter((k) => k !== CACHE && k !== DATA).map((k) => caches.delete(k)));
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  // v960: الملفات الثابتة (الهيكل) تُخدَم من الكاش فورًا وتُحدَّث في الخلفية — الفتح بقى ما بيستناش الشبكة.
  // بيانات الأحاديث تفضل من الشبكة أولًا عشان أي تصحيح منشور يوصل في نفس الفتح.
  if (!isData(u)) {
    e.respondWith((async () => {
      const hit = await caches.match(e.request, { ignoreSearch: true, cacheName: CACHE });
      const net = fetch(e.request, { cache: 'no-cache' }).then((r) => {
        if (r && r.ok && r.status === 200) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)).catch(() => {}); }
        return r;
      }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      const r = await net;
      return r || (await caches.match(e.request, { ignoreSearch: true })) || Response.error();
    })());
    return;
  }
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((r) => {
      if (r && r.ok && r.status === 200) { const cp = r.clone(); caches.open(DATA).then((c) => c.put(e.request, cp)).catch(() => {}); }
      return r;
    }).catch(async () => {
      const hit = (await caches.match(e.request, { ignoreSearch: true, cacheName: DATA })) || (await caches.match(e.request, { ignoreSearch: true }));
      return hit || Response.error();
    })
  );
});
