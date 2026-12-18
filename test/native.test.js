import test from 'node:test';
import assert from 'node:assert/strict';

const calls = [];
globalThis.window = { Capacitor: { isNativePlatform: () => true, Plugins: { LocalNotifications: {
  cancel: async (a) => calls.push(['cancel', a]),
  schedule: async (a) => calls.push(['schedule', a]),
} } } };
const { scheduleDaily, isNative } = await import('../js/native.js');

const now = new Date(2026, 11, 7, 19, 0, 0);
const base = (workouts, hour = 20) => ({ workouts, settings: { remindHour: hour } });

test('앱에서만 켜짐', () => assert.equal(isNative(), true));

test('매일 알림: 오늘부터 7일치를 설정한 시각에 예약', async () => {
  calls.length = 0;
  await scheduleDaily(base([]), now);
  const sched = calls.find((c) => c[0] === 'schedule')[1].notifications;
  assert.equal(sched.length, 7);
  assert.equal(sched[0].schedule.at.getHours(), 20);
  assert.equal(sched[0].schedule.at.getDate(), 7);
});

test('오늘 이미 운동했으면 오늘 것만 뺌, 시각이 지났어도 뺌', async () => {
  calls.length = 0;
  const done = [{ finished: true, date: new Date(2026, 11, 7, 9, 0).toISOString(), entries: [] }];
  await scheduleDaily(base(done), now);
  assert.equal(calls.find((c) => c[0] === 'schedule')[1].notifications.length, 6);
  calls.length = 0;
  await scheduleDaily(base([], 18), now);
  assert.equal(calls.find((c) => c[0] === 'schedule')[1].notifications.length, 6);
});

test('알림 끔이면 예약 없이 취소만', async () => {
  calls.length = 0;
  await scheduleDaily(base([], null), now);
  assert.ok(!calls.some((c) => c[0] === 'schedule'));
  assert.ok(calls.some((c) => c[0] === 'cancel'));
});

test('newerApk: 릴리스 번호가 설치 빌드보다 클 때만', async () => {
  const { newerApk } = await import('../js/native.js');
  assert.equal(newerApk('apk-5', '4'), 5);
  assert.equal(newerApk('apk-4', '4'), 0);
  assert.equal(newerApk('v1', '4'), 0);
  assert.equal(newerApk(undefined, '4'), 0);
});

import { sumSleep, sumSteps, tiredToday } from '../js/health.js';
import { proteinNudge, weekPlanLine, setLine } from '../js/nudge.js';

test('음성 문구', () => {
  assert.equal(setLine(3, 22, 10), '3세트 22킬로 10회');
  assert.equal(setLine(1, 0, 15), '1세트 15회');
});

test('헬스 커넥트 합산·피곤 판정', () => {
  assert.equal(sumSteps([{ value: 100 }, { value: 250 }]), 350);
  assert.equal(sumSleep([{ value: 300, sleepState: 'asleep' }, { value: 40, sleepState: 'awake' }, { value: 30, sleepState: 'deep' }]), 330);
  const d = new Date(2026, 11, 8, 9);
  assert.equal(tiredToday({ health: { date: '2026-12-08', sleepMin: 330 } }, d), true);
  assert.equal(tiredToday({ health: { date: '2026-12-08', sleepMin: 420 } }, d), false);
  assert.equal(tiredToday({ health: { date: '2026-12-07', sleepMin: 100 } }, d), false);
});

test('밤 단백질 알림: 모자라면 냉장고 재료 언급, 채웠으면 없음', () => {
  const st = (meals) => ({ body: [{ date: '2026-12-08', weight: 63 }], settings: { goal: '근비대' }, workouts: [], meals, pantry: [{ name: '닭가슴살', qty: 500, unit: 'g' }, { name: '양파', qty: 2, unit: '개' }] });
  const now = new Date(2026, 11, 8, 20);
  const n = proteinNudge(st([]), now);
  assert.match(n.body, /단백질 \d+g 남았어/);
  assert.match(n.body, /닭가슴살/);
  assert.doesNotMatch(n.body, /양파/);
  assert.equal(proteinNudge(st([{ date: '2026-12-08', p: 200, kcal: 2000, c: 0, f: 0 }]), now), null);
});

test('일요일 계획 한 줄', () => {
  const s = { body: [{ date: '2026-12-08', weight: 63 }], settings: { goal: '근비대' }, workouts: [], exercises: [], meals: [], pantry: [] };
  assert.match(weekPlanLine(s, new Date(2026, 11, 13, 21)), /^다음 주: .*목표 \d+kcal/);
});
