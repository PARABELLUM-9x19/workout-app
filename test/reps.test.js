import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate } from '../js/db.js';
import { hyperReps } from '../js/config.js';

test('벌크업 횟수: 상체 복합 8, 하체·팔·늘린 자세 고립 12, 측면·후면 어깨·종아리 15', () => {
  assert.equal(hyperReps({ name: '덤벨 벤치프레스', pattern: 'push_h' }), 8);
  assert.equal(hyperReps({ name: '덤벨 플라이', pattern: 'push_h' }), 12);
  assert.equal(hyperReps({ name: '고블릿 스쿼트', pattern: 'squat' }), 12);
  assert.equal(hyperReps({ name: '해머컬', pattern: 'bi' }), 12);
  assert.equal(hyperReps({ name: '사이드 레터럴 레이즈', pattern: 'side' }), 15);
});

test('기존 루틴: 예전 기본 횟수만 바꾸고 직접 바꾼 횟수는 그대로, 한 번만', () => {
  const ex = [{ id: 'bp', name: '덤벨 벤치프레스', pattern: 'push_h', kind: 'w' }, { id: 'lr', name: '사이드 레터럴 레이즈', pattern: 'side', kind: 'w' }, { id: 'ab', name: '롤아웃', pattern: 'core', kind: 'r' }];
  const s = migrate({ version: 6, exercises: ex, workouts: [], body: [], settings: { goal: '근비대' },
    routines: [{ id: 'a', items: [{ exerciseId: 'bp', sets: 3, reps: 10 }, { exerciseId: 'lr', sets: 3, reps: 12 }, { exerciseId: 'bp', sets: 2, reps: 6 }, { exerciseId: 'ab', sets: 2, reps: 10 }] }] });
  assert.deepEqual(s.routines[0].items.map((i) => i.reps), [8, 15, 6, 10]);
  s.routines[0].items[0].reps = 10;
  assert.equal(migrate(s).routines[0].items[0].reps, 10);
});
