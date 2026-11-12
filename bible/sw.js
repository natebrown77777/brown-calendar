/* Good Fruit Bible service worker: keeps the app working offline. The book itself lives in IndexedDB on the phone. */
const CACHE = "gf-bible-v1";
const SHELL = ["./", "index.html", "app.js", "epub.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("gf-bible-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Cache first so it opens instantly and offline; refresh in the background so updates arrive on the next open.
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const k = req.mode === "navigate" ? "index.html" : req;
    const cached = await cache.match(k, { ignoreSearch: req.mode === "navigate" });
    const net = fetch(req).then(r => { if (r && r.ok) cache.put(k, r.clone()); return r; }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    return (await net) || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
  })());
});
