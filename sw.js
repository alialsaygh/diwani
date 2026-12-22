// يجعل التطبيق يعمل بدون إنترنت: الشبكة أولاً للتطبيق حتى تصل التحديثات، والذاكرة أولاً للخطوط
const CACHE = 'diwani-1';
const FILES = ['./', 'index.html', 'manifest.json', 'css/app.css',
  ...['ui', 'model', 'store', 'shape', 'layout', 'pdf', 'docx', 'guide'].map(n => `js/${n}.js`),
  'vendor/hb.js', 'vendor/harfbuzz.js', 'vendor/harfbuzz.wasm',
  ...['amiri-r.ttf', 'amiri-b.ttf', 'scheh-r.ttf', 'scheh-b.ttf', 'naskh-r.ttf', 'naskh-b.ttf', 'ruqaa-b.ttf', 'kufi-b.ttf', 'ui-arabic-400.woff2', 'ui-arabic-700.woff2', 'ui-latin-400.woff2', 'ui-latin-700.woff2'].map(n => `fonts/${n}`),
  ...['icon-180.png', 'icon-192.png', 'icon-512.png'].map(n => `icons/${n}`),
  ...[1, 2, 3, 4, 5].map(n => `guide/${n}.webp`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('diwani-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const store = r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(q => q.put(e.request, c)); } return r; };
  const hit = () => caches.match(e.request, { ignoreSearch: true });
  if (/\/(fonts|vendor|icons)\//.test(u.pathname)) { e.respondWith(hit().then(r => r || fetch(e.request).then(store))); return; }
  const slow = new Promise(ok => setTimeout(ok, 4000)).then(hit);
  const net = fetch(e.request, { cache: 'no-cache' }).then(store);
  e.respondWith(Promise.race([net, slow.then(r => r || net)]).catch(async () => (await hit()) || (e.request.mode === 'navigate' && await caches.match('./')) || Response.error()));
});
