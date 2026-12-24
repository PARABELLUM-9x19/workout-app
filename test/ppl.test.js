import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateRoutines } from '../js/generator.js';
import { switchToPpl, nextPpl } from '../js/ppl.js';
import { DEFAULT_EXERCISES } from '../js/config.js';
import { makeExercise } from '../js/db.js';

const ex = DEFAULT_EXERCISES.map(makeExercise);
const settings = { equipment: ['매트', '덤벨', '벤치', '복근롤러'], goal: '근비대', days: 7, minutes: 60, split: 'full' };
const base = () => ({ exercises: ex, settings: { ...settings }, routines: [{ id: 'f1', name: '전신 A', items: [] }, { id: 'g1', name: '헬스장 · 상체', gym: true, items: [] }], workouts: [{ id: 'w0', finished: true, date: '2026-12-01', routineId: 'f1', entries: [{ sets: [{}] }] }] });

test('ppl: 밀기·당기기·하체 3개', () => {
  const { routines } = generateRoutines(ex, { ...settings, split: 'ppl' });
  assert.deepEqual(routines.map((r) => r.name), ['밀기', '당기기', '하체']);
  assert.ok(routines.every((r) => r.items.length));
});

test('전환: 전신 루틴 지우고 기록·헬스장 루틴 유지, 1번만', () => {
  const s = base();
  assert.equal(switchToPpl(s), true);
  assert.deepEqual(s.routines.map((r) => r.name), ['헬스장 · 상체', '밀기', '당기기', '하체']);
  assert.equal(s.workouts.length, 1);
  assert.equal(s.settings.split, 'ppl');
  assert.equal(switchToPpl(s), false);
});

test('순환: 쉬어도 다음 차례, 하체 다음은 밀기', () => {
  const s = base(); switchToPpl(s);
  const mine = s.routines.filter((r) => !r.gym), id = (n) => mine.find((r) => r.name === n).id;
  assert.equal(nextPpl(s, mine).name, '밀기');
  s.workouts.push({ finished: true, date: '2026-12-02', routineId: id('밀기'), entries: [{ sets: [{}] }] });
  assert.equal(nextPpl(s, mine).name, '당기기');
  s.workouts.push({ finished: true, date: '2026-12-09', routineId: id('하체'), entries: [{ sets: [{}] }] });
  assert.equal(nextPpl(s, mine).name, '밀기');
});

import { varyRoutine } from '../js/ppl.js';
test('다음날 루틴: 첫 종목 고정, 나머지는 같은 동작의 가장 오래 안 한 종목으로 자동 교체', () => {
  const s = base(); switchToPpl(s);
  const r = s.routines.find((x) => x.name === '당기기');
  const before = r.items.map((i) => i.exerciseId);
  s.workouts.push({ finished: true, date: '2026-12-10', routineId: r.id, entries: before.map((exerciseId) => ({ exerciseId, sets: [{}] })) });
  const n = varyRoutine(s, r);
  assert.ok(n > 0);
  assert.equal(r.items[0].exerciseId, before[0]);
  assert.equal(new Set(r.items.map((i) => i.exerciseId)).size, r.items.length);
  s.settings.split = 'full';
  assert.equal(varyRoutine(s, r), 0);
});

import { halfSplit, finishWorkout, resumeWorkout } from '../js/stats.js';
test('아침·저녁 반반: 절반만 하고 끝내면 나머지가 저녁 몫으로 남음', () => {
  const es = ['a', 'b', 'c', 'd', 'e'].map((x) => ({ exerciseId: x, sets: [] }));
  const h = halfSplit(es);
  assert.equal(h.now.length, 3); assert.equal(h.later.length, 2);
  assert.equal(halfSplit(es.slice(0, 3)), null);
  const wo = { entries: h.now.map((e) => ({ ...e, sets: [{ w: 1, r: 1 }] })), later: h.later, half: 'am' };
  finishWorkout(wo);
  assert.deepEqual(wo.left.map((l) => l.e.exerciseId), ['d', 'e']);
  resumeWorkout(wo);
  assert.deepEqual(wo.entries.map((e) => e.exerciseId), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(wo.half, undefined);
});
test('슈퍼세트는 안 쪼갬', () => {
  const es = ['a', 'b', 'c', 'd', 'e', 'f'].map((x, i) => ({ exerciseId: x, sets: [], group: i === 2 || i === 3 ? 'g' : undefined }));
  assert.equal(halfSplit(es).now.length, 4);
});
