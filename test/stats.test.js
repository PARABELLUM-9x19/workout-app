import { test } from 'node:test';
import assert from 'node:assert/strict';
import { e1rm, workoutVolume, lastSets, exerciseHistory, weeklySummary } from '../js/stats.js';
import { parseBackup, toCSV, toJSON } from '../js/backup.js';

const state = {
  version: 1,
  exercises: [{ id: 'b', name: '벤치프레스' }, { id: 's', name: '스쿼트' }],
  routines: [],
  workouts: [
    { id: '1', date: '2026-12-01T10:00:00Z', finished: true, entries: [{ exerciseId: 'b', sets: [{ w: 60, r: 8 }, { w: 60, r: 7 }] }] },
    { id: '2', date: '2026-12-03T10:00:00Z', finished: true, entries: [{ exerciseId: 'b', sets: [{ w: 62.5, r: 8 }] }, { exerciseId: 's', sets: [{ w: 80, r: 5 }] }] },
    { id: '3', date: '2026-12-05T10:00:00Z', finished: false, entries: [{ exerciseId: 'b', sets: [{ w: 100, r: 1 }] }] },
  ],
};

test('e1rm: 1회는 무게 그대로, 그 외 Epley', () => {
  assert.equal(e1rm(100, 1), 100);
  assert.equal(e1rm(60, 10), 80);
});

test('볼륨', () => assert.equal(workoutVolume(state.workouts[0]), 60 * 8 + 60 * 7));

test('lastSets: 진행 중 운동은 빼고 가장 최근 완료 세션', () => {
  assert.deepEqual(lastSets(state, 'b'), [{ w: 62.5, r: 8 }]);
  assert.equal(lastSets(state, 'x'), null);
});

test('exerciseHistory: 오래된 순, 탑세트와 추정 1RM', () => {
  const h = exerciseHistory(state, 'b');
  assert.equal(h.length, 2);
  assert.equal(h[0].date, '2026-12-01T10:00:00Z');
  assert.deepEqual(h[1].top, { w: 62.5, r: 8 });
  assert.equal(h[1].e1rm, 79.2);
});

test('weeklySummary: 이번 주 완료 운동만', () => {
  const [thisWeek] = weeklySummary(state, 1, new Date('2026-12-05T12:00:00Z'));
  assert.equal(thisWeek.count, 2);
  assert.equal(thisWeek.volume, 900 + 500 + 400);
});

test('백업: 왕복 + 잘못된 파일 거부', () => {
  assert.deepEqual(parseBackup(toJSON(state)), state);
  assert.throws(() => parseBackup('{"foo":1}'));
});

test('CSV: 완료 운동 세트만, 헤더 포함', () => {
  const lines = toCSV(state).split('\n');
  assert.equal(lines.length, 1 + 4);
  assert.equal(lines[1], '"2026-12-01","벤치프레스","1","60","8"');
});
