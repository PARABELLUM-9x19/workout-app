// 영양 모르는 재료(포장 제품 등)를 제미나이가 이름으로 추정 → 내 재료(myIngr)에 '추정'으로 저장.
// 라벨 값으로 다시 넣으면(같은 이름·단위) 그걸로 덮어씀. 키는 aiplan.js와 같은 것(이 기기에만)
import { askGemini, geminiKeys } from './aiplan.js';
import { labelIngr, item, totals } from './ingredients.js';

export const NUTRI_PROMPT = `너는 한국 식품 영양 전문가야. 입력은 재료·제품 이름과 단위 목록이야.
각 이름의 영양을 추정해. 브랜드 제품(예: 사세 순살 가라아게)이면 그 제품 라벨 값을 아는 만큼, 모르면 비슷한 시판 제품 평균으로.
냉동·가공 제품은 포장 그대로(조리 전) 기준. 단위가 g이면 100g당, ml이면 100ml당 값.
단위가 g·ml가 아니면(개, 팩, 봉 등) 100g당 값과 함께 그 단위 1개의 무게 g(unitG)도 줘.
출력은 JSON 하나만:
{"items":{"<입력 이름 그대로>":{"kcal":숫자,"p":단백질g,"c":탄수g,"f":지방g,"unitG":숫자(필요할 때만)}}}
전혀 모르는 건 빼.`;

const WEIGHT = ['g', 'ml'];
// 결과 검증 → labelIngr 형식 내 재료 목록 (est: true). 말 안 되는 값은 버림
export function validateNutri(res, wants) {
  const items = res && typeof res === 'object' && res.items && typeof res.items === 'object' ? res.items : null;
  if (!items) throw new Error('형식이 이상해');
  const out = [];
  for (const { name, unit } of wants) {
    const a = items[name];
    if (!a || typeof a !== 'object') continue;
    const [kcal, p, c, f] = ['kcal', 'p', 'c', 'f'].map((k) => Number(a[k] ?? 0));
    if (![kcal, p, c, f].every((v) => Number.isFinite(v) && v >= 0)) continue;
    if (kcal > 950 || p > 100 || c > 100 || f > 100 || p + c + f > 105) continue;
    if (kcal === 0 && p + c + f > 1) continue;
    const add = (u, base, k) => out.push({ ...labelIngr({ name, base, unit: u, kcal: kcal * k, p: p * k, c: c * k, f: f * k }), est: true });
    if (WEIGHT.includes(unit)) { add(unit, 100, 1); continue; }
    add('g', 100, 1); // 개·팩 단위여도 g로 쓸 때가 있어서 100g당도 같이
    const g = Number(a.unitG);
    if (g >= 1 && g <= 3000) add(unit, 1, g / 100);
  }
  return out;
}

// wants: [{ name, unit }]. 성공하면 추정 내 재료 목록, 키 없으면 null. 실패는 throw
export async function geminiNutri(wants, opts = {}) {
  const keys = opts.keys ?? geminiKeys();
  if (!keys.length || !wants.length) return null;
  const out = await askGemini({ items: wants }, keys, { ...opts, prompt: NUTRI_PROMPT });
  return validateNutri(out.result, wants);
}

// 추정값을 내 재료에 넣음. 같은 이름·단위에 라벨 값(est 아님)이 이미 있으면 안 건드림
export function mergeEst(mine, ests, mkId) {
  const added = [];
  for (const e of ests) {
    const i = mine.findIndex((x) => x.name === e.name && x.unit === e.unit);
    if (i >= 0 && !mine[i].est) continue;
    if (i >= 0) mine.splice(i, 1);
    mine.push({ id: mkId(), ...e });
    added.push(e.name);
  }
  return added;
}

