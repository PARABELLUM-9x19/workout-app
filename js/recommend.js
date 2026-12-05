// 오늘의 추천 (규칙 기반). 부위별 회복도 + 이번 주 세트 수로 루틴이나 부위를 고르고 근거를 한 줄로 보여줌.
import { WEEKLY_SET_TARGET } from './config.js';
import { recovery, partSets } from './stats.js';
import { canDo } from './db.js';

export function recommendToday(state, now = new Date()) {
  const rec = recovery(state, now);
  const pct = Object.fromEntries(rec.map((r) => [r.part, r.pct]));
  const week = partSets(state, 7, now);
  const partOf = Object.fromEntries(state.exercises.map((e) => [e.id, e.part]));
  const deficit = (p) => Math.max(0, WEEKLY_SET_TARGET - (week[p] ?? 0)) / WEEKLY_SET_TARGET;
  const score = (parts) => parts.reduce((s, p) => s + (pct[p] ?? 100) + deficit(p) * 30, 0) / parts.length;

  const fresh = !state.workouts.some((w) => w.finished);
  const reasonFor = (parts) => {
    if (fresh) return '첫 운동이야. 무게는 가볍게 잡아뒀으니 자세부터 익혀봐.';
    const ready = parts.filter((p) => pct[p] >= 100);
    const low = parts.filter((p) => week[p] < WEEKLY_SET_TARGET / 2).sort((a, b) => week[a] - week[b]).slice(0, 2);
    const tired = parts.filter((p) => pct[p] < 80);
    const bits = [];
    if (ready.length) bits.push(`${ready.slice(0, 3).join('·')} 회복 완료`);
    if (low.length) bits.push(`이번 주 ${low.map((p) => `${p} ${week[p]}세트`).join(', ')}로 적음`);
    if (tired.length) bits.push(`단, ${tired.map((p) => `${p} 회복 ${pct[p]}%`).join(', ')}`);
    return bits.join('. ') || '회복 상태 무난';
  };

  let pick = null;
  for (const r of state.routines) {
    const parts = [...new Set(r.items.map((i) => partOf[i.exerciseId]).filter(Boolean))];
    if (!parts.length) continue;
    const s = score(parts);
    if (!pick || s > pick.score) pick = { routine: r, parts, score: s };
  }
  if (pick) return { recovery: rec, week, routine: pick.routine, reason: reasonFor(pick.parts) };

  // 루틴이 없으면: 회복됐고 이번 주 덜 한 부위 2개
  const parts = rec.map((r) => r.part).filter((p) => p !== '코어')
    .sort((a, b) => score([b]) - score([a])).slice(0, 2);
  return { recovery: rec, week, parts, exerciseIds: pickExercises(state, parts), reason: reasonFor(parts) };
}

// 부위별로 자주 한 종목 2개 (기록이 없으면 목록 앞쪽)
function pickExercises(state, parts) {
  const count = {};
  for (const wo of state.workouts) for (const e of wo.entries) count[e.exerciseId] = (count[e.exerciseId] ?? 0) + 1;
  const eq = state.settings?.equipment ?? [];
  return parts.flatMap((p) => state.exercises.filter((e) => e.part === p && canDo(e, eq))
    .sort((a, b) => (count[b.id] ?? 0) - (count[a.id] ?? 0)).slice(0, 2).map((e) => e.id));
}
