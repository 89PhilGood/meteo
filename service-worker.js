const CACHE_NAME = "dailyhub-philgood-shell-v41";

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const shellRequest = new Request(self.registration.scope, { cache: "reload" });
    const response = await fetch(shellRequest);
    if (!response || !response.ok) throw new Error("App shell could not be cached");
    await cache.put(shellRequest, response.clone());
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => (key.startsWith("dailyhub-philgood-shell-") || ["meteo-shell-v16", "meteo-shell-v17", "meteo-shell-v18"].includes(key)) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  const dataRequest = /\/(fuel-prices|kyiv-news|kyiv-district-news)\.json$/.test(url.pathname);
  const appAsset = /\/(manifest\.webmanifest|favicon\.svg|brand-full\.svg|favicon-16\.png|favicon-32\.png|apple-touch-icon\.png|android-icon-192\.png|android-icon-512\.png|android-icon-maskable-512\.png)$/.test(url.pathname);
  const kyivSceneAsset = /\/assets\/kyiv-scenes\/(winter-(morning|day|night|snowday|snownight)|(spring|summer|autumn)-(day|night))-(compact|wide)\.jpg$/.test(url.pathname);
  if (kyivSceneAsset) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      const response = await fetch(request);
      if (response && response.ok) { try { await cache.put(request, response.clone()); } catch (cacheError) {} }
      return response;
    })());
    return;
  }
  if (appAsset) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(new Request(request, { cache: "no-store" }));
        if (response && response.ok) {
          try { await cache.put(request, response.clone()); } catch (cacheError) {}
          return response;
        }
        const cached = await cache.match(request, { ignoreSearch: true });
        return cached || response;
      } catch (error) {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }
  if (dataRequest) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cacheKey = new Request(url.origin + url.pathname);
      try {
        const response = await fetch(new Request(request, { cache: "no-store" }));
        if (!response || !response.ok) throw new Error("Data feed request failed");
        const storedHeaders = new Headers(response.headers);
        storedHeaders.set("X-DailyHub-Cached-At", String(Date.now()));
        const storedResponse = new Response(response.clone().body, {
          status: response.status,
          statusText: response.statusText,
          headers: storedHeaders
        });
        try { await cache.put(cacheKey, storedResponse); } catch (cacheError) {}
        return response;
      } catch (error) {
        const cached = await cache.match(cacheKey);
        if (cached) {
          const headers = new Headers(cached.headers);
          headers.set("X-DailyHub-Cache", "stale");
          return new Response(cached.body, {
            status: cached.status,
            statusText: cached.statusText,
            headers
          });
        }
        throw error;
      }
    })());
    return;
  }

  if (request.mode !== "navigate") return;
  event.respondWith((async () => {
    try {
      const response = await fetch(new Request(request, { cache: "no-store" }));
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        try { await cache.put(request, response.clone()); } catch (cacheError) {}
        return response;
      }
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      const appShell = await cache.match(self.registration.scope);
      if (appShell) return appShell;
      if (response) return response;
    } catch (error) {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      const appShell = await cache.match(self.registration.scope);
      if (appShell) return appShell;
      return new Response("Нет подключения к интернету. Откройте приложение позже.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  })());
});
