import test from 'node:test';
import assert from 'node:assert/strict';
import { adjustSets } from '../js/stats.js';

const now = new Date('2026-12-07T12:00:00');
const ex = [{ id: 'bp', part: '가슴', pattern: 'press' }, { id: 'fly', part: '가슴', pattern: 'fly' }, { id: 'row', part: '등', pattern: 'row' }, { id: 'sq', part: '하체', pattern: 'squat' }];
const day = (d, entries) => ({ id: d, date: new Date(now - d * 864e5).toISOString(), finished: true, entries });
const sets = (n) => Array.from({ length: n }, () => ({ w: 10, r: 10, type: 'n' }));
const items = [{ exerciseId: 'bp', sets: 3, reps: 10 }, { exerciseId: 'fly', sets: 2, reps: 12 }, { exerciseId: 'row', sets: 3, reps: 10 }, { exerciseId: 'sq', sets: 3, reps: 10 }];

test('기록 4번 미만이면 루틴 그대로', () => {
  const state = { exercises: ex, workouts: [1, 2, 3].map((d) => day(d, [{ exerciseId: 'bp', sets: sets(1) }])) };
  assert.deepEqual(adjustSets(state, items, now), items);
});

test('적게 한 부위는 첫 종목 +1, 많이 한 부위는 -1, 적당하면 그대로', () => {
  // 가슴 4일×2 = 8 (<10), 등 4일×6 = 24 (>20), 하체 4일×3 = 12
  const state = { exercises: ex, workouts: [1, 2, 3, 4].map((d) => day(d, [{ exerciseId: 'bp', sets: sets(2) }, { exerciseId: 'row', sets: sets(6) }, { exerciseId: 'sq', sets: sets(3) }])) };
  const out = adjustSets(state, items, now);
  assert.deepEqual(out.map((i) => i.sets), [4, 2, 2, 3]);
});
