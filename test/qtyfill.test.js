import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qtyRequests, applyQty, needQty } from '../js/qtyfill.js';

const mk = () => ({ recipes: [
  { id: 'a', title: '무양', uses: [{ name: '닭가슴살', qty: 0, unit: 'g' }, { name: '양파', qty: 0, unit: '개' }], steps: ['볶는다'] },
  { id: 'b', title: '있음', uses: [{ name: '두부', qty: 1, unit: '개' }] },
  { id: 'c', title: '링크', linkOnly: true, uses: [] },
] });

test('양 없는 레시피만 묶어서 한 번만 물어본다', () => {
  const st = mk();
  const reqs = qtyRequests(st);
  assert.equal(reqs.length, 1);
  assert.deepEqual(reqs[0].recipes.map((r) => r.id), ['a']);
  assert.equal(needQty(st.recipes[0]), false);
  assert.equal(qtyRequests(st).length, 0);
});

test('답이 오면 채우고(추정 표시), 못 채우면 숨김 표시', () => {
  const st = mk(), [req] = qtyRequests(st);
  assert.equal(applyQty(st, req.id, { recipes: [{ id: 'a', uses: [{ name: '닭가슴살', qty: 200, unit: 'g' }] }] }), 1);
  assert.equal(st.recipes[0].uses[0].qty, 200);
  assert.equal(st.recipes[0].qtyEst, true);
  const st2 = mk(), [r2] = qtyRequests(st2);
  applyQty(st2, r2.id, { recipes: [{ id: 'a', uses: [] }] });
  assert.equal(st2.recipes[0].qtyFail, true);
});
