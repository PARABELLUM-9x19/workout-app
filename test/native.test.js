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
