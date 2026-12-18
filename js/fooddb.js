// 식약처 식품영양성분DB(품목대표) 이름 검색: data/food-db.json (행: [이름, 기준량, kcal, 단백질, 탄수, 지방])
// 값은 공공 성분표 그대로(AI·앱 추정보다 우선). 처음 검색할 때 한 번 받아서 메모리에 둠
import { matcher } from './ingredients.js';
let rows = null, loading = null;
export const foodDbReady = () => rows !== null;
export function loadFoodDb(done) {
  if (rows || loading) return loading;
  loading = fetch('data/food-db.json').then((r) => (r.ok ? r.json() : [])).catch(() => []).then((x) => { rows = x; loading = null; done?.(); });
  return loading;
}
export const dbName = (n) => String(n).split('_').join(' · ');
// 이름 검색: 완전 일치 → 앞부분 일치 → 포함, 같으면 짧은 이름 먼저. 띄어쓴 단어는 모두 들어가야 함
export function searchFoodDb(q, n = 12, src = rows) {
  const words = String(q ?? '').trim().split(/\s+/).filter(Boolean);
  if (!src || !words.length) return [];
  const ms = words.map(matcher), w0 = words[0].replace(/\s/g, '');
  return src.filter(([name]) => ms.every((m) => m(name)))
    .map((r) => ({ r, k: r[0] === w0 ? 0 : r[0].startsWith(w0) || r[0].split('_').includes(w0) ? 1 : 2 }))
    .sort((a, b) => a.k - b.k || a.r[0].length - b.r[0].length).slice(0, n).map((x) => x.r);
}
// 앱 음식 객체 (diet.js의 foodFromRow와 같은 모양)
export const dbFood = ([name, serving, kcal, p, c, f]) => ({ name: dbName(name), serving, kcal, p, c: c ?? 0, f, db: true });
