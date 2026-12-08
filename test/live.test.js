import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planSummary, volumeDelta } from '../js/stats.js';

test('시작 전 요약: 무게형 위주면 볼륨 합', () => {
  const s = planSummary([{ kind: 'w', w: 60, r: 8, sets: 3 }, { kind: 'w', w: 20, r: 10, sets: 2 }, { kind: 'r', w: 0, r: 15, sets: 3 }]);
  assert.deepEqual(s, { exercises: 3, sets: 8, volume: 1840, showVolume: true });
});

test('시작 전 요약: 맨몸 위주면 볼륨 숨김, 세트 수만', () => {
  const s = planSummary([{ kind: 'r', w: 0, r: 15, sets: 3 }, { kind: 't', w: 0, r: 30, sets: 2 }, { kind: 'w', w: 20, r: 10, sets: 2 }]);
  assert.equal(s.showVolume, false);
  assert.equal(s.sets, 7);
  assert.equal(planSummary([]).showVolume, false);
});

test('볼륨 비교: 한 세트 수만큼만 지난번 앞 세트와 비교, 웜업은 뺌', () => {
  const prev = [{ w: 20, r: 10, type: 'w' }, { w: 60, r: 8 }, { w: 60, r: 8 }, { w: 60, r: 6 }];
  assert.deepEqual(volumeDelta([{ w: 60, r: 10 }], prev), { now: 600, before: 480, diff: 120, n: 1 });
  assert.equal(volumeDelta([{ w: 60, r: 8 }, { w: 55, r: 8 }], prev).diff, -40);
  assert.equal(volumeDelta([{ w: 10, r: 10, type: 'w' }], prev), null);
  assert.equal(volumeDelta([{ w: 60, r: 8 }], null), null);
});
