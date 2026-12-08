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

// 새 APK 안내: 릴리스 태그(apk-<빌드번호>)가 설치된 APK의 versionCode(=빌드번호)보다 크면 팝업. 웹 화면 수정은 APK와 무관(자동 반영)
export const REL_API = 'https://api.github.com/repos/parabellum-9x19/workout-app/releases/latest';
export const APK_PAGE = 'https://github.com/parabellum-9x19/workout-app/releases/latest';
export const APK_URL = 'https://github.com/parabellum-9x19/workout-app/releases/latest/download/fitlog.apk';
export const newerApk = (tag, build) => { const n = Number(String(tag ?? '').replace(/^apk-/, '')); return n > Number(build) ? n : 0; };

export async function checkApkUpdate() {
  const app = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.App : null;
  if (!app) return;
  try {
    const { build } = await app.getInfo();
    const rel = await (await fetch(REL_API)).json();
    const n = newerApk(rel.tag_name, build);
    if (!n || localStorage.getItem('apk-skip') === String(n)) return;
    const el = document.createElement('div');
    el.className = 'apk-pop';
    el.innerHTML = `<div class="card"><h3>새 앱 버전이 있어</h3><p class="small muted">알림 같은 앱 기능이 바뀌었어. 받아서 설치하면 기록은 그대로 남아.</p><div class="row"><button class="ghost" data-x>나중에</button><a class="btn" href="${APK_URL}" target="_blank" rel="noopener">업데이트</a></div></div>`;
    el.querySelector('[data-x]').onclick = () => { localStorage.setItem('apk-skip', String(n)); el.remove(); };
    document.body.append(el);
  } catch { /* 오프라인 등: 다음에 */ }
}
