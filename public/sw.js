// Retire only the old Estante app-shell cache; installation uses the manifest.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  try {
    const names = await caches.keys();
    await Promise.allSettled(names.filter((name) => name.startsWith("estante-static-")).map((name) => caches.delete(name)));
    await self.clients.claim();
  } finally {
    await self.registration.unregister();
  }
})()));
