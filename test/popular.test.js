import test from 'node:test';
import assert from 'node:assert/strict';
import { seedPopular } from '../js/db.js';
import { POPULAR } from '../js/popular-recipes.js';
import { cookable } from '../js/ingredients.js';

test('인기 레시피는 한 번만 들어가고 내 레시피·삭제는 그대로', () => {
  const s = { recipes: [{ id: 'mine', title: '계란찜', uses: [] }], settings: {} };
  seedPopular(s);
  assert.equal(s.recipes.length, POPULAR.length); // 같은 제목 1개는 건너뜀 + 내 것 1개
  assert.equal(s.recipes.find((r) => r.title === '계란찜').id, 'mine');
  s.recipes.pop();
  const n = s.recipes.length;
  seedPopular(s);
  assert.equal(s.recipes.length, n); // 지운 건 다시 안 생김
});
test('인기 레시피 데이터: 재료·단계 있고 재료로 찾힘', () => {
  for (const r of POPULAR) { assert.ok(r.uses.length && r.steps.length && r.kcal > 0, r.title); }
  assert.ok(cookable(POPULAR, ['닭가슴살']).length >= 3);
});
