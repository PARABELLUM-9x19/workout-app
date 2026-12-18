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
