// Guarda la aplicación y los textos para usarlos sin conexión.
// Las teselas de OpenStreetMap NO se guardan: su política de uso no permite descargas masivas.
const V = 'bcn-v10';
const CORE = ['./', 'index.html', 'css/styles.css', 'js/app.js', 'js/audio.js', 'js/icons.js', 'js/illustrations.js', 'js/map.js', 'js/motion.js', 'js/store.js', 'js/voz.js', 'data/route-data.json', 'data/base-map.json',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'fonts/federo.woff2', 'fonts/atkinson.woff2', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(V); await c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))); // sin pasar por la copia temporal del navegador
  // Las fotos se guardan también, pero un fallo en una no impide instalar la aplicación
  const d = await (await c.match('data/route-data.json')).json();
  const fotos = d.places.flatMap(p => [p.photo, ...p.detail_photos].filter(Boolean).flatMap(f => [f.file, f.thumb]));
  await Promise.allSettled(fotos.map(f => c.add(f))); await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Fotos, tipografías y Leaflet no cambian entre versiones: salen de la copia guardada, sin esperar a la red.
  // El resto, primero la red, para recibir cambios; si falla o tarda más de 3 s, la copia guardada.
  e.respondWith((async () => {
    const cache = await caches.open(V), hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit && /\/(fotos|fonts|icons|vendor)\//.test(u.pathname)) return hit;
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    if (!hit) return net.catch(async () => e.request.mode === 'navigate' ? (await cache.match('index.html')) : Response.error());
    return Promise.race([net.catch(() => hit), new Promise(r => setTimeout(() => r(hit), 3000))]);
  })());
});
