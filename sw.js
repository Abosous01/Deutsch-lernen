// Работа без интернета: сначала сеть (чтобы обновления приходили сразу), при неудаче сохранённая копия
// Число в конце совпадает с версией в version.json: новая версия скачивает все файлы заново
const CACHE = 'deutsch-lernen-5';
const FILES = [
  './', 'css/app.css', 'js/theme.js', 'js/app.js', 'js/store.js', 'js/parser.js', 'js/builtin.js', 'js/study.js', 'js/ui.js', 'js/speech.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('deutsch-lernen-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  // проверка обновлений должна видеть сервер, а не сохранённую копию
  if (/\/(version\.json|words\/[^/]*)$/.test(url.pathname)) return;
  const page = request.mode === 'navigate', key = page ? './' : request;
  const net = fetch(page ? './' : request, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); }
    return res;
  });
  e.respondWith((async () => {
    const saved = await caches.match(key, { ignoreSearch: true });
    if (!saved) return net;
    // при медленной сети не ждём дольше трёх секунд
    const slow = new Promise(r => setTimeout(r, 3000, saved.clone()));
    return Promise.race([net.then(r => (r.ok ? r : saved)).catch(() => saved), slow]);
  })());
});
