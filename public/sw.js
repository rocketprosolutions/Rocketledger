// RocketLedger service worker — enables PWA installability.
// Network-first for navigation requests so a deployed update never serves a
// stale cached shell that references missing JS chunks (which would make the
// app throw the "This page didn't load" error boundary on mobile). Cache-first
// for static assets, which have content-hashed URLs and are safe to serve stale.

const CACHE = "rocketledger-v2";
const PRECACHE = ["/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE).catch(() => {})),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Only handle same-origin GETs; let the network handle cross-origin.
  if (url.origin !== self.location.origin) return;

  const isNavigation =
    request.mode === "navigate" || request.destination === "document";

  if (isNavigation) {
    // Network-first: always fetch the latest HTML so a new deployment's
    // script hashes resolve. Only fall back to the cached shell when offline.
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cache a fresh copy for offline use later.
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match("/"))),
    );
    return;
  }

  // Cache-first for hashed static assets (JS/CSS/fonts/images). These URLs
  // are content-addressed, so a cache hit is always the right bytes.
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request)
          .then((response) => {
            if (response.ok) {
              const clone = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => cached),
    ),
  );
});