import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate } from '../js/db.js';
import { hyperReps } from '../js/config.js';

test('벌크업 횟수: 상체 복합 8, 하체·팔·늘린 자세 고립 12, 측면·후면 어깨·종아리 20', () => {
  assert.equal(hyperReps({ name: '덤벨 벤치프레스', pattern: 'push_h' }), 8);
  assert.equal(hyperReps({ name: '덤벨 플라이', pattern: 'push_h' }), 12);
  assert.equal(hyperReps({ name: '고블릿 스쿼트', pattern: 'squat' }), 12);
  assert.equal(hyperReps({ name: '해머컬', pattern: 'bi' }), 12);
  assert.equal(hyperReps({ name: '사이드 레터럴 레이즈', pattern: 'side' }), 20);
});

test('기존 루틴: 예전 기본 횟수만 바꾸고 직접 바꾼 횟수는 그대로, 한 번만', () => {
  const ex = [{ id: 'bp', name: '덤벨 벤치프레스', pattern: 'push_h', kind: 'w' }, { id: 'lr', name: '사이드 레터럴 레이즈', pattern: 'side', kind: 'w' }, { id: 'ab', name: '롤아웃', pattern: 'core', kind: 'r' }];
  const s = migrate({ version: 6, exercises: ex, workouts: [], body: [], settings: { goal: '근비대' },
    routines: [{ id: 'a', items: [{ exerciseId: 'bp', sets: 3, reps: 10 }, { exerciseId: 'lr', sets: 3, reps: 12 }, { exerciseId: 'bp', sets: 2, reps: 6 }, { exerciseId: 'ab', sets: 2, reps: 10 }] }] });
  assert.deepEqual(s.routines[0].items.map((i) => i.reps), [8, 20, 6, 10]);
  s.routines[0].items[0].reps = 10;
  assert.equal(migrate(s).routines[0].items[0].reps, 10);
});

test('철봉: 새 구성엔 네거티브 풀업·행잉 니 레이즈, 풀업·친업은 자동 구성에 안 들어감', async () => {
  const { generateRoutines } = await import('../js/generator.js');
  const { DEFAULT_EXERCISES } = await import('../js/config.js');
  const { makeExercise } = await import('../js/db.js');
  const ex = DEFAULT_EXERCISES.map(makeExercise);
  const { routines } = generateRoutines(ex, { equipment: ['매트', '덤벨', '벤치', '복근롤러', '풀업바'], goal: '근비대', days: 7, minutes: 60, split: 'full' });
  const names = routines.flatMap((r) => r.items.map((i) => ex.find((e) => e.id === i.exerciseId).name));
  assert.ok(names.includes('네거티브 풀업'));
  assert.ok(!names.some((n) => ['풀업', '친업', '행잉 레그레이즈'].includes(n)));
});

test('기존 루틴: 덤벨 풀오버 → 네거티브 풀업 한 번만 교체, 이력(운동 기록)은 그대로', () => {
  const ex = [{ id: 'po', name: '덤벨 풀오버', pattern: 'pull_v', kind: 'w', part: '등', needs: ['덤벨', '매트'] }];
  const s = migrate({ version: 6, exercises: ex, workouts: [{ id: 'w', entries: [{ exerciseId: 'po', sets: [] }] }], body: [], settings: { goal: '근비대', repsV: 3, barV: 1, equipment: ['풀업바'] },
    routines: [{ id: 'a', items: [{ exerciseId: 'po', sets: 3, reps: 12 }] }] });
  const neg = s.exercises.find((e) => e.name === '네거티브 풀업');
  assert.equal(s.routines[0].items[0].exerciseId, neg.id);
  assert.equal(s.workouts[0].entries[0].exerciseId, 'po');
  assert.equal(s.settings.barNote.swaps.length, 1);
});
