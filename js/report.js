// 주간 리포트 (순수 함수): 운동한 날, 세트, 신기록, 근육별 부족, 체중 변화, 단백질 목표 달성
import { MUSCLES, muscleLoad } from './config.js';
import { VOLUME_TARGET } from './generator.js';
import { workoutSets, workoutVolume, workoutMs, compareLine } from './stats.js';
import { nutritionTargets, dayTotals } from './nutrition.js';

const DAY = 864e5;
const monday = (d) => { const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; };
const ymd = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };

function weekStats(state, start, days = 7) {
  const end = new Date(+start + days * DAY);
  const wos = state.workouts.filter((w) => w.finished && new Date(w.date) >= start && new Date(w.date) < end);
  const ex = Object.fromEntries(state.exercises.map((e) => [e.id, e]));
  const mus = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  let prs = 0;
  for (const w of wos) for (const e of w.entries) {
    const n = e.sets.filter((s) => s.type !== 'w').length;
    prs += e.sets.filter((s) => s.pr).length;
    for (const [m, f] of Object.entries(muscleLoad(ex[e.exerciseId]))) mus[m] += n * f;
  }
  const inWeek = (d) => d >= ymd(start) && d < ymd(end);
  const ws = state.body.filter((b) => b.weight && inWeek(b.date)).map((b) => b.weight);
  return {
    start, end, count: wos.length, days: new Set(wos.map((w) => ymd(w.date))).size, sets: wos.reduce((n, w) => n + workoutSets(w), 0), volume: wos.reduce((n, w) => n + workoutVolume(w), 0), ms: wos.reduce((n, w) => n + workoutMs(w), 0), prs, mus,
    weight: ws.length ? Math.round((ws.reduce((a, b) => a + b) / ws.length) * 10) / 10 : null,
    mealDays: [...new Set((state.meals ?? []).filter((m) => inWeek(m.date)).map((m) => m.date))],
  };
}

// offset 0 = 이번 주, 1 = 지난주
export function weeklyReport(state, offset = 0, now = new Date()) {
  const start = new Date(+monday(now) - offset * 7 * DAY);
  const cur = weekStats(state, start), prev = weekStats(state, new Date(+start - 7 * DAY));
  const elapsed = offset ? 7 : Math.min(7, Math.floor((now - start) / DAY) + 1);
  const prevSame = elapsed < 7 ? weekStats(state, new Date(+start - 7 * DAY), elapsed) : prev; // 이번 주가 덜 지났으면 지난주도 같은 요일까지만 비교
  const goal = state.settings.goal ?? '근비대';
  const lo = VOLUME_TARGET[goal] ?? VOLUME_TARGET.근비대;
  // 이번 주는 지난 날만큼만 기대 (7일 중 3일 지났으면 목표의 3/7)
  const lacking = MUSCLES.filter((m) => lo[m][0] && cur.mus[m] < lo[m][0] * (elapsed / 7) * 0.8).sort((a, b) => cur.mus[a] / lo[a][0] - cur.mus[b] / lo[b][0]).slice(0, 3);
  const tg = nutritionTargets(state, now);
  const protein = cur.mealDays.map((d) => dayTotals((state.meals ?? []).filter((m) => m.date === d)).p);
  return {
    offset, start: cur.start, elapsed, days: cur.days, count: cur.count, sets: cur.sets, prevSets: prev.sets, prs: cur.prs, lacking, cmp: compareLine(cur, prevSame, elapsed < 7 ? '지난주 같은 요일' : '지난주'),
    weight: cur.weight, weightDelta: cur.weight != null && prev.weight != null ? Math.round((cur.weight - prev.weight) * 10) / 10 : null,
    protein: protein.length ? { logged: protein.length, avg: Math.round(protein.reduce((a, b) => a + b) / protein.length), hit: tg ? protein.filter((p) => p >= tg.p * 0.9).length : null, target: tg?.p ?? null } : null,
  };
}
