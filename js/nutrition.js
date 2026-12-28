// 식단 계산 (순수 함수): 하루 목표, 하루 합계
import { weightTrend } from './stats.js';
import { item, totals, deductPantry, scaleQty } from './ingredients.js';
import { STORAGES, storageOf, warnable, guessStorage } from './fridge.js';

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

// 끼니별 레시피 추천: 시각으로 끼니 고르기, 그 끼니에 채울 단백질
// 아침은 가볍게(하루 목표의 20%), 점심 30%, 저녁은 남은 단백질 전부를 요리로 채움
// 간식은 가볍게 고단백(15%, 쉐이크·요거트·계란 정도)
// 외식 점심은 말로 적기로 기록하면 남은 단백질에서 빠져서 저녁 추천이 그만큼 덜 채움
export const mealAt = (d = new Date()) => (d.getHours() < 11 ? '아침' : d.getHours() < 16 ? '점심' : '저녁');
const MEAL_SHARE = { 아침: 0.2, 점심: 0.3, 간식: 0.15 };
export function mealProtein(goalP, leftP, meal) {
  return meal in MEAL_SHARE ? Math.min(leftP, Math.round(goalP * MEAL_SHARE[meal])) : leftP;
}

// 물: 체중 × 33ml (없으면 2L), 운동한 날 +500ml. 50ml 단위
const ymdOf = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const workedOn = (state, day) => state.workouts.some((x) => x.finished && ymdOf(x.date) === day);
export function waterTarget(state, day) {
  const w = state.body.filter((b) => b.weight).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.weight;
  const worked = workedOn(state, day);
  return Math.round(((w ? w * 33 : 2000) + (worked ? 500 : 0)) / 50) * 50;
}
// 비타민: 날짜별 1회 체크 { id, date }. 연속 일수는 오늘 안 먹었어도 어제까지 이어졌으면 유지(하루 끝나기 전엔 안 끊김)
export const vitaminOn = (state, day) => (state.vitamin ?? []).some((x) => x.date === day);
export function vitaminStreak(state, day) {
  const has = new Set((state.vitamin ?? []).map((x) => x.date));
  const back = (d) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() - 1); return x.toISOString().slice(0, 10); };
  let d = has.has(day) ? day : back(day), n = 0;
  while (has.has(d)) { n++; d = back(d); }
  return n;
}
export const waterOn = (state, day) => (state.water ?? []).filter((x) => x.date === day).reduce((n, x) => n + x.ml, 0);

// 음식 수분: 물 목표(체중×33ml)는 음식 포함 총 수분이라, 먹은 음식마다 든 수분만큼 덜 마셔도 됨
// 기록할 때 음식마다 water(ml, 1인분)를 저장. 값이 없으면 이름으로 종류를 보고 kcal당 수분으로 대략 추정
const WATER_PER_KCAL = [
  [/국|탕(?!수)|찌개|국밥|냉면|짬뽕|라면|우동|칼국수|수프|스프|죽/, 0.8], // 국물 음식
  [/우유|두유|주스|스무디|쉐이크|셰이크/, 1.3],
  [/요거트|요구르트/, 0.8],
  [/과일|사과|바나나|배|귤|오렌지|딸기|포도|수박|참외|멜론|블루베리|토마토|키위|채소|샐러드|브로콜리|오이|양배추|상추|김치/, 2],
  [/아몬드|견과|땅콩|호두|기름|오일|올리브유|버터|파우더|육포|시리얼|과자|초콜릿|그래놀라/, 0.02],
];
const hasWater = (m) => m.water != null && m.water !== '' && Number.isFinite(+m.water);
export function estWater(m) { // 1인분 수분 ml
  if (hasWater(m)) return Math.round(+m.water);
  const r = WATER_PER_KCAL.find(([re]) => re.test(m.name ?? ''))?.[1] ?? 0.4; // 밥·고기·빵 등은 kcal당 0.4ml쯤
  return Math.round((m.kcal || 0) * r);
}
// 국물 음식: broth = 국물 몫(0~1, 수분·kcal·영양 중 국물 비율), brothEaten = 국물 먹은 비율(없으면 다 먹음). 먹은 만큼만 센다
export const SOUP = /국|탕(?!수)|찌개|국밥|냉면|짬뽕|라면|우동|칼국수/;
export const isSoup = (m) => m.broth != null || SOUP.test(m.name ?? '');
const clamp01 = (x, d) => (x == null || x === '' || !Number.isFinite(+x) ? d : Math.min(1, Math.max(0, +x)));
export const brothFactor = (m) => 1 - clamp01(m.broth, isSoup(m) ? 0.6 : 0) * (1 - clamp01(m.brothEaten, 1));
export const mealEff = (m) => (m.qty ?? 1) * brothFactor(m); // 수량 × 국물 보정
export const brothFields = (x) => (isSoup(x) ? { ...(x.broth != null && { broth: clamp01(x.broth, 0.6) }), brothEaten: clamp01(x.brothEaten, 0.5) } : {});
// 먹은 만큼의 영양. 국물엔 단백질·탄수가 거의 없어서 남긴 국물은 지방(과 그 kcal)만 뺌. 수분은 mealWater
export function mealNut(m) {
  const q = m.qty ?? 1, cut = (m.f || 0) * (1 - brothFactor(m));
  return { kcal: Math.max(0, (m.kcal || 0) - cut * 9) * q, p: (m.p || 0) * q, c: (m.c || 0) * q, f: ((m.f || 0) - cut) * q };
}
export const mealWater = (m) => estWater(m) * mealEff(m);
export const foodWaterOn = (state, day) => Math.round(mealsOn(state, day).reduce((n, m) => n + mealWater(m), 0) / 10) * 10;

