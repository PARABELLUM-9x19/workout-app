import test from 'node:test';
import assert from 'node:assert/strict';
import { recommendToday, pendingPlan } from '../js/recommend.js';

// 가슴날(A)·등날(B). 12/10에 A 하고 끝낼 때 12/11 루틴으로 B를 계획. 12/11엔 5분 미니(등 세트 포함)만 함
const mk = () => ({
  exercises: [{ id: 'b', name: '벤치프레스', part: '가슴', kind: 'w' }, { id: 'r', name: '원암 덤벨로우', part: '등', kind: 'w' }],
  routines: [{ id: 'A', name: '가슴날', items: [{ exerciseId: 'b', sets: 3, reps: 8 }] }, { id: 'B', name: '등날', items: [{ exerciseId: 'r', sets: 3, reps: 8 }] }],
  settings: {},
  workouts: [
    { id: '1', date: '2026-12-10T03:00:00Z', end: '2026-12-10T04:00:00Z', routineId: 'A', finished: true, entries: [{ exerciseId: 'b', sets: [{ w: 60, r: 8, type: 'n' }] }] },
    { id: '2', date: '2026-12-11T12:00:00Z', end: '2026-12-11T12:05:00Z', routineId: 'mini', finished: true, entries: [{ exerciseId: 'r', sets: [{ w: 0, r: 10, type: 'n' }] }] },
  ],
  aiReqs: [
    { id: 'p1', type: 'plan', for: '2026-12-11', routineId: 'B', createdAt: '2026-12-10T04:00:00Z' },
    { id: 'p2', type: 'plan', for: '2026-12-12', routineId: 'A', createdAt: '2026-12-11T12:05:00Z' }, // 미니 끝낼 때 나간 계획
  ],
});
const now = new Date('2026-12-12T03:00:00Z');

test('계획 루틴을 미니만 하고 못 했으면 다음날 그대로 추천', () => {
  const s = mk();
  assert.deepEqual(pendingPlan(s), { routineId: 'B', date: '2026-12-11' });
  const rec = recommendToday(s, now);
  assert.equal(rec.routine.id, 'B');
  assert.match(rec.reason, /^어제 못 한 등날 루틴이야/);
});

test('아무것도 안 하고 며칠 지나도 계속 넘어감', () => {
  const s = mk();
  s.workouts.pop();
  const rec = recommendToday(s, new Date('2026-12-14T03:00:00Z'));
  assert.equal(rec.routine.id, 'B');
  assert.match(rec.reason, /^지난번에 못 한 등날 루틴이야/);
});

test('인터벌만 한 날도 못 한 걸로 봄', () => {
  const s = mk();
  s.workouts[1] = { id: '2', date: '2026-12-11T12:00:00Z', routineId: 'interval', finished: true, entries: [] };
  assert.equal(recommendToday(s, now).routine.id, 'B');
});

test('계획 다음날 제대로 운동했으면 넘기지 않음', () => {
  const s = mk();
  s.workouts.push({ id: '3', date: '2026-12-11T13:00:00Z', routineId: 'A', finished: true, entries: [{ exerciseId: 'b', sets: [{ w: 60, r: 8, type: 'n' }] }] });
  assert.notEqual(pendingPlan(s)?.routineId, 'B');
  const rec = recommendToday(s, now);
  assert.doesNotMatch(rec.reason, /못 한/);
});

test('계획한 날 당일엔 이유에 못 했다고 안 씀', () => {
  const rec = recommendToday(mk(), new Date('2026-12-11T03:00:00Z'));
  assert.equal(rec.routine.id, 'B');
  assert.doesNotMatch(rec.reason, /못 한/);
});

test('지운 루틴이나 다른 장비 모드 루틴은 무시', () => {
  const s = mk();
  s.routines[1].gym = true;
  assert.notEqual(recommendToday(s, now).routine.id, 'B');
  s.routines = s.routines.filter((r) => r.id !== 'B');
  assert.equal(pendingPlan(s), null);
});
