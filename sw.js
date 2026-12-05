// 오프라인용 앱 셸 캐시. 파일을 바꾸면 VERSION을 올려야 새 버전이 받아짐.
const VERSION = 'v1';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/config.js', 'js/db.js', 'js/stats.js', 'js/backup.js', 'manifest.webmanifest', 'icon.svg'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => e.respondWith(caches.match(e.request).then((r) => r ?? fetch(e.request))));
