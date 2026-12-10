/* Application pour ortho — fonctionnement sans Internet : tous les fichiers sont gardés dans la tablette.
   Changer VERSION à chaque modification d'un fichier pour que la tablette prenne la nouvelle version. */
const VERSION = 'ortho-v2';
const FICHIERS = ['./', './index.html', './style.css', './calcul.js', './donnees.js', './app.js',
  './manifest.webmanifest', './icone-192.png', './icone-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((k) => k.startsWith('ortho-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
