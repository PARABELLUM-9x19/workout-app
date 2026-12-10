import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, migrate, setGym } from '../js/db.js';
import { buildGymRoutines } from '../js/gymroutine.js';
import { recommendToday } from '../js/recommend.js';

test('헬스장 모드 켜면 헬스장 루틴으로, 끄면 홈트 루틴으로 즉시 추천', () => {
  const s = migrate(emptyState());
  s.settings.equipment = ['매트', '덤벨', '벤치']; s.settings.days = 3; s.settings.minutes = 45;
  s.routines.push({ id: 'h1', name: '홈 A', items: [{ exerciseId: s.exercises.find((e) => !e.needs?.length)?.id, sets: 3, reps: 10 }] });
  assert.equal(recommendToday(s).routine.id, 'h1');
  setGym(s.settings, true);
  assert.ok(buildGymRoutines(s) > 0);
  assert.ok(recommendToday(s).routine.gym);
  assert.ok(recommendToday(s).routine.items.some((i) => s.exercises.find((e) => e.id === i.exerciseId).needs?.includes('헬스장')));
  setGym(s.settings, false);
  assert.equal(recommendToday(s).routine.id, 'h1');
});
