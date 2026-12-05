import test from 'node:test';
import assert from 'node:assert/strict';
import { remindMeta, remindDue } from '../js/remind.js';

const at = (d, h) => new Date(2026, 11, d, h);
const state = (days, hour = 20) => ({ settings: { remindHour: hour }, workouts: days.map((d) => ({ finished: true, date: at(d, 9).toISOString() })) });

test('오늘 안 했고 알림 시간 지나면 알림', () => {
  const m = remindMeta(state([3, 4]), at(5, 21));
  assert.equal(m.lastDay, '2026-12-04');
  assert.match(m.body, /연속 2일/);
  assert.equal(remindDue(m, at(5, 21)), true);
});
test('알림 시간 전, 오늘 이미 함, 오늘 이미 알림, 꺼짐이면 안 띄움', () => {
  assert.equal(remindDue(remindMeta(state([4]), at(5, 19)), at(5, 19)), false);
  assert.equal(remindDue(remindMeta(state([5]), at(5, 21)), at(5, 21)), false);
  assert.equal(remindDue(remindMeta(state([4]), at(5, 21)), at(5, 21), '2026-12-05'), false);
  assert.equal(remindDue(remindMeta(state([4], null), at(5, 23)), at(5, 23)), false);
});
