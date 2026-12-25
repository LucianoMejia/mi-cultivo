/* Mi Cultivo: abre sin internet con lo último consultado. Red primero. */
const VERSION = 'mi-cultivo-v1.1.0', V = '?v=1.1.0';
const BASE = ['./', './index.html', './styles.css' + V, './vendor/leaflet.css', './vendor/leaflet.js', './vendor/geotiff.js?v=3.0.5', ...['nucleo', 'datos', 'dron', 'demo', 'grafica', 'app'].map(f => './js/' + f + '.js' + V), './logo.svg' + V, './manifest.webmanifest', './icon-192.png', './icon-512.png', './og-image.jpg'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mi-cultivo-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const r = e.request; if(r.method !== 'GET' || new URL(r.url).origin !== location.origin) return; e.respondWith(fetch(r).then(x => { if(x.ok){ const c = x.clone(); caches.open(VERSION).then(k => k.put(r, c)); } return x; }).catch(() => caches.match(r, { ignoreSearch: r.mode === 'navigate' }).then(x => x || caches.match('./index.html')))); });
