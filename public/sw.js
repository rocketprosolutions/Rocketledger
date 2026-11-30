// RocketLedger service worker — enables PWA installability.
//
// Strategy: network-first for navigations (always fetch latest HTML so a
// new deploy never serves a stale shell that references missing JS chunks),
// cache-first for hashed static assets (content-addressed, safe to serve
// stale). On activate, purge ALL old caches so a new SW never serves
// chunks from the previous deployment. Listens for a SKIP_WAITING message
// so the app can force an immediate update without waiting for all tabs
// to close.

const CACHE = "rocketledger-v11";
const PRECACHE = ["/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE).catch(() => {})),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Purge every cache that isn't the current version — this is what
  // guarantees a freshly-activated SW never serves a JS chunk from the
  // previous deployment (the cause of "This page didn't load" on mobile).
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

// Allow the page to force this SW to activate immediately (no waiting for
// all tabs to close). Used by the app after detecting a stale install.
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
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
    // script hashes resolve. Only fall back to the cached response for THIS
    // exact URL when offline — never fall back to a generic "/" shell,
    // which can serve the wrong cached document for a deep link.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request)),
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