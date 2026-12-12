// 오프라인용 서비스 워커: 파일을 바꿔 올렸다면 아래 버전 숫자를 올려 주세요.
// 인터넷이 되면 항상 새 파일을 먼저 받고, 안 될 때만 저장해 둔 파일을 씀.
const V = 'toeic-vocab-4';
const FILES = ['./', './index.html', './app.js', './words.json', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V)
    .then(c => Promise.all(FILES.map(f => fetch(new Request(f, {cache: 'reload'})).then(res => { if (res.ok) return c.put(f, res); }).catch(() => {}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.origin + url.pathname;
  e.respondWith(fetch(req, {cache: 'no-cache'}).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(key, copy)); }
    return res;
  }).catch(() => caches.match(key, {ignoreSearch: true}).then(hit => hit || caches.match('./index.html'))));
});
