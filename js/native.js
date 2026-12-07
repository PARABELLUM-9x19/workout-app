// 안드로이드 앱(APK, native/)으로 열렸을 때만 켜지는 알림. 크롬·홈 화면 설치에서는 아무 일도 안 함.
// 폰이 정해진 시각에 직접 알림을 띄우므로 앱을 닫아도 온다. (Capacitor 로컬 알림 플러그인, 번들 없이 window.Capacitor로 접근)
import { remindMeta, ymd } from './remind.js';

const LN = () => (window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.LocalNotifications : null);
export const isNative = () => !!LN();

const REST_ID = 1;
const DAILY_IDS = [100, 101, 102, 103, 104, 105, 106]; // 앞으로 7일치 한 번씩

export async function askPermission() {
  const n = LN();
  if (!n) return 'unsupported';
  try {
    let p = await n.checkPermissions();
    if (p.display !== 'granted') p = await n.requestPermissions();
    return p.display === 'granted' ? 'ok' : 'denied';
  } catch { return 'unsupported'; }
}

// 휴식 끝 알림: 앱이 화면에서 사라졌을 때만 예약 (화면에 있으면 앱 소리·진동으로 충분)
export async function scheduleRest(secs, text) {
  const n = LN();
  if (!n || !(secs > 0)) return;
  try {
    await n.cancel({ notifications: [{ id: REST_ID }] });
    await n.schedule({ notifications: [{ id: REST_ID, title: '핏로그', body: text, schedule: { at: new Date(Date.now() + secs * 1000), allowWhileIdle: true } }] });
  } catch { /* 권한 없음 */ }
}
export async function cancelRest() {
  try { await LN()?.cancel({ notifications: [{ id: REST_ID }] }); } catch { /* 무시 */ }
}

// 매일 운동 알림: 설정한 시각(remindHour)에 앞으로 7일치를 예약. 오늘 이미 운동했으면 오늘 것만 뺌. 앱을 열 때마다 다시 예약
let lastKey = '';
export async function scheduleDaily(state, now = new Date()) {
  const n = LN();
  if (!n) return;
  const meta = remindMeta(state, now);
  const key = JSON.stringify([meta, ymd(now)]);
  if (key === lastKey) return;
  lastKey = key;
  try {
    await n.cancel({ notifications: DAILY_IDS.map((id) => ({ id })) });
    if (meta.hour == null) return;
    const list = [];
    for (let d = 0; d < DAILY_IDS.length; d++) {
      const at = new Date(now); at.setDate(at.getDate() + d); at.setHours(meta.hour, 0, 0, 0);
      if (at <= now || (d === 0 && meta.lastDay === ymd(now))) continue;
      list.push({ id: DAILY_IDS[d], title: '오늘 운동 아직이야', body: meta.body, schedule: { at, allowWhileIdle: true } });
    }
    if (list.length) await n.schedule({ notifications: list });
  } catch { /* 권한 없음 */ }
}
