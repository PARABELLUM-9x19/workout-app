import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allTargetsDone } from '../js/stats.js';

const s = (n, type) => Array.from({ length: n }, () => (type ? { w: 5, r: 10, type } : { w: 10, r: 10 }));
const wo = (entries, x = {}) => ({ entries, ...x });

test('목표 세트 다 하면 끝내기 상태, 웜업은 안 셈', () => {
  assert.equal(allTargetsDone(wo([{ target: { sets: 2 }, sets: [...s(1, 'w'), ...s(2)] }, { target: { sets: 1 }, sets: s(1) }])), true);
  assert.equal(allTargetsDone(wo([{ target: { sets: 2 }, sets: [...s(1, 'w'), ...s(1)] }])), false);
});

test('목표 없는 종목·시작 전·기록 수정·빈 운동이면 아님', () => {
  assert.equal(allTargetsDone(wo([{ target: { sets: 1 }, sets: s(1) }, { sets: s(3) }])), false);
  assert.equal(allTargetsDone(wo([{ target: { sets: 1 }, sets: s(1) }], { pending: true })), false);
  assert.equal(allTargetsDone(wo([{ target: { sets: 1 }, sets: s(1) }], { orig: {} })), false);
  assert.equal(allTargetsDone(wo([])), false);
  assert.equal(allTargetsDone(null), false);
});

test('목표보다 더 해도 끝내기 상태 유지', () => {
  assert.equal(allTargetsDone(wo([{ target: { sets: 1 }, sets: s(3) }])), true);
});