// ---------- 이미 기록한 끼니: 그때 영양 모르던 재료(0으로 들어감)를 지금 아는 영양(추정 포함)으로 더해 줌 ----------
// m.uses: 1인분(qty 1) 재료, m.kcal 등도 1인분. m.unk: 기록할 때 영양 모르던 재료 이름(새 기록부터). 없으면 예전 기록이라 추정 빼고 다시 따져 봄
const NUT = ['kcal', 'p', 'c', 'f', 'w'];
const base = (mine) => mine.filter((x) => !x.est);
const useOk = (u) => u?.name && +u.qty > 0;
const candOf = (m, mine) => (m.uses ?? []).filter((u) => useOk(u) && (Array.isArray(m.unk) ? m.unk.includes(u.name) : !item(u.name, +u.qty, u.unit || 'g', base(mine)).per));
// names를 주면 그 이름만. 바뀐 끼니 수 반환
export function fillMeals(meals, mine, names = null, now = new Date()) {
  let n = 0;
  for (const m of meals ?? []) {
    if (!Array.isArray(m.uses) || (Array.isArray(m.unk) && !m.unk.length)) continue;
    const cand = candOf(m, mine).filter((u) => !names || names.includes(u.name));
    if (!cand.length) continue;
    const add = { kcal: 0, p: 0, c: 0, f: 0, w: 0 }, got = [];
    for (const u of cand) { const it = item(u.name, +u.qty, u.unit || 'g', mine); if (!it.per) continue; for (const k of NUT) add[k] += it.per[k] * it.qty; got.push(u.name); }
    if (!got.length) continue;
    if (!Array.isArray(m.unk)) { // 예전 기록: 아는 재료 합과 거의 같을 때만(= 모르는 재료가 0으로 들어간 것) 더함. AI·레시피 합계로 이미 들어간 값이면 안 건드림
      const k0 = totals(m.uses.filter((u) => useOk(u) && !cand.includes(u)).map((u) => item(u.name, +u.qty, u.unit || 'g', base(mine)))).kcal;
      if (Math.abs((+m.kcal || 0) - k0) > Math.max(15, add.kcal * 0.15)) { m.unk = []; n++; continue; }
    }
    const r1 = (x) => Math.round(x * 10) / 10;
    m.kcal = Math.round((+m.kcal || 0) + add.kcal);
    for (const k of ['p', 'c', 'f']) m[k] = r1((+m[k] || 0) + add[k]);
    if (m.water != null && m.water !== '' && isFinite(+m.water)) m.water = Math.round(+m.water + add.w);
    m.unk = (Array.isArray(m.unk) ? m.unk : candOf(m, mine).map((u) => u.name)).filter((x) => !got.includes(x));
    m.est = true;
    m.editedAt = now.toISOString();
    n++;
  }
  return n;
}
// 끼니들에서 아직 영양을 아무도 모르는 재료 (제미나이에 물어볼 것) [{ name, unit }]
export function mealUnknowns(meals, mine) {
  const seen = new Set(), out = [];
  for (const m of meals ?? []) {
    if (!Array.isArray(m.uses) || (Array.isArray(m.unk) && !m.unk.length)) continue;
    for (const u of candOf(m, mine)) if (!item(u.name, +u.qty, u.unit || 'g', mine).per && !seen.has(u.name)) { seen.add(u.name); out.push({ name: u.name, unit: u.unit || 'g' }); }
  }
  return out;
}

// ---------- 영양성분표 사진 → 라벨 값 (제미나이가 읽음). 확인 화면(라벨 값 폼)에 채워서 사용자가 넣음 ----------
export const LABEL_UNITS = ['g', 'ml', '개', '팩', '스쿱', '장'];
export const LABEL_PROMPT = `너는 한국 식품 영양성분표를 읽는 사람이야. 사진의 영양성분표(영양정보) 값을 그대로 옮겨.
표에 적힌 기준(예: "100g당", "총 내용량 300g당", "1개(30g)당", "1회 제공량 200ml당") 중 하나를 골라 그 기준 값으로.
"100g당"·"100ml당"이 있으면 그걸 우선. 기준이 g·ml면 unit은 g·ml, base는 그 숫자. "1개당"처럼 개수 기준이면 unit은 개·팩·스쿱·장 중 맞는 것, base는 개수.
제품 이름이 보이면 name에(브랜드 빼고 짧게), 안 보이면 빈 문자열. 사진에 없는 값을 지어내지 마.
출력은 JSON 하나만: {"name":"","base":숫자,"unit":"g","kcal":숫자,"p":단백질g,"c":탄수화물g,"f":지방g}
영양성분표가 안 보이거나 못 읽으면 {"error":"이유"}`;

