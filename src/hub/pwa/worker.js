/* global HUB_CACHE_VERSION, HUB_STATIC_ASSETS */
// Build values are prepended by the prerender script. Only this allowlist can
// enter Cache Storage, even when Hub pages make other same-origin requests.
const cachePrefix = "jm-hub-pwa-";
const cacheName = `${cachePrefix}${HUB_CACHE_VERSION}`;
const offlinePage = "/jm-hub-offline.html";
const fallbackAssets = [offlinePage, "/jm-hub-icons/icon-192.png"];
const staticAssets = new Set([...HUB_STATIC_ASSETS, ...fallbackAssets]);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(fallbackAssets.map((url) => new Request(url, { cache: "reload" })))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(cachePrefix) && key !== cacheName).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "JM_HUB_ACTIVATE_UPDATE") event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate" && (url.pathname === "/hub" || url.pathname.startsWith("/hub/"))) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.status < 500) return response;
      } catch {
        // Network unavailable. The fallback contains only static help.
      }
      const cache = await caches.open(cacheName);
      const fallback = await cache.match(offlinePage);
      // Vercel's clean URLs may redirect the HTML asset when it is cached.
      // A fresh response can be used for a navigation with manual redirect mode.
      return fallback ? new Response(fallback.body, {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      }) : new Response("JM Hub is offline.", { status: 503 });
    })());
    return;
  }

  if (url.search || !staticAssets.has(url.pathname) || request.headers.has("Authorization")) return;
  if (!["script", "style", "font", "image", "worker"].includes(request.destination)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    const contentType = response.headers.get("content-type") ?? "";
    const cacheControl = response.headers.get("cache-control") ?? "";
    if (response.ok && !response.redirected && !contentType.includes("text/html") && !/private|no-store/i.test(cacheControl)) {
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  })());
});

const notificationCategories = {
  task_due: ["A task deadline is coming up.", "/hub/tasks"],
  task_overdue: ["You have an overdue task.", "/hub/tasks"],
  task_assigned: ["A task has been assigned to you.", "/hub/tasks"],
  meeting: ["A scheduled meeting starts soon.", "/hub/calendar"],
  invoice_due: ["An invoice payment is due soon.", "/hub/finance"],
  invoice_outstanding: ["An invoice payment is outstanding.", "/hub/finance"],
  briefing: ["Your daily briefing is ready.", "/hub/my-day"],
};

self.addEventListener("push", (event) => {
  let payload;
  try { payload = event.data?.json(); } catch { return; }
  if (!payload || !Object.hasOwn(notificationCategories, payload.category) || !/^[a-f0-9]{32}$/.test(payload.tag)) return;
  const [body] = notificationCategories[payload.category];
  event.waitUntil(self.registration.showNotification("JM Hub", {
    body, tag: payload.tag, icon: "/jm-hub-icons/icon-192.png", data: { category: payload.category },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const category = event.notification.data?.category;
  if (!Object.hasOwn(notificationCategories, category)) return;
  const url = new URL(notificationCategories[category][1], self.location.origin).href;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = clients.find((client) => client.url === url);
    if (existing) return existing.focus();
    // Preserve unsaved work in an open Hub window when an alert points elsewhere.
    return self.clients.openWindow(url);
  })());
});
