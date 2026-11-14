const CACHE_VERSION = 'sakan-v1';
const OFFLINE_URL = '/offline';
const PRECACHE = [OFFLINE_URL, '/icon/192', '/icon/512'];
const STATIC_PATTERN = /^\/(_next\/static\/|icon\/|apple-icon)/;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE_VERSION);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkWithOfflineFallback(request) {
  try {
    return await fetch(request);
  } catch {
    return (await caches.match(OFFLINE_URL)) ?? Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }
  if (STATIC_PATTERN.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(networkWithOfflineFallback(request));
  }
});

const NOTIFICATION_ICON = '/icon/192';

/** True when the person is already looking at the chat the message belongs to. */
async function isReadingChat(url) {
  const path = new URL(url).pathname;
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  return windows.some(
    (client) =>
      client.focused &&
      client.visibilityState === 'visible' &&
      new URL(client.url).pathname === path,
  );
}

self.addEventListener('push', (event) => {
  const message = event.data ? event.data.json() : null;
  if (!message) {
    return;
  }
  event.waitUntil(
    isReadingChat(message.url).then((reading) =>
      reading
        ? undefined
        : self.registration.showNotification(message.title, {
            body: message.body,
            tag: message.tag,
            renotify: true,
            icon: NOTIFICATION_ICON,
            badge: NOTIFICATION_ICON,
            data: { url: message.url },
          }),
    ),
  );
});

/** Opens the chat: in a tab that is already open when there is one, otherwise in a new one. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (open) {
        return open.focus().then(() => open.navigate(url));
      }
      return self.clients.openWindow(url);
    }),
  );
});
