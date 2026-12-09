const C = "edzo-v7";
const FILES = ["./", "index.html", "app.js", "exercises.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "zxing.min.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return; // Open Food Facts: mindig hálózatról
  // Hálózat először (frissítéshez), offline esetén a gyorsítótár
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
