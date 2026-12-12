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