export const mealsOn = (state, day) => (state.meals ?? []).filter((m) => m.date === day);

export function dayTotals(meals) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const m of meals) { const n = mealNut(m); for (const k of Object.keys(t)) t[k] += n[k]; }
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
  return [...count.values()].sort((a, b) => b.n - a.n).slice(0, n).map(({ food: { name, serving, kcal, p, c, f, water } }) => ({ name, serving, kcal, p, c, f, water }));
}

// 먹었던 음식 전체(날짜 제한 없음): 이름별로 하나, 영양·분량은 가장 최근 기록 기준. 많이 먹은 순 → 최근 순
export function eatenFoods(state) {
  const by = new Map();
  for (const m of state.meals ?? []) {
    if (!m?.name) continue;
    const c = by.get(m.name) ?? { n: 0, food: m };
    c.n++;
    if ((m.date ?? '') >= (c.food.date ?? '')) c.food = m;
    by.set(m.name, c);
  }
  return [...by.values()].sort((a, b) => b.n - a.n || String(b.food.date ?? '').localeCompare(String(a.food.date ?? '')))
    .map(({ food: { name, serving, kcal, p, c, f, water } }) => ({ name, serving, kcal, p, c, f, water }));
}

// ---------- 냉장고 재고 ----------
// 같은 이름이면 합침. g↔kg, ml↔L는 기존 단위로 바꿔서 더함. 0 이하가 되면 뺌
const CONV = { g: ['kg', 1000], kg: ['g', 0.001], ml: ['L', 1000], L: ['ml', 0.001] };
const norm = (s) => String(s ?? '').replace(/\s/g, '').toLowerCase();
export function toUnit(qty, from, to) {
  if (from === to || !from || !to) return qty;
  if (CONV[from]?.[0] === to) return qty / CONV[from][1];
  if (CONV[to]?.[0] === from) return qty * CONV[to][1];
  return null; // 바꿀 수 없음 (개 ↔ g 등)
}
// exp: 소비기한 YYYY-MM-DD (선택). 같은 재료에 더 넣으면 더 이른 기한을 남김 (먼저 먹어야 할 것 기준)
// storage: 보관 위치(fridge·freezer·room). 직접 정하면 그 위치 재고에만 더하고(우유를 냉장·냉동에 따로),
// 안 정하면(AI·빼기) 있는 재고에 합치고 새 재료만 이름으로 추정한 위치에 넣음
// 이름만 바꿈(칸·아이콘·위치·기한 유지). 같은 이름·같은 위치·단위 환산 되는 항목이 있으면 수량 합침
export function renameStock(pantry, id, name) {
  const x = pantry.find((y) => y.id === id), n = String(name ?? '').trim();
  if (!x || !n) return 'blocked';
  const o = pantry.find((y) => y !== x && norm(y.name) === norm(n) && storageOf(y) === storageOf(x));
  if (!o) { x.name = n; return 'renamed'; }
  const q = toUnit(x.qty, x.unit, o.unit);
  if (q == null) return 'blocked';
  o.qty = Math.round((o.qty + q) * 1000) / 1000;
  if (x.exp && (!o.exp || x.exp < o.exp)) o.exp = x.exp;
  pantry.splice(pantry.indexOf(x), 1);
  return 'merged';
}
export function changeStock(pantry, name, delta, unit, newId = () => Math.random().toString(36).slice(2), exp, storage) {
  const r = (x) => Math.round(x * 1000) / 1000;
  const same = (x) => norm(x.name) === norm(name) && toUnit(delta, unit, x.unit) != null;
  const stg = STORAGES.some((s) => s[0] === storage) ? storage : null;
  const item = stg ? pantry.find((x) => same(x) && storageOf(x) === stg) : pantry.find(same);
  if (item) {
    item.qty = r(item.qty + toUnit(delta, unit, item.unit));
    if (item.qty <= 0) pantry.splice(pantry.indexOf(item), 1);
    else if (exp && delta > 0 && (!item.exp || exp < item.exp)) item.exp = exp;
    return pantry;
  }
  if (delta > 0) pantry.push({ id: newId(), name: String(name).trim(), qty: r(delta), unit: unit || '개', storage: stg ?? guessStorage(name), ...(exp ? { exp } : {}) });
  return pantry;
}

