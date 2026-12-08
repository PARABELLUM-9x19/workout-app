import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthSummary, compareLine, volumeChallenge, workoutMs } from '../js/stats.js';
import { weeklyReport } from '../js/report.js';
import { mergeStates } from '../js/merge.js';
import { parseBackup, toJSON } from '../js/backup.js';
import { emptyState } from '../js/db.js';

const wo = (id, date, mins, sets) => ({ id, date, end: new Date(+new Date(date) + mins * 60000).toISOString(), finished: true, entries: [{ exerciseId: 'b', sets }] });
const S = (w, r, n) => Array.from({ length: n }, () => ({ w, r, type: 'n' }));
const mk = (workouts, extra = {}) => ({ version: 6, exercises: [{ id: 'b', name: '벤치', part: '가슴', kind: 'w', needs: [] }], routines: [], workouts, body: [], meals: [], settings: { goal: '근비대' }, ...extra });
const now = new Date(2026, 11, 10, 12);

test('workoutMs: 끝 시각 없으면 0', () => {
  assert.equal(workoutMs({ date: '2026-12-01T10:00:00Z' }), 0);
  assert.equal(workoutMs(wo('a', '2026-12-01T10:00:00Z', 30, [])), 30 * 60000);
});

test('compareLine: 지난달 기록 없으면 null, 있으면 증감', () => {
  const s = mk([wo('a', new Date(2026, 11, 2, 10).toISOString(), 60, S(50, 10, 3))]);
  assert.equal(compareLine(monthSummary(s, 0, now), monthSummary(s, 1, now)), null);
  s.workouts.push(wo('p', new Date(2026, 10, 2, 10).toISOString(), 30, S(50, 10, 2)));
  const c = compareLine(monthSummary(s, 0, now), monthSummary(s, 1, now));
  assert.equal(c.parts.find((x) => x.name === '운동 시간').pct, 100);
  assert.equal(c.parts.find((x) => x.name === '볼륨').pct, 50);
  assert.equal(c.parts.find((x) => x.name === '세트').pct, 50);
  assert.match(c.text, /^지난달보다 운동 시간 ▲100%/);
});

test('compareLine: 지난달 볼륨 0(맨몸)이면 볼륨 항목만 빠짐', () => {
  const a = { count: 2, ms: 120, volume: 0, sets: 6 }, b = { count: 1, ms: 60, volume: 0, sets: 3 };
  assert.deepEqual(compareLine(a, b).parts.map((x) => x.name), ['운동 시간', '세트']);
  assert.equal(compareLine({ count: 1, ms: 0, volume: 0, sets: 0 }, { count: 1, ms: 0, volume: 0, sets: 0 }), null);
});

test('weeklyReport: 지난주 비교 줄', () => {
  const s = mk([wo('a', new Date(2026, 11, 8, 10).toISOString(), 40, S(50, 10, 3))]);
  assert.equal(weeklyReport(s, 0, now).cmp, null);
  s.workouts.push(wo('p', new Date(2026, 11, 1, 10).toISOString(), 20, S(50, 10, 3)));
  assert.match(weeklyReport(s, 0, now).cmp.text, /^지난주 같은 요일보다 운동 시간 ▲100% · 볼륨 비슷 · 세트 비슷/);
  // 이번 주가 덜 지났으면 지난주도 같은 요일까지만: 지난주 금요일 운동은 비교에서 빠짐
  s.workouts.push(wo('q', new Date(2026, 11, 4, 10).toISOString(), 90, S(50, 10, 9)));
  assert.match(weeklyReport(s, 0, now).cmp.text, /운동 시간 ▲100%/);
  assert.match(weeklyReport(s, 1, now).cmp?.text ?? '', /^$|^지난주보다/);
});

test('volumeChallenge: 지난달 105%, 직접 목표, 맨몸만이면 null', () => {
  const s = mk([wo('p', new Date(2026, 10, 2, 10).toISOString(), 30, S(100, 10, 2)), wo('a', new Date(2026, 11, 2, 10).toISOString(), 30, S(100, 5, 1))]);
  const c = volumeChallenge(s, now);
  assert.equal(c.target, 2100); assert.equal(c.cur, 500); assert.equal(c.pct, 24); assert.equal(c.left, 22); assert.equal(c.auto, true);
  s.settings.volGoal = { month: '2026-12', target: 3000 };
  assert.equal(volumeChallenge(s, now).target, 3000);
  s.settings.volGoal = { month: '2026-11', target: 3000 }; // 지난달에 정한 건 무시
  assert.equal(volumeChallenge(s, now).target, 2100);
  const bare = mk([wo('p', new Date(2026, 10, 2, 10).toISOString(), 30, S(0, 20, 3))]);
  assert.equal(volumeChallenge(bare, now), null);
});

test('부위 치수: 백업·동기화 합치기에서 새 필드 유지', () => {
  const s = { ...emptyState(), body: [{ id: 'x', date: '2026-12-01', weight: 70, waist: 80, arm: 35, thigh: 55, chest: 100, hip: 95, calf: 37 }] };
  assert.deepEqual(parseBackup(toJSON(s)).body, s.body);
  const remote = { ...s, savedAt: '2026-12-01T00:00:00Z' };
  const local = { ...s, body: [{ ...s.body[0], arm: 36 }], savedAt: '2026-12-02T00:00:00Z' };
  const m = mergeStates(s, local, remote);
  assert.equal(m.body[0].arm, 36); assert.equal(m.body[0].calf, 37); assert.equal(m.body[0].waist, 80);
});