// 결과 검증 → 폼에 넣을 값 { name, base, unit, kcal, p, c, f }. 못 읽었거나 말 안 되면 throw
export function validateLabel(res) {
  if (!res || typeof res !== 'object' || res.error) throw new Error('성분표를 못 읽었어');
  const u = String(res.unit ?? '').trim();
  const unit = LABEL_UNITS.includes(u) ? u : /^(ml|mL|밀리)/.test(u) ? 'ml' : /^(g|그램)$/.test(u) || !u ? 'g' : '개'; // 봉·컵 같은 건 개로
  const base = Number(res.base) > 0 ? Number(res.base) : (unit === 'g' || unit === 'ml' ? 100 : 1);
  const [kcal, p, c, f] = ['kcal', 'p', 'c', 'f'].map((k) => Number(res[k] ?? 0));
  if (![kcal, p, c, f].every((v) => Number.isFinite(v) && v >= 0) || base > 5000 || (kcal === 0 && p + c + f === 0)) throw new Error('성분표를 못 읽었어');
  if (unit === 'g' || unit === 'ml') {
    const k = 100 / base;
    if (kcal * k > 950 || (p + c + f) * k > 105) throw new Error('읽은 값이 이상해');
  }
  const r1 = (x) => Math.round(x * 10) / 10;
  return { name: typeof res.name === 'string' ? res.name.trim().slice(0, 40) : '', base, unit, kcal: Math.round(kcal), p: r1(p), c: r1(c), f: r1(f) };
}
// image: { mime, data(base64) }. 키 없으면 null
export async function geminiLabel(image, opts = {}) {
  const keys = opts.keys ?? geminiKeys();
  if (!keys.length) return null;
  const out = await askGemini({ task: '이 사진의 영양성분표를 읽어줘' }, keys, { ...opts, prompt: LABEL_PROMPT, image });
  return validateLabel(out.result);
}

// ---------- 추정값 다시 확인: 제미나이가 구글 검색으로 실제 제품 영양성분표를 찾아 바꿈 ----------
// 찾으면 est 빼고 srch(검색) 표시. 못 찾으면 추정 그대로 두고 chk(확인한 때) 적어서 한동안 다시 안 물음. 라벨 값(est·srch 아님)은 절대 안 건드림
export const SEARCH_PROMPT = `너는 한국 식품 영양 전문가야. 입력은 영양을 추정만 해 둔 재료·제품 이름과 단위 목록이야.
구글 검색으로 각 제품의 실제 영양성분표 값(제조사·쇼핑몰 상세페이지·식약처 식품영양성분 DB)을 찾아.
브랜드 제품이면 그 제품 값, 일반 식재료면 식약처 DB 값. 냉동·가공 제품은 포장 그대로(조리 전) 기준. 단위가 g이면 100g당, ml이면 100ml당 값.
단위가 g·ml가 아니면(개, 팩, 봉 등) 100g당 값과 함께 그 단위 1개의 무게 g(unitG)도 줘.
검색해서 찾은 것만 넣고, 못 찾았거나 확실하지 않은 건 빼(추측 금지).
출력은 JSON 하나만:
{"items":{"<입력 이름 그대로>":{"kcal":숫자,"p":단백질g,"c":탄수g,"f":지방g,"unitG":숫자(필요할 때만)}}}`;
export const RECHECK_MAX = 5; // 한 번에 물어볼 재료 수
export const RECHECK_AGAIN = 14 * 864e5; // 못 찾은 건 2주 뒤에 다시

// 다시 확인할 재료 [{ name, unit }] (이름당 하나, g 말고 다른 단위가 있으면 그걸로 물어서 1개 무게도 받음)
export function recheckWants(mine, now = new Date(), max = RECHECK_MAX) {
  const by = new Map();
  for (const x of mine ?? []) {
    if (!x.est || (x.chk && now - new Date(x.chk) < RECHECK_AGAIN)) continue;
    const u = by.get(x.name);
    if (!u || u === 'g') by.set(x.name, x.unit);
  }
  return [...by].slice(0, max).map(([name, unit]) => ({ name, unit }));
}
// 검색 결과를 내 재료에 반영. 바뀐 이름들 반환
export function applySearch(mine, found, wants, mkId, now = new Date()) {
  const got = new Set();
  for (const e of found) {
    const i = mine.findIndex((x) => x.name === e.name && x.unit === e.unit);
    if (i >= 0 && !mine[i].est) continue; // 라벨 값·이미 검색한 값
    const { est, ...v } = e;
    if (i >= 0) mine.splice(i, 1, { id: mine[i].id, ...v, srch: true }); else mine.push({ id: mkId(), ...v, srch: true });
    got.add(e.name);
  }
  for (const x of mine) if (x.est && wants.some((w) => w.name === x.name) && !got.has(x.name)) x.chk = now.toISOString();
  return [...got];
}
// 한 번 돌리기. 키 없거나 할 게 없으면 null, 성공하면 바뀐 이름들. 실패는 throw (그때는 chk 안 적음)
export async function geminiRecheck(mine, mkId, opts = {}) {
  const keys = opts.keys ?? geminiKeys();
  const now = opts.now ?? new Date();
  const wants = recheckWants(mine, now);
  if (!keys.length || !wants.length) return null;
  const out = await askGemini({ items: wants }, keys, { ...opts, prompt: SEARCH_PROMPT, search: true });
  const found = out.sources?.length ? validateNutri(out.result, wants) : []; // 검색을 실제로 안 했으면 못 찾은 걸로
  return applySearch(mine, found, wants, mkId, now);
}
// 제미나이 돌 때 같이: 하루 한 번만 (settings.estChk = 날짜)
export function recheckDue(state, now = new Date()) {
  const d = now.toISOString().slice(0, 10);
  if (state.settings?.estChk === d || !recheckWants(state.myIngr, now).length) return false;
  (state.settings ??= {}).estChk = d;
  return true;
}

