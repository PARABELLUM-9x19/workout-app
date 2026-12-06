import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateRoutines } from '../js/generator.js';
import { DEFAULT_EXERCISES, MUSCLES, muscleLoad } from '../js/config.js';
import { makeExercise } from '../js/db.js';

test('매일 전신 벌크업 60분: 팔 위주 구성과 주간 세트', () => {
  const ex = DEFAULT_EXERCISES.map(makeExercise);
  const byId = Object.fromEntries(ex.map((e) => [e.id, e]));
  const { routines } = generateRoutines(ex, { equipment: ['매트', '덤벨', '벤치', '복근롤러'], goal: '근비대', days: 7, minutes: 60, split: 'full' });
  const day = (name) => Object.fromEntries(routines.find((r) => r.name === name).items.map((i) => [byId[i.exerciseId].name, `${i.sets}x${i.reps}`]));
  const A = day('전신 A'), B = day('전신 B');
  assert.equal(A['해머컬'], '2x12');
  assert.equal(A['덤벨 카프 레이즈'], '3x12');
  assert.equal(B['오버헤드 트라이셉스 익스텐션'], '2x12');
  assert.equal(B['라잉 트라이셉스 익스텐션'], undefined);
  const w = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  for (const r of routines) for (const i of r.items) for (const [m, f] of Object.entries(muscleLoad(byId[i.exerciseId]))) w[m] += (i.sets * f * 7) / routines.length;
  assert.ok(w.이두 > 17 && w.이두 <= 18, `이두 ${w.이두}`);
  assert.ok(Math.abs(w.삼두 - 15.2) < 0.1, `삼두 ${w.삼두}`);
  assert.ok(Math.abs(w.종아리 - 7) < 0.1, `종아리 ${w.종아리}`);
});
