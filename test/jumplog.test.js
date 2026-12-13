import test from 'node:test';
import assert from 'node:assert/strict';
import { why, on } from '../js/jumplog.js';

test('들썩임 기록: 꺼져 있으면 아무것도 안 함, 직전 일만 원인으로 봄', () => {
  assert.equal(on, false); // 노드엔 location 없음 → 꺼짐
  assert.equal(why(100, 'draw'), 'draw');
  assert.equal(why(2000, 'draw'), '?');
});
