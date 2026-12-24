// 오프라인용 앱 셸 캐시. 파일 목록이 바뀌면 VERSION을 올리면 됨.
const VERSION = 'v231';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/config.js', 'js/db.js', 'js/stats.js', 'js/backup.js', 'js/recommend.js', 'js/ppl.js', 'js/aiplan.js', 'js/fastai.js', 'js/nutriai.js', 'js/store.js', 'js/keepview.js', 'js/jumplog.js', 'js/dumbbell.js', 'js/generator.js', 'js/gymroutine.js', 'js/rotate.js', 'js/warmup.js', 'js/superset.js', 'js/cues.js', 'js/stickman.js', 'js/exanim.js', 'js/exart.js', 'js/muscles.js', 'js/views/setup.js', 'js/views/coach.js', 'js/views/interval.js', 'js/photos.js', 'js/guides.js', 'js/bench.js', 'js/sync.js', 'js/syncerr.js', 'js/merge.js', 'js/vendor/anthropic.js',
  'js/views/picker.js', 'js/views/exinfo.js', 'js/views/workout.js', 'js/views/history.js', 'js/views/routines.js', 'js/views/exercises.js', 'js/views/stats.js', 'js/views/diet.js', 'js/foods.js', 'js/nutrition.js', 'js/ingredients.js', 'js/popular-recipes.js', 'js/fridge.js', 'js/shopping.js', 'js/report.js', 'js/views/bodycard.js', 'js/views/bodymap.js', 'js/views/me.js', 'js/remind.js', 'js/foodicon.js', 'js/notes.js', 'js/pasthist.js', 'js/target.js', 'js/share.js', 'js/cardio.js', 'js/single.js', 'js/beep.js', 'js/native.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-512.png', 'fonts/PretendardVariable.woff2'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== ART_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
// 앱이 버전 물으면 답함 (나 탭 제목 옆에 표시)
self.addEventListener('message', (e) => { if (e.data === 'version') e.ports[0]?.postMessage(VERSION); });
// 종목 근육 그림(img/ex/)은 안 바뀌니 한 번 받으면 버전 올라가도 계속 씀 (캐시 먼저)
const ART_CACHE = 'exart-1';
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || !u.pathname.includes('/img/ex/')) return;
  e.respondWith(caches.open(ART_CACHE).then(async (c) => (await c.match(e.request)) || fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; })));
});
// 앱 파일은 폰에 저장된 걸 바로 씀(캐시 먼저). 배포 때 VERSION이 바뀌면 새 캐시를 통째로 받아 둠.
// 캐시에 없는 것만 네트워크로 받아 저장하고, 끊기면 오래된 캐시라도 씀.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin || e.request.url.includes('/img/ex/')) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    } catch (err) { return Response.error(); }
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