// 소비기한까지 남은 날 (오늘이면 0, 지났으면 음수, 기한 없으면 null)
export function expDays(exp, todayStr) {
  if (!exp) return null;
  return Math.round((Date.parse(exp) - Date.parse(todayStr)) / 86400000);
}
// 레시피 추천에 먼저 쓰라고 보낼 재료: 기한이 오늘~n일 남은 것 (지난 건 먹으면 안 되니 뺌), 급한 순
export function expiringSoon(pantry = [], todayStr, n = 3) {
  return pantry.filter(warnable).map((x) => ({ x, d: expDays(x.exp, todayStr) })).filter(({ d }) => d != null && d >= 0 && d <= n)
    .sort((a, b) => a.d - b.d).map(({ x, d }) => ({ name: x.name, exp: x.exp, days: d }));
}
export const stockOf = (pantry, name) => pantry.find((x) => norm(x.name) === norm(name));

// AI가 재료 목록(uses)을 줬고 양 있는 재료가 전부 재료표에 있으면 AI 추정 대신 재료 양 × 재료표로 계산 (하나라도 모르면 null → AI 값 그대로)
// aiKcal(AI 한 줄 추정)보다 재료표 합이 30% 넘게 낮으면 uses가 일부 재료만 적힌 것으로 보고 AI 값 유지 (라면 빼고 달걀만 적어 153kcal 된 사고)
function tableNutri(uses, aiKcal = 0) {
  if (!Array.isArray(uses) || !uses.length) return null;
  const rows = uses.filter((u) => u?.name && +u.qty > 0).map((u) => item(u.name, u.qty, u.unit));
  if (!rows.length || !rows.every((x) => x.per)) return null;
  const t = totals(rows);
  return +aiKcal > 0 && t.kcal < aiKcal * 0.7 ? null : t;
}
// 말로 적은 메모의 AI 결과 반영: { pantry: [{ name, qty(+/-), unit }], meals: [{ name, serving, kcal, p, c, f, slot, date }] }
// 되돌릴 수 있게 무엇을 했는지 돌려줌. at = { slot, date }: 끼니 추가 화면에서 적은 건 그 끼니·날짜로 고정
// day: AI가 날짜를 안 줬을 때 쓸 날(보낸 날). 22시 이후 보낸 건 다음날 아침에 처리돼도 보낸 날로 들어가게
export function applyNote(state, res, newId, at = {}, day) {
  state.pantry ??= []; state.meals ??= [];
  const done = { pantry: [], meals: [] };
  for (const x of res.pantry ?? []) {
    const q = Number(x.qty);
    if (!x.name || !q) continue;
    changeStock(state.pantry, x.name, q, x.unit, newId, x.exp, x.storage);
    done.pantry.push({ name: x.name, qty: q, unit: x.unit });
  }
  for (const m0 of res.meals ?? []) {
    const m = { ...m0, ...at };
    const id = newId();
    if (state.meals.some((x) => x.id === id)) { done.meals.push(id); continue; } // 이미 반영됨
    const n = tableNutri(m.uses, +m.kcal);
    state.meals.push({ id, date: m.date || day, slot: m.slot || '간식', qty: 1, name: m.name, serving: m.serving ?? '', kcal: n?.kcal ?? (+m.kcal || 0), p: n?.p ?? (+m.p || 0), c: n?.c ?? (+m.c || 0), f: n?.f ?? (+m.f || 0), water: estWater(m), ...brothFields(m), ...(n ? { uses: m.uses.map(({ name, qty, unit }) => ({ name, qty, unit })) } : {}), ai: true });
    done.meals.push(id);
  }
  return done;
}
export function undoNote(state, done, newId) {
  for (const x of [...done.pantry].reverse()) changeStock(state.pantry, x.name, -x.qty, x.unit, newId);
  for (const m of state.meals ?? []) if (done.meals.includes(m.id) && Array.isArray(m.took)) for (const x of m.took) putBack(state, x, x.qty, newId); // 재료로 고친 끼니가 뺀 재고도 돌려놓음
  state.meals = state.meals.filter((m) => !done.meals.includes(m.id));
}

