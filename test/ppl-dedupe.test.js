import test from 'node:test';
import assert from 'node:assert/strict';
import { dedupePpl } from '../js/ppl.js';

test('밀기·당기기·하체가 2벌이면 하나씩만 남기고 운동 기록은 남긴 루틴에 연결', () => {
  const st = { settings: { pplV: 1 }, routines: [{ id: 'g', gym: true, name: '헬스장 · 전신 A' }, { id: 'b', name: '밀기' }, { id: 'a', name: '밀기' }, { id: 'c', name: '하체' }], workouts: [{ routineId: 'b' }] };
  assert.equal(dedupePpl(st), true);
  assert.deepEqual(st.routines.map((r) => r.id), ['g', 'a', 'c']);
  assert.equal(st.workouts[0].routineId, 'a');
  assert.equal(dedupePpl(st), false);
});
