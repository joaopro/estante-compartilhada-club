const CACHE_NAME = "estante-static-v2";
const APP_SHELL = [
  "/manifest.webmanifest",
  "/pwa-icon.svg",
  "/favicon.svg",
  "/offline.html",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("estante-static-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || /auth|supabase/i.test(url.pathname)) return;

  // HTML and server-rendered routes always try the network first. When offline,
  // show a clear fallback instead of a broken or stale authenticated screen.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) return response;
        return caches.match("/offline.html").then((fallback) => fallback || response);
      }).catch(async () => {
        const fallback = await caches.match("/offline.html");
        return fallback || new Response("Você está sem conexão.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }),
    );
    return;
  }

  if (!["script", "style", "font", "image"].includes(request.destination)) return;

  // Cache only same-origin static assets. Never cache API, auth or personal data.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