// 식단 항목이 깎은 재고: 이 항목을 만든 AI 요청에 음식이 딱 하나일 때만 그 요청의 − 재고가 이 항목 몫.
// 여러 음식이 같이 반영됐거나 냉장고 화면에서 보낸 거면 어느 음식 몫인지 몰라서 null (AI 반영 내역 되돌리기로)
export function mealStock(state, id) {
  const r = (state.aiReqs ?? []).find((x) => x.type === 'note' && x.done?.meals?.includes(id));
  if (!r || r.done.meals.length !== 1 || r.from === 'pantry') return null;
  return { r, used: r.done.pantry.filter((x) => x.qty < 0) };
}
const fmtStock = (xs) => xs.map((x) => `${x.name} ${Math.round(-x.qty * 100) / 100}${x.unit ?? ''}`).join(', ');
// 요리 화면(재료 조정)에서 기록한 끼니는 m.took에 칸별로 실제 뺀 재고 { name, qty(+), unit, storage, exp }를 남김.
// 돌려놓을 땐 그 칸(같은 보관)에 더하고, 0이 돼서 목록에서 빠졌으면 같은 보관·기한으로 다시 만듦
const r3 = (x) => Math.round(x * 1000) / 1000;
const fmtTook = (xs) => fmtStock(xs.map((x) => ({ ...x, qty: -x.qty })));
const putBack = (state, x, q, newId) => { if (q > 0) changeStock((state.pantry ??= []), x.name, q, x.unit, newId, x.exp, x.storage ?? 'fridge'); };
export function mergeTook(xs) {
  const out = [];
  for (const x of xs) {
    const y = out.find((z) => z.name === x.name && z.unit === x.unit && z.storage === x.storage && z.exp === x.exp);
    if (y) y.qty = r3(y.qty + x.qty); else out.push({ ...x });
  }
  return out.filter((x) => x.qty > 0);
}
// ✕로 지울 때: 깎았던 재고를 돌려놓고 요청 기록(done.pantry)에서도 빼서 되돌리기가 두 번 돌려놓지 않게.
// 돌려놓은 건 done.back에 남겨 반영 내역에 표시. 반환: 돌려놓은 재고 글 | '' (깎은 거 없음) | null (연결 모름)
export function removeMeal(state, id, newId) {
  const m = (state.meals ?? []).find((x) => x.id === id);
  const back = m ? giveBack(state, m, newId) : null;
  state.meals = (state.meals ?? []).filter((x) => x.id !== id);
  return back && fmtTook(back);
}
// 끼니가 깎은 재고를 돌려놓음. 반환: 돌려놓은 것 [{ name, qty(+), unit }] | null (연결 모름)
function giveBack(state, m, newId) {
  if (Array.isArray(m.took)) { // 요리 화면에서 기록한 끼니: 뺀 칸에 그대로 돌려놓음
    for (const x of m.took) putBack(state, x, x.qty, newId);
    return m.took;
  }
  const link = mealStock(state, m.id);
  if (!link) return null;
  const { r, used } = link;
  for (const x of used) changeStock((state.pantry ??= []), x.name, -x.qty, x.unit, newId);
  r.done.pantry = r.done.pantry.filter((x) => !used.includes(x));
  if (used.length) r.done.back = [...(r.done.back ?? []), ...used];
  return used.map((x) => ({ ...x, qty: -x.qty }));
}
// 양을 바꿀 때: 깎은 재고도 같은 비율로 더 빼거나 돌려놓음 (요청 기록도 같이 고쳐서 되돌리기가 맞게)
export function scaleMealStock(state, id, from, to, newId) {
  const m = (state.meals ?? []).find((x) => x.id === id);
  if (Array.isArray(m?.took)) {
    if (!m.took.length || !(from > 0) || from === to) return '';
    const k = to / from;
    if (k < 1) {
      for (const x of m.took) { const back = r3(x.qty * (1 - k)); putBack(state, x, back, newId); x.qty = r3(x.qty - back); }
      m.took = m.took.filter((x) => x.qty > 0);
    } else {
      const log = [];
      deductPantry((state.pantry ??= []), m.took.map((x) => ({ name: x.name, qty: r3(x.qty * (k - 1)), unit: x.unit })), log);
      m.took = mergeTook([...m.took, ...log]);
    }
    return fmtTook(m.took);
  }
  const link = mealStock(state, id);
  if (!link || !link.used.length || !(from > 0) || from === to) return '';
  for (const x of link.used) {
    const q = Math.round(x.qty * to / from * 100) / 100;
    changeStock((state.pantry ??= []), x.name, q - x.qty, x.unit, newId);
    x.qty = q;
  }
  return fmtStock(link.used);
}

