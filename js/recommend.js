// 오늘의 추천 (규칙 기반). 부위별 회복도 + 이번 주 세트 수로 루틴이나 부위를 고르고 근거를 한 줄로 보여줌.
import { partMin } from './config.js';
import { recovery, partSets } from './stats.js';
import { canDo } from './db.js';
import { nextPpl } from './ppl.js';

// 로컬 날짜 YYYY-MM-DD (plan 요청의 for와 같은 형식)
const localDay = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
// 제대로 한 운동: 5분 미니·인터벌, 세트 없는 기록(유산소만 등)은 빼고
const real = (w) => w.finished && w.routineId !== 'mini' && w.routineId !== 'interval' && w.entries.some((e) => e.sets?.length);

// 아직 안 한 계획 루틴: 마지막으로 제대로 운동 끝낼 때 앱이 정한 다음 루틴(plan 요청의 routineId).
// 그 뒤로 5분 미니·인터벌만 했거나 쉬었으면 그대로 남아 있어서 다음날로 넘어감
export function pendingPlan(state) {
  const last = state.workouts.filter(real).map((w) => localDay(w.date)).sort().at(-1) ?? '';
  const plans = (state.aiReqs ?? []).filter((r) => r.type === 'plan' && r.routineId && r.for > last)
    .sort((a, b) => a.for.localeCompare(b.for) || String(a.createdAt).localeCompare(String(b.createdAt)));
  const p = plans[0];
  return p && state.routines.some((r) => r.id === p.routineId) ? { routineId: p.routineId, date: p.for } : null;
}

export function recommendToday(state, now = new Date()) {
  const rec = recovery(state, now);
  const pct = Object.fromEntries(rec.map((r) => [r.part, r.pct]));
  const week = partSets(state, 7, now);
  const partOf = Object.fromEntries(state.exercises.map((e) => [e.id, e.part]));
  const deficit = (p) => Math.max(0, partMin(p) - (week[p] ?? 0)) / partMin(p);
  const score = (parts) => parts.reduce((s, p) => s + (pct[p] ?? 100) + deficit(p) * 30, 0) / parts.length;

  const fresh = !state.workouts.some((w) => w.finished);
  const reasonFor = (parts) => {
    if (fresh) return '첫 운동이야. 무게는 가볍게 잡아뒀으니 자세부터 익혀봐.';
    const ready = parts.filter((p) => pct[p] >= 100);
    const low = parts.filter((p) => week[p] < partMin(p) / 2).sort((a, b) => week[a] - week[b]).slice(0, 2);
    const tired = parts.filter((p) => pct[p] < 80);
    const bits = [];
    if (ready.length) bits.push(`${ready.slice(0, 3).join('·')} 회복 완료`);
    if (low.length) bits.push(`이번 주 ${low.map((p) => `${p} ${week[p]}세트`).join(', ')}로 적음`);
    if (tired.length) bits.push(`단, ${tired.map((p) => `${p} 회복 ${pct[p]}%`).join(', ')}`);
    return bits.join('. ') || '회복 상태 무난';
  };

  // 계획해둔 루틴을 아직 안 했으면 회복도와 상관없이 그걸로 (못 한 날이 지났으면 이유에 표시)
  const pend = pendingPlan(state);
  const planned = pend && state.routines.find((r) => r.id === pend.routineId && !!r.gym === !!state.settings.gymHome);
  if (planned) {
    const parts = [...new Set(planned.items.map((i) => partOf[i.exerciseId]).filter(Boolean))];
    const gap = Math.round((new Date(localDay(now)) - new Date(pend.date)) / 864e5);
    const missed = gap > 0 ? `${gap === 1 ? '어제' : '지난번에'} 못 한 ${planned.name} 루틴이야. ` : '';
    return { recovery: rec, week, routine: planned, missed: gap > 0, reason: missed + reasonFor(parts) };
  }

  // 3분할 순환: 쉬었으면 날짜 상관없이 다음 차례 그대로
  const pplNext = state.settings.split === 'ppl' && nextPpl(state, state.routines.filter((r) => !!r.gym === !!state.settings.gymHome));
  if (pplNext) {
    const parts = [...new Set(pplNext.items.map((i) => partOf[i.exerciseId]).filter(Boolean))];
    return { recovery: rec, week, routine: pplNext, reason: `3분할 순서대로 ${pplNext.name} 차례야. ${reasonFor(parts)}` };
  }

  // 로테이션: 최근에 한 루틴, 지난 운동과 종목이 겹치는 루틴은 뒤로
  const done = state.workouts.filter((w) => w.finished).sort((a, b) => b.date.localeCompare(a.date));
  const lastIds = new Set((done[0]?.entries ?? []).map((e) => e.exerciseId));
  const ago = (r) => { const w = done.find((x) => x.routineId === r.id); return w ? (now - new Date(w.date)) / 36e5 : Infinity; };
  let pick = null;
  const mine = state.routines.filter((r) => !!r.gym === !!state.settings.gymHome);
  for (const r of mine) {
    const parts = [...new Set(r.items.map((i) => partOf[i.exerciseId]).filter(Boolean))];
    if (!parts.length) continue;
    const overlap = r.items.filter((i) => lastIds.has(i.exerciseId)).length / r.items.length;
    const s = score(parts) - overlap * 40 - (ago(r) < 72 ? (72 - ago(r)) / 72 * 30 : 0);
    if (!pick || s > pick.score) pick = { routine: r, parts, score: s };
  }
  if (pick) {
    const swap = !fresh && lastIds.size && !pick.routine.items.some((i) => lastIds.has(i.exerciseId));
    return { recovery: rec, week, routine: pick.routine, reason: (swap ? '지난번과 다른 종목으로 돌림. ' : '') + reasonFor(pick.parts) };
  }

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

// 다음날 계획에 AI가 손본 값(무게·횟수·세트)을 그날 쓸지: 날짜가 그날이면 그대로.
// 못 해서 다음날로 넘어온 루틴이면(아직 안 한 계획 날짜와 같고, 지금 모드 루틴이면) 오늘도 그 값을 씀
export function aiPlanFor(state, day, today) {
  const p = state.settings?.aiPlan;
  if (!p) return null;
  if (p.date === day) return p;
  if (day !== today || !(p.date < day)) return null;
  const pend = pendingPlan(state);
  return pend?.date === p.date && state.routines.some((r) => r.id === pend.routineId && !!r.gym === !!state.settings?.gymHome) ? p : null;
}
