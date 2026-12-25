// Keeps the app itself for a start without a connection. Subscriptions are not stored here,
// Firestore has its own copy and deletes it after signing out.
const CACHE = "sublist-1";
const HOME = new URL("./", self.location).href;
const BUILD = new URL("./_next/static/", self.location).href;
const PICTURES = ["./logos/", "./icons/"].map(path => new URL(path, self.location).href);

/** Stores a page with the scripts and styles it needs, and drops those of earlier versions. */
async function keep(response) {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const needed = new Set([...html.matchAll(/\/_next\/static\/[^"'\\\s?)]+/g)].map(([path]) => new URL("." + path, HOME).href));
  const known = await cache.match(HOME);
  if (known && await known.text() === html) return;
  await cache.addAll([...needed]);
  await cache.put(HOME, response);
  for (const request of await cache.keys()) {
    if (request.url.startsWith(BUILD) && !needed.has(request.url)) await cache.delete(request);
  }
}

async function page(event) {
  try {
    const response = await fetch(event.request, { signal: AbortSignal.timeout(4000) });
    if (response.ok && new URL(event.request.url).pathname === new URL(HOME).pathname) event.waitUntil(keep(response.clone()).catch(() => {}));
    return response;
  } catch (error) {
    const stored = await caches.match(HOME);
    if (stored) return stored;
    throw error;
  }
}

async function stored(request) {
  const known = await caches.match(request);
  if (known) return known;
  const response = await fetch(request);
  if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

/** The list of logos and the like: a fresh copy if possible. */
async function fresh(request) {
  try {
    const response = await fetch(request);
    if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
    return response;
  } catch (error) {
    const known = await caches.match(request);
    if (known) return known;
    throw error;
  }
}

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(fetch(HOME, { cache: "no-cache" }).then(keep));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(name => name.startsWith("sublist-") && name !== CACHE).map(name => caches.delete(name))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(HOME)) return;
  if (request.mode === "navigate") event.respondWith(page(event));
  else if ([BUILD, ...PICTURES].some(prefix => request.url.startsWith(prefix))) event.respondWith(stored(request));
  else event.respondWith(fresh(request));
});