// ---------- 끼니 다시 분석: 이미 기록한 한 끼를 제미나이가 처음부터 다시 계산 → 이전 값과 비교하고 확인 뒤 덮어씀 ----------
export const MEAL_PROMPT = `너는 한국 음식 영양 전문가야. 입력은 사용자가 먹은 한 끼 기록(이름·양·재료·원문 문장)이야.
수량 ×1 기준(한 번 먹은 양) 영양을 처음부터 다시 계산해. 재료·양이 있으면 재료별로 합산하고, 시판 제품·브랜드는 아는 라벨 값 기준, 식약처 식품영양성분표 수준으로 현실적으로.
기존 값(prev)은 틀렸을 수 있으니 참고만 하고 그대로 베끼지 마.
출력은 JSON 하나만: {"kcal":숫자,"p":단백질g,"c":탄수g,"f":지방g,"note":"근거 한 줄(반말)"}`;

// 결과 검증 → { kcal, p, c, f, note }. 말 안 되면 throw
export function validateMeal(res) {
  const [kcal, p, c, f] = ['kcal', 'p', 'c', 'f'].map((k) => Number(res?.[k]));
  if (![kcal, p, c, f].every((v) => Number.isFinite(v) && v >= 0) || kcal > 4000 || kcal === 0 && p + c + f > 1) throw new Error('결과가 이상해');
  if (Math.abs(kcal - (p * 4 + c * 4 + f * 9)) > Math.max(80, kcal * 0.3)) throw new Error('열량이랑 영양소가 안 맞아'); // 4·4·9 합과 크게 다르면 버림
  const r1 = (x) => Math.round(x * 10) / 10;
  return { kcal: Math.round(kcal), p: r1(p), c: r1(c), f: r1(f), note: typeof res.note === 'string' ? res.note.trim().slice(0, 120) : '' };
}
// 기록 → 제미나이에 보낼 입력. text = 말로 적었던 원문(있으면)
export const mealAsk = (m, text = '') => ({ name: m.name, serving: m.serving || undefined, qty: m.qty ?? 1, uses: (m.uses ?? []).map(({ name, qty, unit }) => ({ name, qty, unit })), ...(text ? { text } : {}), prev: { kcal: m.kcal, p: m.p, c: m.c, f: m.f } });
// 키 없으면 null, 실패는 throw
export async function geminiMeal(m, text = '', opts = {}) {
  const keys = opts.keys ?? geminiKeys();
  if (!keys.length) return null;
  const out = await askGemini(mealAsk(m, text), keys, { ...opts, prompt: MEAL_PROMPT });
  return validateMeal(out.result);
}
// 재분석 추천: 재료 합(아는 재료만 다 있을 때)과 기록된 값이 크게 다르면 true
export function mealSuspect(m, mine = []) {
  const us = (m.uses ?? []).filter(useOk);
  if (!us.length || !(+m.kcal > 0)) return false;
  const its = us.map((u) => item(u.name, +u.qty, u.unit || 'g', mine));
  if (its.some((x) => !x.per)) return false;
  const k = totals(its).kcal;
  return Math.abs(k - m.kcal) > Math.max(80, Math.max(k, m.kcal) * 0.25);
}
