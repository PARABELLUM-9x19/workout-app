import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restock, toggleKeep } from '../js/shopping.js';
import { cookable } from '../js/ingredients.js';

test('상비 재료는 30% 밑이면 장보기에 자동으로 한 번만 들어간다', () => {
  const st = { pantry: [{ id: 'a', name: '계란', qty: 2, unit: '개' }], shop: [] };
  toggleKeep(st, { name: '계란', unit: '개', qty: 30 });
  let n = 0;
  assert.deepEqual(restock(st, () => `i${n++}`), ['계란']);
  assert.equal(st.shop[0].qty, 28);
  assert.deepEqual(restock(st, () => `i${n++}`), []);
  st.pantry[0].qty = 20;
  st.shop = [];
  assert.deepEqual(restock(st, () => 'x'), []);
});

test('레시피 추천은 같은 조건이면 목표 단백질을 더 채우는 쪽이 먼저', () => {
  const book = [
    { title: '가벼움', p: 10, uses: [{ name: '계란', qty: 2, unit: '개' }] },
    { title: '든든', p: 45, uses: [{ name: '계란', qty: 2, unit: '개' }] },
  ];
  const out = cookable(book, ['계란'], [], 40);
  assert.equal(out[0].r.title, '든든');
});
