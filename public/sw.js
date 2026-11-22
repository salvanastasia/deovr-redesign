/*
 * DeoVR image cache. Posters, thumbnails, avatars and environment panoramas are served
 * cache-first from Cache Storage, so a repeat visit (or the same poster appearing in the hero,
 * the tunnel, a row and a menu) never re-downloads it. Only same-origin image folders are handled;
 * the app code, API calls and video previews always go to the network.
 */
const CACHE = "deovr-images-v1";
const CACHED = /^\/(posters|thumbs|avatars|env|me)\//;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("deovr-images-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !CACHED.test(url.pathname)) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    }),
  );
});
