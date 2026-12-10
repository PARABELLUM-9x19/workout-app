// 재료표(js/ingredients.js)에 없는 재료 이름을 많이 쓴 순으로 뽑는다. 판단은 사람/Claude가, 훑기는 이 스크립트가.
// 사용: npm run ingr-audit -- <backup.json 경로>  (workout-data의 backup.json)
// 출력은 재료 이름과 횟수뿐 (개인 수치 없음). 결과를 PR 본문·레포에 넣을 땐 이름만.
import { readFileSync } from 'node:fs';
import { findIngr } from '../js/ingredients.js';
const f = process.argv[2];
if (!f) { console.error('사용: npm run ingr-audit -- <backup.json>'); process.exit(1); }
const d = JSON.parse(readFileSync(f, 'utf8'));
const count = new Map();
const add = (u) => { const n = typeof u === 'string' ? u : u?.name; if (n && !findIngr(n)) count.set(n, (count.get(n) ?? 0) + 1); };
for (const r of d.recipes ?? []) (r.uses ?? []).forEach(add);
for (const m of d.meals ?? []) (m.uses ?? []).forEach(add);
const rows = [...count].sort((a, b) => b[1] - a[1]);
console.log(`표에 없는 재료 ${rows.length}종`);
for (const [n, c] of rows) console.log(`${c}\t${n}`);
