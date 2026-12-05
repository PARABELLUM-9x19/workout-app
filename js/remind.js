// 매일 운동 알림 (서버 없음). 앱이 요약을 캐시에 적어 두면, 서비스워커가
// 주기적 백그라운드 동기화(설치된 안드로이드 크롬)로 깨어날 때 읽고 알림을 띄움.
import { dayStreak } from './stats.js';

export const META_CACHE = 'deukgeun-meta';
export const META_URL = './__remind';
export const ymd = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

export function remindMeta(state, now = new Date()) {
  const done = state.workouts.filter((w) => w.finished).map((w) => ymd(w.date)).sort();
  const streak = dayStreak(state, now);
  return {
    hour: state.settings.remindHour ?? null,
    lastDay: done.at(-1) ?? null,
    body: streak ? `연속 ${streak}일째야. 끊기기 전에 5분 미니라도 하자.` : '5분 미니라도 하고 출석 찍자.',
  };
}

// sw.js에 같은 규칙이 복사돼 있음 (서비스워커는 모듈을 못 불러옴). 바꾸면 둘 다 바꿀 것.
export function remindDue(meta, now = new Date(), notifiedDay = null) {
  if (meta?.hour == null) return false;
  const t = ymd(now);
  return now.getHours() >= meta.hour && meta.lastDay !== t && notifiedDay !== t;
}

let last = '';
export async function writeRemindMeta(state) {
  if (!self.caches) return;
  const json = JSON.stringify(remindMeta(state));
  if (json === last) return;
  last = json;
  const c = await caches.open(META_CACHE);
  await c.put(META_URL, new Response(json, { headers: { 'content-type': 'application/json' } }));
}

// 알림 켜기: 권한 + 주기적 동기화 등록. 결과 문자열로 상태 알려줌
export async function enableRemind() {
  if (!window.Notification) return 'unsupported';
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return 'denied';
  const reg = await navigator.serviceWorker?.ready;
  if (!reg?.periodicSync) return 'nobg';
  try { await reg.periodicSync.register('remind', { minInterval: 60 * 60 * 1000 }); return 'ok'; } catch { return 'nobg'; }
}
export async function disableRemind() {
  const reg = await navigator.serviceWorker?.ready;
  await reg?.periodicSync?.unregister('remind').catch(() => {});
}
