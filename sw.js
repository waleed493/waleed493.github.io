// Service worker for «أفق المعرفة» — generated into public/sw.js by
// scripts/build.mjs with the build id stamped in. Do not edit the
// generated file; edit this template.
//
// Goal: entering the site always shows the latest deployed content.
// GitHub Pages serves HTML with cache headers that let browsers keep a
// stale copy, so navigations here are network-first: fresh HTML whenever
// online, cached copy only as an offline fallback. Hashed build assets
// (_next/static) are immutable, so they are cache-first. The private
// /admin dashboard is never intercepted.
const BUILD_ID = "my3b6umh-e756027f";
const PAGES_CACHE = `ofoq-pages-${BUILD_ID}`;
const ASSETS_CACHE = `ofoq-assets-${BUILD_ID}`;
const CURRENT_CACHES = [PAGES_CACHE, ASSETS_CACHE];

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => !CURRENT_CACHES.includes(name))
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const home = await cache.match("/", { ignoreSearch: true });
    if (home) return home;
    throw new Error("offline and nothing cached");
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(ASSETS_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never touch the private dashboard or the version marker.
  if (url.pathname.startsWith("/admin")) return;
  if (url.pathname === "/version.json") return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (/\.(?:svg|png|jpe?g|webp|gif|ico|css|js|woff2?)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
