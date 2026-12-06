// 유산소 기록(순수 함수): 운동 앱 캡처(스트라바·삼성헬스·가민 등)에서 AI가 읽은 값을 운동 기록으로.
// workouts에 routineId 'cardio', entries [] 로 넣어서 달력·연속 일수·주간 횟수에 그대로 들어감
export const SPORTS = ['자전거', '러닝', '걷기', '기타'];

// MET (Compendium of Physical Activities 2011, 속도 구간별)
export function met(sport, kmh) {
  if (sport === '자전거') return kmh < 16 ? 4 : kmh < 19 ? 6.8 : kmh < 22 ? 8 : kmh < 25 ? 10 : kmh < 30 ? 12 : 15.8;
  if (sport === '러닝') return kmh < 8 ? 8.3 : kmh < 9.7 ? 9.8 : kmh < 11.3 ? 11 : kmh < 12.9 ? 11.8 : 12.8;
  if (sport === '걷기') return kmh < 4 ? 2.8 : kmh < 5.6 ? 3.5 : 5;
  return 6;
}
const r1 = (x) => Math.round(x * 10) / 10;
export const speed = (km, sec) => (km && sec ? r1(km / (sec / 3600)) : 0);
// 체중 기반 추정 kcal (MET × kg × 시간). 체중 없으면 null
export const cardioKcal = (sport, km, sec, kg) => (kg && sec ? Math.round(met(sport, speed(km, sec)) * kg * (sec / 3600)) : null);
export const latestWeight = (state) => state.body.filter((b) => b.weight).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.weight ?? null;

// 거리·시간·종류·날짜가 바뀌면 속도·kcal 다시 계산
export function setCardio(wo, { date, ...patch }, kg) {
  const c = Object.assign(wo.cardio, patch);
  c.kmh = speed(c.km, c.sec) || c.kmh || 0;
  c.kcal = cardioKcal(c.sport, c.km, c.sec, kg);
  if (date) wo.date = new Date(`${date}T${new Date(wo.date).toTimeString().slice(0, 5)}`).toISOString();
  wo.end = new Date(+new Date(wo.date) + (c.sec || 0) * 1000).toISOString();
  return wo;
}

// AI 결과(responses/<id>.json) → 운동 기록. 못 읽었으면(km·sec 둘 다 없음) null
export function cardioWorkout(req, res, kg, id) {
  const km = Number(res.km) || 0, sec = Math.round(Number(res.sec) || 0);
  if (!km && !sec) return null;
  const day = /^\d{4}-\d\d-\d\d$/.test(res.date ?? '') ? res.date : null;
  const start = day ? new Date(`${day}T${/^\d\d:\d\d$/.test(res.start ?? '') ? res.start : '12:00'}`) : new Date(+new Date(req.createdAt) - sec * 1000);
  const sport = SPORTS.includes(res.sport) ? res.sport : '자전거';
  const cardio = { sport, km: r1(km), sec, kmh: 0, elev: res.elev != null ? Math.round(res.elev) : null, kcal: null,
    ...(res.kcal ? { appKcal: Math.round(res.kcal) } : {}), ...(res.maxKmh ? { maxKmh: r1(res.maxKmh) } : {}),
    ...(res.hr ? { hr: Math.round(res.hr) } : {}), splits: (res.splits ?? []).filter((s) => s.sec).map((s) => ({ km: r1(Number(s.km) || 0), sec: Math.round(s.sec) })),
    ...(res.app ? { app: String(res.app) } : {}), from: req.id };
  const wo = { id, date: start.toISOString(), routineId: 'cardio', finished: true, note: res.note ? String(res.note) : '', entries: [], cardio };
  return setCardio(wo, {}, kg);
}

// 월별 유산소 합계
export function cardioMonth(state, offset = 0, now = new Date()) {
  const s = new Date(now.getFullYear(), now.getMonth() - offset, 1), e = new Date(now.getFullYear(), now.getMonth() - offset + 1, 1);
  const list = state.workouts.filter((w) => w.finished && w.cardio && new Date(w.date) >= s && new Date(w.date) < e).map((w) => w.cardio);
  return { count: list.length, km: r1(list.reduce((n, c) => n + (c.km || 0), 0)), sec: list.reduce((n, c) => n + (c.sec || 0), 0),
    kcal: list.reduce((n, c) => n + (c.kcal || 0), 0), elev: list.reduce((n, c) => n + (c.elev || 0), 0) };
}

export const cardioLine = (c) => [c.km ? `${c.km}km` : '', c.kmh ? `평균 ${c.kmh}km/h` : '', c.elev ? `상승 ${c.elev}m` : '',
  c.kcal ? `약 ${c.kcal}kcal(추정)` : ''].filter(Boolean).join(' · ');
