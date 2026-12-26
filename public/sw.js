// Network first, so stock and prices are never served stale while online.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) { const copy = response.clone(); caches.open("kcet-v1").then((c) => c.put(request, copy)); }
        return response;
      })
      .catch(async () => (await caches.match(request)) ?? Response.error()),
  );
});
