// 통계 계산(순수 함수). 웜업 세트는 볼륨·기록·PR 계산에서 뺌.
// 종목 기록 방식(kind): w 무게×횟수 → 추정 1RM, r 횟수 / t 시간 → 최고 횟수(초)
import { PARTS, RECOVERY_HOURS } from './config.js';
import { dumbbellOptions, stepWeight } from './dumbbell.js';

const HOUR = 36e5;

// Epley 공식 추정 1RM
export const e1rm = (w, r) => (r <= 1 ? w : w * (1 + r / 30));
const round1 = (x) => Math.round(x * 10) / 10;

export const working = (sets) => sets.filter((s) => s.type !== 'w');
export const setsVolume = (sets) => working(sets).reduce((s, x) => s + x.w * x.r, 0);
export const workoutVolume = (wo) => wo.entries.reduce((s, e) => s + setsVolume(e.sets), 0);
export const workoutSets = (wo) => wo.entries.reduce((n, e) => n + working(e.sets).length, 0);

const kindOf = (state, id) => state.exercises.find((e) => e.id === id)?.kind ?? 'w';
const score = (kind, s) => (kind === 'w' ? e1rm(s.w, s.r) : s.r);

export const finishedDesc = (state) =>
  state.workouts.filter((w) => w.finished).sort((a, b) => b.date.localeCompare(a.date));

// 해당 종목의 가장 최근 완료 세션 세트 (입력 기본값/지난번 값 표시용)
export function lastSets(state, exerciseId, skipId) {
  for (const wo of finishedDesc(state)) {
    if (wo.id === skipId) continue;
    const e = wo.entries.find((x) => x.exerciseId === exerciseId && x.sets.length);
    if (e) return e.sets;
  }
  return null;
}

// 종목별 세션 기록, 오래된 순. best = 추정 1RM(무게형) 또는 최고 횟수/초
export function exerciseHistory(state, exerciseId) {
  const kind = kindOf(state, exerciseId);
  return finishedDesc(state).reverse().flatMap((wo) => {
    const sets = working(wo.entries.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets));
    if (!sets.length) return [];
    const top = sets.reduce((a, b) => (score(kind, b) > score(kind, a) ? b : a));
    return [{ date: wo.date, best: round1(score(kind, top)), top, volume: setsVolume(sets), reps: sets.reduce((n, s) => n + s.r, 0) }];
  });
}

// 지금까지 최고 기록 (skip 워크아웃 제외, extra 세트 포함)
export function bestOf(state, exerciseId, skipId, extra = []) {
  const sets = working([
    ...state.workouts.filter((w) => w.id !== skipId).flatMap((w) => w.entries.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets)),
    ...extra,
  ]);
  return {
    e1rm: Math.max(0, ...sets.map((s) => e1rm(s.w, s.r))),
    w: Math.max(0, ...sets.map((s) => s.w)),
    r: Math.max(0, ...sets.map((s) => s.r)),
    any: sets.length > 0,
  };
}

// 새 세트가 기록 갱신인지. 처음 하는 종목은 PR로 치지 않음.
export function checkPR(state, exerciseId, workout, set) {
  if (set.type === 'w') return null;
  const earlier = workout.entries.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets);
  const best = bestOf(state, exerciseId, workout.id, earlier);
  if (!best.any) return null;
  const kind = kindOf(state, exerciseId);
  if (kind === 'r') return set.r > best.r ? `최고 ${set.r}회` : null;
  if (kind === 't') return set.r > best.r ? `최고 ${set.r}초` : null;
  if (set.w > best.w) return `최고 무게 ${set.w}kg`;
  const est = e1rm(set.w, set.r);
  if (est > best.e1rm + 0.01) return `추정 1RM ${round1(est)}kg`;
  return null;
}

