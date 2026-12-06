import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardioWorkout, setCardio, cardioKcal, cardioMonth, speed } from '../js/cardio.js';
import { recovery, dayStreak } from '../js/stats.js';

const req = { id: 'q1', type: 'cardio_capture', createdAt: '2026-12-06T03:00:00Z' };

test('캡처 결과 → 자전거 기록 (속도·추정 kcal 계산, 날짜·시작 시각 반영)', () => {
  const wo = cardioWorkout(req, { sport: '자전거', date: '2026-12-05', start: '07:30', km: 20.4, sec: 3720, elev: 132.4, splits: [{ km: 10, sec: 1800 }, { km: 10.4, sec: 1920 }] }, 63, 'w1');
  assert.equal(wo.routineId, 'cardio');
  assert.equal(wo.finished, true);
  assert.deepEqual(wo.entries, []);
  assert.equal(new Date(wo.date).getHours(), 7);
  assert.equal(wo.cardio.kmh, 19.7);
  assert.equal(wo.cardio.elev, 132);
  assert.equal(wo.cardio.kcal, Math.round(8 * 63 * (3720 / 3600)));
  assert.equal(wo.cardio.splits.length, 2);
  assert.equal(+new Date(wo.end) - +new Date(wo.date), 3720 * 1000);
});

test('못 읽은 캡처는 기록 안 만듦, 체중 없으면 kcal null', () => {
  assert.equal(cardioWorkout(req, { note: '운동 화면이 아니야' }, 63, 'x'), null);
  assert.equal(cardioKcal('자전거', 20, 3600, null), null);
  const wo = cardioWorkout(req, { km: 5, sec: 1800 }, null, 'w2');
  assert.equal(wo.cardio.sport, '자전거');
  assert.equal(new Date(wo.date).toISOString(), '2026-12-06T02:30:00.000Z'); // 날짜 없으면 보낸 시각 - 운동 시간
});

test('고치면 속도·kcal 다시 계산, 날짜 바꾸면 시각 유지', () => {
  const wo = cardioWorkout(req, { date: '2026-12-05', start: '07:30', km: 20, sec: 3600 }, 60, 'w3');
  setCardio(wo, { km: 30, sec: 3600, date: '2026-12-04' }, 60);
  assert.equal(wo.cardio.kmh, 30);
  assert.equal(wo.cardio.kcal, Math.round(15.8 * 60));
  assert.equal(new Date(wo.date).getDate(), 4);
  assert.equal(new Date(wo.date).getHours(), 7);
  assert.equal(wo.cardio.date, undefined);
  assert.equal(speed(0, 100), 0);
});

test('유산소 기록이 연속 일수·하체 회복·월 합계에 들어감', () => {
  const now = new Date('2026-12-06T10:00:00');
  const wo = cardioWorkout(req, { date: '2026-12-06', start: '08:00', km: 20, sec: 3600, elev: 100 }, 63, 'w4');
  const state = { exercises: [], settings: {}, body: [], workouts: [wo] };
  assert.equal(dayStreak(state, now), 1);
  const leg = recovery(state, now).find((r) => r.part === '하체');
  assert.ok(leg.pct < 100);
  assert.deepEqual(cardioMonth(state, 0, now), { count: 1, km: 20, sec: 3600, kcal: wo.cardio.kcal, elev: 100 });
});
