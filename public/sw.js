/**
 * MacroBrain Service Worker
 *
 * Phase 0: a minimal, safe service worker that enables PWA installability and
 * provides a tiny app-shell cache + offline fallback. Richer runtime caching
 * (API responses, food images) is layered on in later phases.
 */

const CACHE_VERSION = "macrobrain-v1";
const APP_SHELL = ["/", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key)),
        ),
      ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Only handle GET requests; never cache Supabase/API mutations.
  if (request.method !== "GET") return;

  // Network-first for page navigations so users always get fresh data when
  // online, with a cached shell fallback when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/").then((r) => r || Response.error())),
    );
    return;
  }

  // Cache-first for same-origin static assets.
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request)),
    );
  }
});