// 지난번 일반 세트가 목표를 다 채웠으면 다음 단계 제안 (더블 프로그레션)
// 무게형: 다음 무게 (덤벨이면 실제로 맞출 수 있는 무게, 최대면 횟수 늘리기)
// 맨몸/시간형: 횟수(초) 늘리기, 어려운 변형이 있으면 같이 알려줌
export function progression(state, ex, targetReps, settings) {
  if (!targetReps || !ex) return null;
  const prev = lastSets(state, ex.id);
  const sets = prev && working(prev);
  if (!sets?.length) return null;
  if (ex.kind === 'w') {
    const top = Math.max(...sets.map((s) => s.w));
    if (!sets.filter((s) => s.w === top).every((s) => s.r >= targetReps)) return null;
    const usesDb = ex.needs?.includes('덤벨');
    const next = usesDb ? stepWeight(dumbbellOptions(settings.db), top, 1) : round1(top + settings.step);
    if (next <= top) return { r: targetReps + 2, reason: `덤벨 최대 무게라 횟수를 ${targetReps + 2}회로 늘려봐` };
    return { w: next, reason: `지난번 ${top}kg로 ${targetReps}회 다 채움` };
  }
  if (!sets.every((s) => s.r >= targetReps)) return null;
  const inc = ex.kind === 't' ? 10 : 2;
  const unitTxt = ex.kind === 't' ? '초' : '회';
  return { r: targetReps + inc, harder: ex.harder, reason: `지난번 ${targetReps}${unitTxt} 다 채움` };
}

// 바벨 한쪽에 끼울 원판
export function plates(weight, bar, sizes = [25, 20, 15, 10, 5, 2.5, 1.25]) {
  let side = (weight - bar) / 2;
  if (side <= 0) return [];
  const out = [];
  for (const p of sizes) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return side > 1e-6 ? null : out;
}

const startOfWeek = (d) => {
  const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m;
};

// 월요일 시작 주 단위 요약 (최근 n주)
export function weeklySummary(state, weeks = 4, now = new Date()) {
  const monday = startOfWeek(now);
  const out = [];
  for (let i = 0; i < weeks; i++) {
    const start = new Date(monday); start.setDate(start.getDate() - 7 * i);
    const end = new Date(start); end.setDate(end.getDate() + 7);
    const wos = state.workouts.filter((w) => w.finished && new Date(w.date) >= start && new Date(w.date) < end);
    out.push({ start, count: wos.length, sets: wos.reduce((s, w) => s + workoutSets(w), 0), volume: wos.reduce((s, w) => s + workoutVolume(w), 0) });
  }
  return out;
}

// 1회 이상 운동한 주가 몇 주 연속인지 (이번 주가 비어 있으면 지난주부터 셈)
export function weekStreak(state, now = new Date()) {
  const weeks = new Set(state.workouts.filter((w) => w.finished).map((w) => startOfWeek(new Date(w.date)).getTime()));
  const cur = startOfWeek(now);
  if (!weeks.has(cur.getTime())) cur.setDate(cur.getDate() - 7);
  let n = 0;
  while (weeks.has(cur.getTime())) { n++; cur.setDate(cur.getDate() - 7); }
  return n;
}

const partOf = (state) => Object.fromEntries(state.exercises.map((e) => [e.id, e.part]));

// 최근 days일 동안 부위별 일반 세트 수
export function partSets(state, days = 7, now = new Date()) {
  const part = partOf(state);
  const since = now - days * 24 * HOUR;
  const out = Object.fromEntries(PARTS.map((p) => [p, 0]));
  for (const wo of state.workouts) {
    if (!wo.finished || new Date(wo.date) < since) continue;
    for (const e of wo.entries) { const p = part[e.exerciseId]; if (p in out) out[p] += working(e.sets).length; }
  }
  return out;
}

// 부위별 회복도: 마지막으로 운동한 뒤 지난 시간 / 필요한 회복 시간
export function recovery(state, now = new Date()) {
  const part = partOf(state);
  const last = {};
  for (const wo of state.workouts) {
    if (!wo.finished) continue;
    const t = new Date(wo.end ?? wo.date).getTime();
    for (const e of wo.entries) {
      const p = part[e.exerciseId];
      if (working(e.sets).length && (!last[p] || t > last[p])) last[p] = t;
    }
  }
  return PARTS.map((p) => {
    if (!last[p]) return { part: p, pct: 100, hours: null };
    const hours = (now - last[p]) / HOUR;
    return { part: p, pct: Math.min(100, Math.round((hours / RECOVERY_HOURS[p]) * 100)), hours: Math.round(hours) };
  });
}
