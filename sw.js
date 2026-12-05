// 오프라인용 앱 셸 캐시. 파일 목록이 바뀌면 VERSION을 올리면 됨.
const VERSION = 'v12';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/config.js', 'js/db.js', 'js/stats.js', 'js/backup.js', 'js/recommend.js', 'js/store.js', 'js/dumbbell.js', 'js/generator.js', 'js/views/setup.js', 'js/views/coach.js', 'js/views/interval.js', 'js/photos.js', 'js/guides.js', 'js/sync.js', 'js/vendor/anthropic.js',
  'js/views/picker.js', 'js/views/workout.js', 'js/views/history.js', 'js/views/routines.js', 'js/views/exercises.js', 'js/views/stats.js', 'js/views/me.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
// 캐시 먼저 보여주고(오프라인·빠름) 뒤에서 새 버전 받아둠 → 다음에 열 때 반영
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
