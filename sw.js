// 오프라인용 앱 셸 캐시. 파일 목록이 바뀌면 VERSION을 올리면 됨.
const VERSION = 'v87';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/config.js', 'js/db.js', 'js/stats.js', 'js/backup.js', 'js/recommend.js', 'js/store.js', 'js/dumbbell.js', 'js/generator.js', 'js/rotate.js', 'js/warmup.js', 'js/stickman.js', 'js/views/setup.js', 'js/views/coach.js', 'js/views/interval.js', 'js/photos.js', 'js/guides.js', 'js/sync.js', 'js/merge.js', 'js/vendor/anthropic.js',
  'js/views/picker.js', 'js/views/workout.js', 'js/views/history.js', 'js/views/routines.js', 'js/views/exercises.js', 'js/views/stats.js', 'js/views/diet.js', 'js/foods.js', 'js/nutrition.js', 'js/ingredients.js', 'js/fridge.js', 'js/report.js', 'js/views/bodycard.js', 'js/views/bodymap.js', 'js/views/me.js', 'js/remind.js', 'js/share.js', 'js/cardio.js', 'js/single.js', 'js/beep.js', 'js/native.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-512.png', 'fonts/PretendardVariable.woff2'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
// 온라인이면 항상 새 버전(네트워크 먼저), 끊겼거나 4초 넘으면 캐시로
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const net = fetch(e.request, { cache: 'no-cache' }).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; });
    const late = new Promise((ok) => setTimeout(ok, 4000));
    const res = await Promise.race([net.catch(() => null), late]);
    return res || (await c.match(e.request, { ignoreSearch: true })) || net;
  }));
});
// 매일 운동 알림: 앱이 캐시에 적어 둔 요약(js/remind.js)을 보고 오늘 아직이면 한 번 알림
const META_CACHE = 'deukgeun-meta';
const ymd = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
async function checkRemind() {
  const c = await caches.open(META_CACHE);
  const meta = await (await c.match('./__remind'))?.json().catch(() => null);
  const notified = await (await c.match('./__notified'))?.text();
  const now = new Date(), t = ymd(now);
  // js/remind.js remindDue와 같은 규칙
  if (meta?.hour == null || now.getHours() < meta.hour || meta.lastDay === t || notified === t) return;
  await c.put('./__notified', new Response(t));
  await self.registration.showNotification('오늘 운동 아직이야', { body: meta.body, tag: 'remind', icon: 'icon-180.png', data: { url: './#today' } });
}
self.addEventListener('periodicsync', (e) => { if (e.tag === 'remind') e.waitUntil(checkRemind()); });

// 타이머 알림 누르면 앱으로 돌아감
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => (cs[0] ? cs[0].focus() : self.clients.openWindow(e.notification.data?.url || './'))));
});
