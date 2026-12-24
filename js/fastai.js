// photo·note·recipe 요청을 폰에서 제미나이로 바로 처리. 데이터 레포 .github/ai/process.mjs와 같은 지시문·검증
import { askGemini, geminiKeys } from './aiplan.js';

const RAW = 'https://raw.githubusercontent.com/parabellum-9x19/workout-app/main/';
export const DIRECT = ['photo', 'note', 'recipe'];
const ok = {
  photo: (x) => Array.isArray(x.items),
  note: (x) => typeof x.reply === 'string' && Array.isArray(x.pantry) && Array.isArray(x.meals),
  recipe: (x) => Array.isArray(x.recipes) && x.recipes.length > 0,
};

// 요청 글에 나온 음식 이름과 맞는 식약처 성분표 줄
export function dbRows(req, db) {
  const text = [req.text, req.name, req.title, ...(req.uses ?? []).map((u) => u.name)].filter(Boolean).join(' ').replace(/\s/g, '');
  if (!text) return [];
  const t = text + text.replace(/계란/g, '달걀').replace(/후라이/g, '프라이');
  const hit = [];
  for (const row of db) {
    const parts = String(row[0]).split(/[_\s()]+/).filter((x) => x.length >= 2);
    const n = parts.filter((x) => t.includes(x)).length;
    if (n && t.includes(parts[0])) hit.push({ row, score: n === parts.length ? 100 + n * 10 : n * 10 - (parts.length - n) * 5 });
  }
  const seen = new Set(), per = {};
  return hit.sort((a, b) => b.score - a.score).filter(({ row }) => {
    const k = `${row[0]}|${row[1]}`, head = String(row[0]).split(/[_\s]/)[0];
    if (seen.has(k) || (per[head] = (per[head] ?? 0) + 1) > 4) return false;
    return seen.add(k);
  }).slice(0, 15).map((x) => x.row);
}

export async function solveDirect(req, images = [], { keys = geminiKeys(), fetchImpl = fetch } = {}) {
  const get = async (path) => { const r = await fetchImpl(RAW + path); if (!r.ok) throw new Error(`${path} ${r.status}`); return r; };
  const rules = await (await get('docs/ai-requests.md')).text();
  const system = `너는 운동·식단 앱(핏로그)의 AI 요청 처리기야. 아래 규칙 문서대로 요청 하나를 처리해서 결과 JSON 객체 하나만 출력해. 코드블록·설명 없이 JSON만.
웹 검색 도구가 있으면 제품·브랜드·가게 메뉴 영양 확인에 쓰고, 없거나 못 찾으면 일반 지식으로 추정하고 출처 자리에 "추정값(성분표 못 찾음)"이라고 써.
글은 반말 한국어.\n\n${rules}`;
  const kst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
  let text = `지금 시각(KST): ${kst}\n요청 type: ${req.type} (결과 형식은 문서의 \`${req.type}\` 결과)\n요청:\n${JSON.stringify(req, null, 2)}`;
  if (req.type !== 'photo') {
    const rows = dbRows(req, await get('data/food-db.json').then((r) => r.json()).catch(() => []));
    if (rows.length) text += `\n\n식약처 식품영양성분표(공공 DB, 기준량당 값) 중 요청에 나온 이름과 맞는 줄 [이름, 기준량, kcal, 단백질g, 탄수g, 지방g]:\n${rows.map((r) => JSON.stringify(r)).join('\n')}\n맞는 음식이 있으면 이 값을 먹은 양에 맞춰 환산해서 써(1인분·1그릇 무게는 일반적인 양으로). 이 값을 쓴 건 추정값이 아니니 출처에 "식약처 성분표"라고 써. 브랜드 제품처럼 목록에 없는 것만 검색하거나 추정해.`;
  }
  let last;
  for (const search of [true, false]) {
    try {
      const out = await askGemini(text, keys, { fetchImpl, prompt: system, image: images, search });
      if (!ok[req.type](out.result)) throw new Error('형식 안 맞음');
      const est = /추정값/.test(JSON.stringify(out.result)) && !out.sources.length;
      return { ...out.result, id: req.id, type: req.type, by: `gemini:${out.model}${out.sources.length ? '+검색' : ''}${est ? '+추정' : ''}` };
    } catch (e) { last = e; }
  }
  throw last;
}
