/* Mon Maquis — ouverture instantanée + fonctionnement hors connexion.
   Stratégie « cache d'abord, mise à jour en arrière-plan » :
   - l'application s'ouvre tout de suite depuis la copie gardée dans l'appareil (aucune attente réseau) ;
   - en parallèle, la dernière version est téléchargée et gardée pour la prochaine ouverture ;
   - l'application affiche alors elle-même « Nouvelle version disponible » (voir index.html). */
const CACHE = 'mon-maquis-v4';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, {cache: 'reload'})).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  if (u.searchParams.has('_')) return; /* vérification de mise à jour : toujours directement sur le réseau */
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req, {ignoreSearch: true});
    const refresh = fetch(req, {cache: 'no-cache'}).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(refresh); return cached; }
    const res = await refresh;
    return res || (await cache.match('./index.html')) || Response.error();
  }));
});
