/*
 * ==========================================
 * POS APP SHELL — offline service worker
 * ==========================================
 *
 * - built assets under /apps/pos/ (hashed
 *   names): cache first
 * - the page itself (navigations / index.html):
 *   network first, cached copy when offline
 * - /api/ and anything not GET: never cached
 *
 * Bump VERSION to drop old caches.
 */
const VERSION = "pos-shell-v1";
const BASE = "/apps/pos/";
const INDEX = `${BASE}index.html`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.add(new Request(BASE, { cache: "reload" })).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("pos-shell-") && key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.includes("/api/v1/")) return;
  if (!url.pathname.startsWith(BASE)) return;

  const isPage = request.mode === "navigate" || url.pathname === BASE || url.pathname === INDEX;

  if (isPage) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();

            void caches.open(VERSION).then((cache) => cache.put(BASE, copy));
          }

          return response;
        })
        .catch(() => caches.match(BASE).then((cached) => cached || caches.match(INDEX)).then((cached) => cached || Response.error())),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();

            void caches.open(VERSION).then((cache) => cache.put(request, copy));
          }

          return response;
        }),
    ),
  );
});
