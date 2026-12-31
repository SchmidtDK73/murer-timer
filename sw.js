// Nyeste udgave fra nettet; uden net bruges den gemte. Hæv VERSION, når filer ændres.
const VERSION = 'murertimer-5';
const FILER = ['./', 'index.html', 'styles.css', 'app.js', 'baggrund.jpg', 'manifest.webmanifest', 'icons/navn-180.png', 'icons/navn-192.png', 'icons/navn-512.png', 'icons/navn-rund-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILER.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(n => Promise.all(n.filter(x => x.startsWith('murertimer-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
async function hent(req) {
  const c = await caches.open(VERSION), gemt = await c.match(req, { ignoreSearch: true });
  const net = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  if (!gemt) return net;
  net.catch(() => {});
  // Dårligt net på byggepladsen: vent højst 3 sekunder
  return Promise.race([net.catch(() => gemt), new Promise(r => setTimeout(() => r(gemt), 3000))]);
}
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(hent(e.request));
});
