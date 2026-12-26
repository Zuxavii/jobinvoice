/* JobInvoice service worker — offline cache */
const CACHE = "ji-v27";
const ASSETS = ["./", "./index.html", "./app.html", "./tutorial.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-180.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(err => console.warn("JobInvoice SW: install cache failed", err)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* CDN + Firebase pass through untouched */

  if (req.mode === "navigate") {
    /* network first so updates arrive when online; cached copy when offline */
    e.respondWith(
      fetch(req)
        .then(res => {
          if(res.ok){ const cp = res.clone(); caches.open(CACHE).then(c => c.put(req.url, cp)); }
          return res;
        })
        .catch(() => caches.match(req.url).then(hit => hit || caches.match("./app.html")))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if(res.ok){ const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return res;
    }))
  );
});