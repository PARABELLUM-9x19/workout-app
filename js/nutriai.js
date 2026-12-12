// 영양 모르는 재료(포장 제품 등)를 제미나이가 이름으로 추정 → 내 재료(myIngr)에 '추정'으로 저장.
// 라벨 값으로 다시 넣으면(같은 이름·단위) 그걸로 덮어씀. 키는 aiplan.js와 같은 것(이 기기에만)
import { askGemini, geminiKeys } from './aiplan.js';
import { labelIngr } from './ingredients.js';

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