// 이미 기록한 끼니를 재료 조정 화면으로 열 때 재료 줄: 기록의 uses → (AI가 적은 거면) 그 요청이 준 재료 → 양 글("닭가슴살 200g, 밥 210g") 순.
// 끼니 수량(×)까지 곱한 실제 먹은 양. 못 찾으면 []
export function mealUses(state, m) {
  const r = (state.aiReqs ?? []).find((x) => x.type === 'note' && x.done?.meals?.includes(m.id));
  const fromAi = r?.result?.meals?.[r.done.meals.indexOf(m.id)]?.uses;
  const ok = (us) => Array.isArray(us) && us.some((u) => u?.name && +u.qty > 0);
  const us = ok(m.uses) ? m.uses : ok(fromAi) ? fromAi : servingUses(m.serving);
  const n = +m.qty > 0 ? +m.qty : 1;
  return us.filter((u) => u?.name && +u.qty > 0).map((u) => ({ name: String(u.name).trim(), qty: scaleQty(+u.qty, u.unit || 'g', n), unit: u.unit || 'g' }));
}
export function servingUses(serving) {
  return String(serving ?? '').replace(/^\s*\d+(?:\.\d+)?인분\s*·\s*/, '').split(',').map((x) => x.trim().match(/^(.*\D)\s+(\d+(?:\.\d+)?)\s*([^\d\s]*)$/))
    .filter(Boolean).map((x) => ({ name: x[1].trim(), qty: Number(x[2]), unit: x[3] || '개' }));
}
// 재료 조정 화면에서 이미 기록한 끼니를 고쳐 저장: 전에 뺀 재고를 다 돌려놓고 새 재료로 다시 뺌 → 결과적으로 차이만큼만 바뀜.
// id·날짜는 그대로(AI 요청 연결·동기화 유지), 수량은 1(재료 양이 먹은 양 전체). v = { name, serving, kcal, p, c, f, water, uses, stock, slot }
// 반환: { m, diff: '닭가슴살 50g 더 씀, 밥 30g 돌려놓음' } | null
export function remakeMeal(state, id, v, newId, now = new Date()) {
  const m = (state.meals ?? []).find((x) => x.id === id);
  if (!m) return null;
  const back = giveBack(state, m, newId) ?? [];
  const took = [];
  const uses = (v.uses ?? []).filter((u) => +u.qty > 0).map(({ name, qty, unit }) => ({ name, qty, unit }));
  if (v.stock) deductPantry((state.pantry ??= []), uses, took);
  const nut = { name: v.name || m.name, kcal: +v.kcal || 0, p: +v.p || 0, c: +v.c || 0, f: +v.f || 0, ...(v.water != null ? { water: v.water } : {}) };
  Object.assign(m, nut, { serving: v.serving ?? m.serving, uses, qty: 1, took: mergeTook(took), water: estWater(nut), editedAt: now.toISOString() }, MEAL_SLOTS.includes(v.slot) ? { slot: v.slot } : {});
  if (Array.isArray(v.unk)) m.unk = v.unk; else delete m.unk; // 영양 모르던 재료(나중에 추정 생기면 더함)
  delete m.est;
  return { m, diff: netText(back, m.took) };
}
// 돌려놓은 것과 새로 뺀 것의 차이를 이름·단위별로: "닭가슴살 50g 더 씀, 밥 30g 돌려놓음"
function netText(back, took) {
  const d = new Map();
  const add = (x, k) => { const key = `${x.name}\u0000${x.unit ?? ''}`; const y = d.get(key) ?? { name: x.name, unit: x.unit ?? '', q: 0 }; y.q = r3(y.q + k * x.qty); d.set(key, y); };
  back.forEach((x) => add(x, -1)); took.forEach((x) => add(x, 1));
  return [...d.values()].filter((x) => Math.abs(x.q) > 0.001).map((x) => `${x.name} ${Math.round(Math.abs(x.q) * 100) / 100}${x.unit} ${x.q > 0 ? '더 씀' : '돌려놓음'}`).join(', ');
}

