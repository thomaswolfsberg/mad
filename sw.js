// Appens egne filer gemmes, så den åbner uden net. Kun lagre med appens eget navn må slettes.
const FORNAVN = 'mad-opskrifter-';
const CACHE = FORNAVN + '1.5.0';
const FILER = ['./', 'index.html', 'style.css', 'app.js', 'kerne.js', 'nemlig.js', 'varer.json', 'aflaes.js', 'lager.js', 'manifest.webmanifest', 'ikon-192.png', 'ikon-512.png', 'ikon-512-maske.png', 'vendor/tesseract.min.js', 'vendor/worker.min.js', 'vendor/dan.traineddata.gz'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILER.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((navne) => Promise.all(navne.filter((n) => n.startsWith(FORNAVN) && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const gemt = await c.match(e.request, { ignoreSearch: true });
    if (gemt) return gemt;
    const svar = await fetch(e.request);
    // Tekstlæserens kerne findes i tre udgaver. Den, telefonen vælger, gemmes første gang.
    if (svar.ok && u.pathname.includes('/vendor/')) await c.put(e.request, svar.clone()).catch(() => {});
    return svar;
  })());
});
