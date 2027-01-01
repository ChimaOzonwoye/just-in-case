const PREFIX = 'just-in-case-';
const CACHE = PREFIX + '__VERSION__';
const FILES = '__FILES__';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))),
    ),
  );
  // Safe to take over at once: an open page has already loaded all its code,
  // and every answer is saved as soon as it is given.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)),
      ),
    ),
  );
});

const saved = (wanted) => caches.open(CACHE).then((cache) => cache.match(wanted, { ignoreVary: true }));

// The page itself comes from the network so that a refresh always shows the
// latest version. A slow or missing connection falls back to the saved copy.
async function openPage() {
  try {
    const response = await fetch('./', { cache: 'no-cache', signal: AbortSignal.timeout(3000) });
    if (response.ok) return response;
  } catch {}
  return (await saved('./')) ?? fetch('./');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    request.mode === 'navigate' ? openPage() : saved(request).then((hit) => hit ?? fetch(request)),
  );
});
