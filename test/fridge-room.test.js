import test from 'node:test';
import assert from 'node:assert/strict';
import { roomShelfOf, lookOf } from '../js/fridge.js';
test('실온 자동 분류', () => {
  const t = { 참치캔: 'rc', 라면: 'rc', 간장: 'rs', 올리브유: 'rs', 과자: 'rk', 커피: 'rk', 견과: 'rd', 멸치: 'rd', 양파: 'ro' };
  for (const [n, k] of Object.entries(t)) assert.equal(roomShelfOf(n), k, n);
});
test('직접 옮긴 칸 유지, 예전 냉장 칸 값은 재분류', () => {
  assert.equal(lookOf({ name: '라면', storage: 'room', shelf: 'ro' })[0], 'ro');
  assert.equal(lookOf({ name: '라면', storage: 'room', shelf: 'e' })[0], 'rc');
  assert.equal(lookOf({ name: '우유', shelf: 'd' })[0], 'd');
});
