import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { claim, check, setOnLost } = await import('../js/single.js');
const { save, KEY } = await import('../js/db.js');

test('새 창이 주인이 되면 이전 창은 저장 안 하고, 계속하기 누르면 다시 저장', () => {
  let lost = 0; setOnLost(() => lost++);
  claim();
  save({ a: 1 });
  assert.equal(JSON.parse(mem.get(KEY)).a, 1);
  mem.set('workout-app/active', 'other-window'); // 다른 창이 열림
  assert.equal(check(), false);
  assert.equal(lost, 1);
  save({ a: 2 });
  assert.equal(JSON.parse(mem.get(KEY)).a, 1, '이전 창은 덮어쓰면 안 됨');
  check(); assert.equal(lost, 1, '가림막은 한 번만');
  claim();
  save({ a: 3 });
  assert.equal(JSON.parse(mem.get(KEY)).a, 3);
  assert.equal(mem.get('workout-app/active') !== 'other-window', true);
});
