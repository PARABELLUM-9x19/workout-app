import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeStates } from '../js/merge.js';

const ex = [{ id: 'e1', name: '푸시업' }];
const wo = (id, reps, extra = {}) => ({ id, date: '2026-12-01T10:00:00Z', finished: true, entries: [{ exerciseId: 'e1', sets: [{ w: 0, r: reps, type: 'n' }] }], ...extra });
const st = (over) => ({ version: 5, exercises: ex, routines: [], workouts: [], body: [], settings: { rest: 120, goal: '근비대' }, ...over });

test('양쪽에서 새로 추가한 기록은 둘 다 남음', () => {
  const base = st({ workouts: [wo('a', 10)] });
  const local = st({ workouts: [wo('a', 10), wo('phone', 12)], savedAt: '2026-12-05T10:00:00Z' });
  const remote = st({ workouts: [wo('a', 10)], body: [{ id: 'b1', date: '2026-12-05', weight: 63.2 }], savedAt: '2026-12-05T09:00:00Z' });
  const m = mergeStates(base, local, remote);
  assert.deepEqual(m.workouts.map((w) => w.id).sort(), ['a', 'phone']);
  assert.equal(m.body[0].weight, 63.2);
});

test('한쪽에서 지운 건 되살아나지 않음, 다른 쪽이 고쳤으면 살림', () => {
  const base = st({ workouts: [wo('a', 10), wo('b', 10)] });
  const local = st({ workouts: [wo('b', 10)], savedAt: '2026-12-05T10:00:00Z' }); // a 삭제, b 그대로
  const remote = st({ workouts: [wo('a', 10), wo('b', 15)], savedAt: '2026-12-05T09:00:00Z' }); // b 수정
  assert.deepEqual(mergeStates(base, local, remote).workouts.map((w) => [w.id, w.entries[0].sets[0].r]), [['b', 15]]);
  const local2 = st({ workouts: [wo('a', 10)], savedAt: '2026-12-05T10:00:00Z' }); // b 삭제
  assert.deepEqual(mergeStates(base, local2, remote).workouts.map((w) => w.id).sort(), ['a', 'b']); // 저쪽이 b를 고쳐서 살림
});

test('같은 항목을 양쪽이 다르게 고치면 더 최근에 저장한 쪽', () => {
  const base = st({ workouts: [wo('a', 10)] });
  const local = st({ workouts: [wo('a', 11)], savedAt: '2026-12-05T08:00:00Z' });
  const remote = st({ workouts: [wo('a', 12)], savedAt: '2026-12-05T09:00:00Z', settings: { rest: 90, goal: '근비대' } });
  const m = mergeStates(base, { ...local, settings: { rest: 120, goal: '근력' } }, remote);
  assert.equal(m.workouts[0].entries[0].sets[0].r, 12);
  assert.deepEqual(m.settings, { rest: 90, goal: '근력' }); // 설정은 키별로: rest는 저쪽만, goal은 이쪽만 바꿈
});

test('기준 없이(처음 연결) 합치면 같은 이름 종목은 저장소 id로 맞추고 기록은 다 남김', () => {
  const local = st({ exercises: [{ id: 'x9', name: '푸시업' }], workouts: [{ ...wo('p', 8), entries: [{ exerciseId: 'x9', sets: [{ w: 0, r: 8, type: 'n' }] }] }], savedAt: '2026-12-05T10:00:00Z' });
  const remote = st({ workouts: [wo('a', 10)], savedAt: '2026-12-05T09:00:00Z' });
  const m = mergeStates(null, local, remote);
  assert.deepEqual(m.exercises.map((x) => x.id), ['e1']);
  assert.deepEqual(m.workouts.map((w) => [w.id, w.entries[0].exerciseId]).sort(), [['a', 'e1'], ['p', 'e1']]);
});

test('사진 삭제 목록은 합집합', () => {
  const m = mergeStates(st({}), st({ photoDeleted: ['p1'] }), st({ photoDeleted: ['p2'] }));
  assert.deepEqual(m.photoDeleted.sort(), ['p1', 'p2']);
});

test('두 기기가 같은 AI 결과를 각자 반영해도 합치면 한 번만 (요청 id로 만든 id)', async () => {
  const { applyNote } = await import('../js/nutrition.js');
  const res = { meals: [{ name: '갈비찜', kcal: 630, slot: '점심', date: '2026-12-06' }, { name: '파워에이드', kcal: 60, slot: '점심', date: '2026-12-06' }] };
  const base = st({ meals: [{ id: 'bf', name: '쉐이크', date: '2026-12-06', slot: '아침' }] });
  const apply = (s, at) => { let n = 0; applyNote(s, res, () => `req1-${n++}`); s.savedAt = at; return s; };
  const local = apply(structuredClone(base), '2026-12-06T09:27:00Z');
  const remote = apply(structuredClone(base), '2026-12-06T09:10:00Z');
  const out = mergeStates(base, local, remote);
  assert.deepEqual(out.meals.map((m) => m.id), ['bf', 'req1-0', 'req1-1']);
  apply(out, 'x'); // 같은 기기에서 또 반영돼도 안 늘어남
  assert.equal(out.meals.length, 3);
});

test('AI가 넣은 식단을 옮기고 고친 건 다른 기기가 같은 결과를 원래 값으로 반영해도 안 덮임', async () => {
  const { applyNote, editMeal } = await import('../js/nutrition.js');
  const res = { meals: [{ name: '야채비빔밥', kcal: 550, slot: '저녁', date: '2026-12-07' }, { name: '선지국', kcal: 250, slot: '저녁', date: '2026-12-07' }] };
  const apply = (s, at) => { let n = 0; applyNote(s, res, () => `req2-${n++}`); s.savedAt = at; return s; };
  const base = st({ meals: [] });
  // 기기 A: 반영 후 점심으로 옮기고 kcal 고침 (먼저 저장) / 기기 B: 늦게 원래 값으로 반영 (더 최근 저장)
  const a = apply(structuredClone(base), '2026-12-07T13:00:00Z');
  editMeal(a, 'req2-0', { slot: '점심', kcal: '600' });
  editMeal(a, 'req2-1', { slot: '점심' });
  const b = apply(structuredClone(base), '2026-12-07T13:30:00Z');
  for (const out of [mergeStates(base, a, b), mergeStates(base, b, a)]) {
    assert.deepEqual(out.meals.map((m) => [m.id, m.slot]), [['req2-0', '점심'], ['req2-1', '점심']]);
    assert.equal(out.meals[0].kcal, 600);
    apply(out, 'x'); // 다시 반영돼도 늘지 않고 고친 값 유지
    assert.equal(out.meals.length, 2);
    assert.equal(out.meals[0].slot, '점심');
  }
});