// 반영된 식단 항목 고치기 (끼니 옮기기·이름·영양·양). id는 그대로 둬서 AI 요청(r.done.meals)과 연결 유지,
// editedAt으로 동기화 때 고친 쪽이 이김 (다른 기기가 같은 AI 결과를 원래 값으로 다시 반영해도 안 덮임)
const MEAL_SLOTS = ['아침', '점심', '저녁', '간식'];
export function editMeal(state, id, v, now = new Date(), newId) {
  const m = (state.meals ?? []).find((x) => x.id === id);
  if (!m) return null;
  const was = m.qty ?? 1;
  const num = (x, d) => (x == null || String(x).trim() === '' || !isFinite(+x) ? d : Math.max(0, +x));
  if (MEAL_SLOTS.includes(v.slot)) m.slot = v.slot;
  if (String(v.name ?? '').trim()) m.name = String(v.name).trim();
  if (v.serving != null) m.serving = String(v.serving).trim();
  for (const k of ['kcal', 'p', 'c', 'f']) m[k] = Math.round(num(v[k], m[k] || 0) * 10) / 10;
  m.qty = Math.max(0.1, num(v.qty, m.qty ?? 1));
  if (v.brothEaten != null && v.brothEaten !== '' && isFinite(+v.brothEaten)) m.brothEaten = clamp01(v.brothEaten, 1);
  m.editedAt = now.toISOString();
  if (newId) m.stock = scaleMealStock(state, id, was, m.qty, newId); // 화면 안내용, 저장 전에 지움
  return m;
}

// 레시피 대체 재료 한 줄: "닭가슴살 100g → 두부 150g (−40kcal · 단백질 −9g)"
export function swapText(s) {
  const sign = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');
  const d = [s.kcal != null && `${sign(Math.round(+s.kcal))}kcal`, s.p != null && `단백질 ${sign(Math.round(+s.p * 10) / 10)}g`].filter(Boolean);
  return `${s.from} → ${s.to}${d.length ? ` (${d.join(' · ')})` : ''}`;
}

// 레시피 "만들었어": 쓴 재료만큼 재고에서 빼고, 모자랐던 건 알려줌
export function cookRecipe(state, recipe, newId) {
  state.pantry ??= [];
  const short = [];
  for (const u of recipe.uses ?? []) {
    const have = stockOf(state.pantry, u.name);
    const need = Number(u.qty) || 0;
    if (!need) continue; // 양 없는 양념(적당량)은 재고 계산 안 함
    const haveQ = have ? toUnit(have.qty, have.unit, u.unit) : 0;
    if (haveQ == null || haveQ < need) short.push(u.name);
    if (have && haveQ != null) changeStock(state.pantry, u.name, -Math.min(need, haveQ), u.unit, newId);
  }
  return short;
}

// 끼니 화면에서 말로 적은 한 끼들을 메뉴 이름으로 묶음 (같은 메뉴, 재료·양만 조금씩 다른 변형). 최신 순
export function mealMenus(aiReqs = []) {
  const by = new Map();
  for (const r of [...aiReqs].reverse()) {
    const name = r.type === 'note' && r.slot && r.status === 'done' && r.result?.meals?.[0]?.name;
    if (!name) continue;
    const k = norm(name);
    if (!by.has(k)) by.set(k, { name, variants: [] });
    const v = by.get(k).variants;
    if (!v.some((x) => norm(x) === norm(r.text))) v.push(r.text);
  }
  return [...by.values()];
}

// AI 반영 내역에 보일 요청: 대기 중은 늘, 결과 난 건 그날(d) 것만 (지난 날 건 이미 반영돼서 숨김)
export function aiShownOn(r, d) {
  if (r.status === 'sent') return true;
  const at = r.createdAt ? new Date(r.createdAt) : null;
  const day = r.date ?? (at && new Date(at - at.getTimezoneOffset() * 6e4).toISOString().slice(0, 10));
  return day === d;
}
