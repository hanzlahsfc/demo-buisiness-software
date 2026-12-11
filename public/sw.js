/*
  Self-retiring service worker.

  The previous app on this domain (TikkaPOS) installed a Workbox service
  worker at this exact URL with a NavigationRoute that served its cached
  index.html for every navigation. After the domain moved to this app,
  browsers that had visited the old demo kept getting the old cached app
  (the one with #/dashboard) until a hard reload.

  This file replaces that worker: on activation it deletes all caches,
  unregisters itself and reloads every open tab so the real app loads
  from the network. It is intentionally never registered by this app.
*/

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      } catch {
        /* cache storage unavailable */
      }

      try {
        await self.registration.unregister();
      } catch {
        /* already unregistered */
      }

      try {
        const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const client of clients) {
          try {
            await client.navigate(client.url);
          } catch {
            /* tab may already be closing */
          }
        }
      } catch {
        /* no clients to reload */
      }
    })(),
  );
});

self.addEventListener("fetch", () => {
  /* never intercept requests */
});
