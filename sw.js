/*
 * Kitap Köşesi — çevrimdışı çalışma.
 * Uygulama dosyaları önbelleğe alınır; internet yokken de açılır.
 * Kitap kapakları görüldükçe önbelleğe alınır. Kitap araması her zaman internetten yapılır.
 * Not: Kayıtların kendisi burada değil, tarayıcının yerel deposunda (localStorage) tutulur.
 */
const VERSION = 'v9';
const APP_CACHE = `kk-app-${VERSION}`;
const COVER_CACHE = 'kk-covers';
const FONT_CACHE = 'kk-fonts';
const APP_FILES = [
  './',
  'index.html',
  'css/style.css',
  'js/core.js',
  'js/store.js',
  'js/bookApi.js',
  'js/art.js',
  'js/drag.js',
  'js/app.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'img/sahne/oda.webp',
  'img/sahne/berjer.webp',
  'img/sahne/berjer-genis.webp',
  'img/sahne/berjer-dikey.webp',
  'img/sahne/kitapci.webp',
];
const COVER_HOSTS = ['covers.openlibrary.org', 'books.google.com', 'books.googleusercontent.com', 'archive.org', 'images-na.ssl-images-amazon.com', 'm.media-amazon.com'];
const MAX_COVERS = 400;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP_CACHE).then((c) => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('kk-app-') && k !== APP_CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function trimCache(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

// uygulama dosyaları: önce ağ (güncel sürüm), ağ yoksa önbellek
async function networkFirst(request) {
  const cache = await caches.open(APP_CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    if (request.mode === 'navigate') return cache.match('index.html');
    throw e;
  }
}

// kapaklar ve yazı tipleri: önce önbellek
async function cacheFirst(request, name, max) {
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok || res.type === 'opaque') {
    cache.put(request, res.clone());
    if (max) trimCache(name, max);
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(req));
  } else if (COVER_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith('.' + h)) && req.destination === 'image') {
    event.respondWith(cacheFirst(req, COVER_CACHE, MAX_COVERS));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(req, FONT_CACHE));
  }
  // kitap arama API'leri: tarayıcıya bırak (her zaman canlı)
});
