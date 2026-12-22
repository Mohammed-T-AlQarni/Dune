// Offline support: the app shell is cached so the reader works without a connection.
const CACHE = 'arrakis-v2';
const SHELL = ['./', 'index.html', 'css/app.css?v=2', 'css/fonts.css?v=2', 'js/app.js?v=2', 'js/db.js?v=2', 'js/extract.js?v=2', 'js/lore.js?v=2', 'js/audio.js?v=2', 'js/map.js?v=2',
  'fonts/atkinson-hyperlegible-latin-400-italic.woff2', 'fonts/atkinson-hyperlegible-latin-400-normal.woff2', 'fonts/atkinson-hyperlegible-latin-700-normal.woff2', 'fonts/cinzel-latin-400-normal.woff2', 'fonts/cinzel-latin-600-normal.woff2', 'fonts/eb-garamond-latin-400-italic.woff2', 'fonts/eb-garamond-latin-400-normal.woff2', 'fonts/eb-garamond-latin-600-normal.woff2', 'fonts/inter-latin-wght-normal.woff2', 'fonts/literata-latin-wght-italic.woff2', 'fonts/literata-latin-wght-normal.woff2',
  'vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Fonts and the PDF engine never change: use the saved copy. Everything else: newest version first, saved copy when offline.
  const fixed = /\/(fonts|vendor)\//.test(url.pathname);
  const keep = res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; };
  const saved = () => caches.match(e.request);
  const fresh = () => fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }).then(keep);
  e.respondWith(fixed ? saved().then(r => r || fresh()) : fresh().catch(() => saved().then(r => r || caches.match('index.html'))));
});
