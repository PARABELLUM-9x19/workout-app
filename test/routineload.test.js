import test from 'node:test';
import assert from 'node:assert/strict';
import { routineLoad } from '../js/stats.js';

// 실제 기록: 8종목·19세트 → 80분, 7종목·17세트 → 84분 (옛 식은 51·45분)
test('예상 시간에 웜업·준비·전환 포함', () => {
  const state = { settings: { rest: 120 }, exercises: [{ id: 'a', kind: 'w', pattern: 'squat' }] };
  const items = Array.from({ length: 8 }, () => ({ exerciseId: 'a', sets: 2, reps: 12 }));
  const m = routineLoad(state, { items }, 120).minutes;
  assert.ok(m >= 70 && m <= 90, String(m));
  state.settings.warmSets = false;
  assert.ok(routineLoad(state, { items }, 120).minutes < m);
});

import { fitToMinutes } from '../js/stats.js';
test('fitToMinutes: 실제 예상 시간을 목표 분에 맞춤', () => {
  const state = { settings: { rest: 120 }, exercises: ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, kind: 'w', pattern: 'squat' })) };
  const items = state.exercises.map((e) => ({ exerciseId: e.id, sets: 3, reps: 10 }));
  const min = (its, o) => routineLoad(state, { items: its }, 120, null, o).minutes;
  for (const m of [30, 60, 90]) {
    const f = fitToMinutes(state, items, m);
    assert.ok(min(f) <= m && min(f) >= m - 8, `${m}: ${min(f)}`);
  }
  assert.ok(fitToMinutes(state, items.map((i) => ({ ...i, sets: 2 })), 90).some((i) => i.sets > 2)); // 남으면 세트 늘림
  assert.ok(fitToMinutes(state, items, 30).length < 6); // 모자라면 종목 뺌
});

import { EQ_PRESET } from '../js/generator.js';
import { FIT_OPTS } from '../js/stats.js';
test('빠른 루틴 칩: 철봉 장비·5/30/60/90분 기준', () => {
  assert.deepEqual(EQ_PRESET.철봉, ['매트', '풀업바']);
  assert.deepEqual(Object.keys(FIT_OPTS), ['5', '30', '60', '90']);
});
