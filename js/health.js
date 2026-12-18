// 헬스 커넥트(APK 전용): 체중·수면·걸음을 폰에서 가져옴. 수면이 모자라면 오늘 컨디션을 '피곤'으로 잡음.
// 크롬·PWA에서는 아무 일도 안 함. 플러그인: @capgo/capacitor-health (window.Capacitor.Plugins.Health)
import { ymd } from './remind.js';

const H = () => (window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.Health : null);
export const healthReady = () => !!H();
export const TIRED_MIN = 360; // 6시간 미만이면 피곤

export const sumSteps = (samples = []) => Math.round(samples.reduce((n, s) => n + (Number(s.value) || 0), 0));
// 깬 시간·누워만 있던 시간은 빼고 잠잔 분만 합침
export const sumSleep = (samples = []) => Math.round(samples.filter((s) => s.sleepState !== 'awake' && s.sleepState !== 'inBed').reduce((n, s) => n + (Number(s.value) || 0), 0));
export const tiredToday = (state, now = new Date()) => {
  const h = state.health;
  return !!(h && h.date === ymd(now) && h.sleepMin > 0 && h.sleepMin < TIRED_MIN);
};

export async function connectHealth() {
  const h = H();
  if (!h) return 'unsupported';
  try {
    if (!(await h.isAvailable()).available) return 'missing';
    await h.requestAuthorization({ read: ['steps', 'weight', 'sleep'], write: [] });
    return 'ok';
  } catch { return 'denied'; }
}

let lastPull = 0;
// 열 때 한 번(30분에 한 번 이하): 어젯밤 수면·오늘 걸음·최근 체중. 바뀐 게 있으면 true (호출한 쪽이 commit)
export async function pullHealth(state, now = new Date(), force = false) {
  const h = H();
  if (!h || !state.settings.health || (!force && Date.now() - lastPull < 30 * 60 * 1000)) return false;
  lastPull = Date.now();
  const day = ymd(now);
  const iso = (d) => d.toISOString();
  try {
    const sleepFrom = new Date(now); sleepFrom.setHours(0, 0, 0, 0); sleepFrom.setHours(-6); // 어제 18시부터
    const dayStart = new Date(now); dayStart.setHours(0, 0, 0, 0);
    const wFrom = new Date(+now - 3 * 864e5);
    const [sl, st, w] = await Promise.all([
      h.readSamples({ dataType: 'sleep', startDate: iso(sleepFrom), endDate: iso(now), limit: 200 }),
      h.readSamples({ dataType: 'steps', startDate: iso(dayStart), endDate: iso(now), limit: 2000 }),
      h.readSamples({ dataType: 'weight', startDate: iso(wFrom), endDate: iso(now), limit: 10 }),
    ]);
    const next = { date: day, steps: sumSteps(st.samples), sleepMin: sumSleep(sl.samples) };
    let changed = JSON.stringify(next) !== JSON.stringify(state.health);
    state.health = next;
    const last = [...(w.samples ?? [])].sort((a, b) => a.startDate.localeCompare(b.startDate)).at(-1);
    if (last?.value > 20) { // 체중: 그날 직접 적은 값이 없을 때만 채움
      const d = ymd(last.startDate);
      const old = state.body.find((b) => b.date === d);
      if (!old) { state.body.push({ id: Math.random().toString(36).slice(2, 10), date: d, weight: Math.round(last.value * 10) / 10, src: 'health' }); changed = true; }
      else if (!old.weight) { old.weight = Math.round(last.value * 10) / 10; changed = true; }
    }
    return changed;
  } catch { return false; }
}
