// 식단 계산 (순수 함수): 하루 목표, 하루 합계
import { weightTrend } from './stats.js';

const KG_KCAL = 32; // 매일 운동하는 사람 유지 칼로리 대략 체중×32 (나이·키·활동량에 따라 ±10%)
const GOAL_ADD = { 근비대: 250, 근력: 150, 체력: -400 };

// 목표: 체중 기반 유지 칼로리 + 목표 보정 + 최근 4주 체중 추이 보정
export function nutritionTargets(state, now = new Date()) {
  const w = state.body.filter((b) => b.weight).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.weight;
  if (!w) return null;
  const goal = state.settings.goal ?? '근비대';
  const t = weightTrend(state.body, goal, now);
  const cut = goal === '체력';
  // 늘어야 하는데 느리면 +150, 빠르면 -150 (커팅은 반대)
  const fix = !t || t.verdict === 'ok' ? 0 : (t.verdict === 'slow') !== cut ? 150 : -150;
  const kcal = Math.round((w * KG_KCAL + (GOAL_ADD[goal] ?? 250) + fix) / 10) * 10;
  const p = Math.round(w * (cut ? 2.2 : 2));
  const f = Math.round((kcal * 0.25) / 9);
  const c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
  const why = `체중 ${w}kg 기준${fix ? ` · 최근 체중이 ${(t.verdict === 'slow') ? '덜' : '너무 빨리'} ${cut ? '빠져서' : '늘어서'} ${fix > 0 ? '+' : ''}${fix}kcal` : ''}`;
  return { kcal, p, c, f, why };
}

export const mealsOn = (state, day) => (state.meals ?? []).filter((m) => m.date === day);

export function dayTotals(meals) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const m of meals) for (const k of Object.keys(t)) t[k] += (m[k] || 0) * (m.qty ?? 1);
  for (const k of Object.keys(t)) t[k] = Math.round(t[k] * 10) / 10;
  t.kcal = Math.round(t.kcal);
  return t;
}

// 자주 먹은 것 (최근 60일, 많이 먹은 순)
export function frequentFoods(state, n = 8, now = new Date()) {
  const since = new Date(now - 60 * 864e5).toISOString().slice(0, 10);
  const count = new Map();
  for (const m of state.meals ?? []) {
    if (m.date < since) continue;
    const c = count.get(m.name) ?? { n: 0, food: m };
    c.n++; c.food = m;
    count.set(m.name, c);
  }
  return [...count.values()].sort((a, b) => b.n - a.n).slice(0, n).map(({ food: { name, serving, kcal, p, c, f } }) => ({ name, serving, kcal, p, c, f }));
}
