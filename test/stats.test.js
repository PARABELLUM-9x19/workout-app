import { test } from 'node:test';
import assert from 'node:assert/strict';
import { e1rm, workoutVolume, lastSets, lastNote, finishWorkout, exerciseHistory, weeklySummary, checkPR, progression, plates, weekStreak, partSets, recovery, dropAdvice } from '../js/stats.js';
import { partMin, restFor } from '../js/config.js';
import { parseBackup, toCSV, toJSON } from '../js/backup.js';
import { migrate } from '../js/db.js';
import { recommendToday } from '../js/recommend.js';

const mk = () => ({
  version: 4,
  exercises: [{ id: 'b', name: '벤치프레스', part: '가슴', needs: ['헬스장'], kind: 'w' }, { id: 's', name: '스쿼트', part: '하체', needs: ['헬스장'], kind: 'w' },
    { id: 'r', name: '원암 덤벨로우', part: '등', needs: ['덤벨'], kind: 'w' }, { id: 'p', name: '푸시업', part: '가슴', needs: [], kind: 'r', harder: '디클라인 푸시업' }],
  routines: [],
  body: [],
  settings: { unit: 'kg', step: 2.5, rest: 90, bar: 20, wakeLock: true, equipment: ['덤벨', '헬스장'], db: { handle: 5.5, plates: [{ w: 2, n: 14 }, { w: 1, n: 2 }] } },
  workouts: [
    { id: '1', date: '2026-12-01T10:00:00Z', end: '2026-12-01T11:00:00Z', finished: true, entries: [{ exerciseId: 'b', sets: [{ w: 40, r: 10, type: 'w' }, { w: 60, r: 8, type: 'n' }, { w: 60, r: 7, type: 'n' }] }] },
    { id: '2', date: '2026-12-03T10:00:00Z', end: '2026-12-03T11:00:00Z', finished: true, entries: [{ exerciseId: 'b', sets: [{ w: 62.5, r: 8, type: 'n' }] }, { exerciseId: 's', sets: [{ w: 80, r: 5, type: 'n' }] }] },
    { id: '3', date: '2026-12-05T10:00:00Z', finished: false, entries: [{ exerciseId: 'b', sets: [] }] },
  ],
});
const state = mk();

test('e1rm: 1회는 무게 그대로, 그 외 Epley', () => {
  assert.equal(e1rm(100, 1), 100);
  assert.equal(e1rm(60, 10), 80);
});

test('볼륨은 웜업 제외', () => assert.equal(workoutVolume(state.workouts[0]), 60 * 8 + 60 * 7));

test('lastSets: 진행 중 운동은 빼고 가장 최근 완료 세션', () => {
  assert.deepEqual(lastSets(state, 'b'), [{ w: 62.5, r: 8, type: 'n' }]);
  assert.deepEqual(lastSets(state, 'b', '2')[0], { w: 40, r: 10, type: 'w' });
  assert.equal(lastSets(state, 'x'), null);
});

test('exerciseHistory: 오래된 순, 웜업 제외 탑세트와 추정 1RM', () => {
  const h = exerciseHistory(state, 'b');
  assert.equal(h.length, 2);
  assert.deepEqual(h[0].top, { w: 60, r: 8, type: 'n' });
  assert.equal(h[1].best, 79.2);
});

test('checkPR: 무게 갱신, 1RM 갱신, 웜업·처음 종목은 제외', () => {
  const wo = state.workouts[2];
  assert.match(checkPR(state, 'b', wo, { w: 65, r: 5, type: 'n' }), /최고 무게/);
  assert.match(checkPR(state, 'b', wo, { w: 62.5, r: 10, type: 'n' }), /1RM/);
  assert.equal(checkPR(state, 'b', wo, { w: 60, r: 5, type: 'n' }), null);
  assert.equal(checkPR(state, 'b', wo, { w: 100, r: 5, type: 'w' }), null);
  assert.equal(checkPR(state, 'r', wo, { w: 50, r: 5, type: 'n' }), null);
});

test('progression: 목표 다 채웠을 때만 제안, 덤벨은 실제 무게, 맨몸은 횟수+변형', () => {
  const ex = (id) => state.exercises.find((e) => e.id === id);
  const pb = progression(state, ex('b'), 8, state.settings);
  assert.equal(pb.w, 62.5); // 범위(8~10회) 위쪽이 남았으면 무게는 그대로
  assert.equal(pb.r, 9);
  assert.equal(progression(state, ex('b'), 6, state.settings).w, 65); // 범위 위(8회)까지 채웠으면 무게 올림
  assert.equal(progression(state, ex('b'), 10, state.settings), null);
  assert.equal(progression(state, ex('b'), undefined, state.settings), null);
  const s = mk();
  s.workouts.push({ id: '9', date: '2026-12-04T10:00:00Z', finished: true, entries: [
    { exerciseId: 'r', sets: [{ w: 11.5, r: 10, type: 'n' }] }, { exerciseId: 'p', sets: [{ w: 0, r: 15, type: 'n' }, { w: 0, r: 15, type: 'n' }] }] });
  assert.equal(progression(s, ex('r'), 10, s.settings).w, 11.5);
  assert.equal(progression(s, ex('r'), 10, s.settings).r, 11); // 10회만 채웠으면 무게 그대로 11회부터
  assert.equal(progression(s, ex('r'), 8, s.settings).w, 13.5); // 범위 위(10회)까지 채웠으면 덤벨 다음 단계: 1kg 원판 양쪽
  const pu = progression(s, ex('p'), 15, s.settings);
  assert.equal(pu.r, 17);
  assert.equal(pu.harder, '디클라인 푸시업');
  s.workouts.push({ id: '10', date: '2026-12-04T12:00:00Z', finished: true, entries: [{ exerciseId: 'r', sets: [{ w: 35.5, r: 10, type: 'n' }] }] });
  assert.match(progression(s, ex('r'), 8, s.settings).reason, /최대 무게/); // 최대 무게면 방식(템포·정지 등)으로
  s.workouts.push({ id: '11', date: '2026-12-05T10:00:00Z', finished: true, entries: [
    { exerciseId: 'r', sets: [{ w: 35.5, r: 14, type: 'n' }, { w: 35.5, r: 13, type: 'n' }] }, { exerciseId: 'p', sets: [{ w: 0, r: 25, type: 'n' }, { w: 0, r: 22, type: 'n' }] }] });
  assert.match(progression(s, ex('r'), 10, s.settings).reason, /최대 무게/); // 최대 무게: 방식으로
  const cap = progression(s, ex('p'), 15, s.settings);
  assert.equal(cap.r, undefined); // 20회 넘었으면 횟수 대신 어려운 변형으로
  assert.equal(cap.harder, '디클라인 푸시업');
});

test('plates: 한쪽 원판 계산', () => {
  assert.deepEqual(plates(100, 20), [25, 15]);
  assert.deepEqual(plates(62.5, 20), [20, 1.25]);
  assert.deepEqual(plates(20, 20), []);
  assert.equal(plates(21, 20), null);
});

test('weeklySummary / weekStreak', () => {
  const now = new Date('2026-12-05T12:00:00Z');
  const [w] = weeklySummary(state, 1, now);
  assert.equal(w.count, 2);
  assert.equal(w.volume, 900 + 500 + 400);
  assert.equal(weekStreak(state, now), 1);
  assert.equal(weekStreak(state, new Date('2026-12-09T12:00:00Z')), 1); // 이번 주 비어도 지난주부터
  assert.equal(weekStreak(state, new Date('2026-12-20T12:00:00Z')), 0);
});

test('partSets / recovery', () => {
  const now = new Date('2026-12-04T11:00:00Z');
  const p = partSets(state, 7, now);
  assert.equal(p['가슴'], 3);
  assert.equal(p['하체'], 1);
  const r = Object.fromEntries(recovery(state, now).map((x) => [x.part, x.pct]));
  assert.equal(r['가슴'], 67); // 가볍게(2세트) 했으면 회복 ×0.75: 24h / 36h
  assert.equal(r['하체'], 44); // 1세트 가볍게: 24h / 54h
  assert.equal(r['등'], 100);
});

test('recommendToday: 루틴 중 회복되고 덜 한 쪽, 근거 포함', () => {
  const s = mk();
  s.routines = [{ id: 'A', name: '가슴날', items: [{ exerciseId: 'b', sets: 3, reps: 8 }] }, { id: 'B', name: '등날', items: [{ exerciseId: 'r', sets: 3, reps: 8 }] }];
  const rec = recommendToday(s, new Date('2026-12-04T11:00:00Z'));
  assert.equal(rec.routine.id, 'B');
  assert.match(rec.reason, /등 회복 완료/);
  s.routines = [];
  const rec2 = recommendToday(s, new Date('2026-12-04T11:00:00Z'));
  assert.ok(rec2.parts.includes('등'));
  assert.ok(rec2.exerciseIds.includes('r'));
});

test('migrate: v1 데이터 변환', () => {
  const v1 = { version: 1, exercises: [{ id: 'b', name: '벤치프레스', cat: '가슴' }, { id: 'z', name: '내 운동', cat: '' }], routines: [{ id: 'A', name: 'x', exerciseIds: ['b'] }],
    workouts: [{ id: '1', date: '2026-12-01T10:00:00Z', finished: true, entries: [{ exerciseId: 'b', sets: [{ w: 60, r: 8 }] }] }] };
  const s = migrate(v1);
  assert.equal(s.version, 6);
  assert.equal(s.exercises[0].id, 'b');
  assert.deepEqual(s.exercises[0].needs, ['헬스장']);
  assert.equal(s.exercises[1].kind, 'w');
  assert.ok(s.exercises.some((x) => x.name === '푸시업'));
  assert.deepEqual(s.routines[0].items, [{ exerciseId: 'b', sets: 3, reps: 10 }]);
  assert.equal(s.workouts[0].entries[0].sets[0].type, 'n');
  assert.equal(s.settings.onboarded, true);
});

test('백업: 왕복 + 잘못된 파일 거부', () => {
  assert.deepEqual(parseBackup(toJSON(state)), migrate(mk()));
  assert.throws(() => parseBackup('{"foo":1}'));
});

test('CSV: 완료 운동 세트만, 타입 포함', () => {
  const lines = toCSV(state).split('\n');
  assert.equal(lines.length, 1 + 5);
  assert.equal(lines[1], '"2026-12-01","벤치프레스","1","40","10","w",""');
});

import { dumbbellOptions, nearest, stepWeight, sideText, changeText } from '../js/dumbbell.js';
import { generateRoutines } from '../js/generator.js';
import { emptyState, canDo } from '../js/db.js';

test('퀵블럭 38kg 세트 + 0.5kg: 5.5~36.5kg, 0.5kg 단위', () => {
  const o = dumbbellOptions({ handle: 5.5, plates: [{ w: 2, n: 14 }, { w: 1, n: 2 }, { w: 0.5, n: 2 }] });
  assert.equal(o[0].w, 5.5);
  assert.equal(o.at(-1).w, 36.5);
  assert.equal(o.length, 32);
  assert.equal(sideText(nearest(o, 12.5)), '2kg 1장 + 1kg 1장 + 0.5kg 1장');
  assert.equal(stepWeight(o, 12.5, 1), 13.5);
  assert.equal(changeText(nearest(o, 11.5), nearest(o, 15.5)), '2kg 1장 추가');
  assert.equal(changeText(nearest(o, 15.5), nearest(o, 9.5)), '2kg 1장 빼기, 1kg 1장 빼기');
});

test('루틴 생성: 매트+덤벨이면 헬스장·의자 종목 없이 주 3회 전신 A/B', () => {
  const s = emptyState();
  const eq = ['매트', '덤벨'];
  const g = generateRoutines(s.exercises, { equipment: eq, goal: '근비대', days: 3, minutes: 30, split: 'split' });
  assert.equal(g.routines.length, 2);
  for (const r of g.routines) {
    assert.ok(r.items.length >= 4); // 주간 볼륨 상한 넘으면 종목을 뺄 수 있음
    for (const i of r.items) assert.ok(canDo(s.exercises.find((x) => x.id === i.exerciseId), eq));
  }
  const first = new Set(g.routines[0].items.map((i) => i.exerciseId));
  assert.ok(g.routines[1].items.some((i) => !first.has(i.exerciseId)));
  const g4 = generateRoutines(s.exercises, { equipment: [], goal: '체력', days: 4, minutes: 20, split: 'split' });
  assert.deepEqual(g4.routines.map((r) => r.name), ['상체', '하체']);
  for (const r of g4.routines) for (const i of r.items) assert.equal(s.exercises.find((x) => x.id === i.exerciseId).needs.length, 0);
});

test('progression: 실패 세트·RPE·연속 미달 반영', () => {
  const s = mk();
  const r = s.exercises.find((e) => e.id === 'r');
  const add = (id, date, sets) => s.workouts.push({ id, date, finished: true, entries: [{ exerciseId: 'r', sets }] });
  add('a', '2026-12-04T10:00:00Z', [{ w: 11.5, r: 10, type: 'n', rpe: 7 }, { w: 11.5, r: 10, type: 'n', rpe: 6 }]);
  assert.equal(progression(s, r, 10, s.settings).w, 13.5); // 여유 있어도 두 단계(+35%)는 과해서 한 단계
  add('b', '2026-12-05T10:00:00Z', [{ w: 11.5, r: 10, type: 'n' }, { w: 11.5, r: 10, type: 'f' }]);
  assert.equal(progression(s, r, 10, s.settings).w, 11.5); // 실패 세트 → 유지
  add('c', '2026-12-06T10:00:00Z', [{ w: 13.5, r: 8, type: 'n' }]);
  assert.equal(progression(s, r, 10, s.settings), null); // 한 번 미달 → 그대로(제안 없음)
  add('d', '2026-12-07T10:00:00Z', [{ w: 13.5, r: 7, type: 'n' }]);
  assert.equal(progression(s, r, 10, s.settings).w, 11.5); // 2번 연속 미달 → 한 단계 낮춤
});

test('루틴 생성: 매일 전신은 A/B/C 3개, 날마다 종목이 바뀌고 세트는 주간 볼륨으로 조절', () => {
  const s = emptyState();
  const eq = ['매트', '덤벨', '벤치', '복근롤러'];
  const g = generateRoutines(s.exercises, { equipment: eq, goal: '근비대', days: 6, minutes: 45 });
  assert.deepEqual(g.routines.map((r) => r.name), ['전신 A', '전신 B', '전신 C']);
  const [a, b, c] = g.routines.map((r) => new Set(r.items.map((i) => i.exerciseId)));
  const same = (x, y) => [...x].filter((id) => y.has(id)).length;
  assert.ok(same(a, b) <= 1 && same(b, c) <= 1, '이웃한 날 종목이 거의 안 겹침');
  for (const r of g.routines) {
    const parts = new Set(r.items.map((i) => s.exercises.find((x) => x.id === i.exerciseId).part));
    assert.ok(parts.has('하체') && parts.has('가슴') && parts.has('등'), '매일 전신');
    assert.ok(r.items.every((i) => i.sets <= 4)); // 세트 수는 주간 볼륨 상한으로 조절
  }
});

test('연속 일수: 오늘 안 했으면 어제부터 세고, 하루 빠지면 끊김', async () => {
  const { dayStreak, doneToday } = await import('../js/stats.js');
  const now = new Date(2026, 11, 5, 20);
  const wo = (d) => ({ finished: true, date: new Date(2026, 11, d, 9).toISOString(), entries: [] });
  assert.equal(dayStreak({ workouts: [wo(2), wo(3), wo(4)] }, now), 3);
  assert.equal(doneToday({ workouts: [wo(4)] }, now), false);
  assert.equal(dayStreak({ workouts: [wo(2), wo(4), wo(5)] }, now), 2);
  assert.equal(dayStreak({ workouts: [wo(2), wo(3)] }, now), 0);
});

test('퀵블럭 38kg 세트, 0.5kg 없음, 잠금 2.5kg: 5.5(잠금 뺌), 8~38kg 2kg 단위', () => {
  const o = dumbbellOptions({ handle: 5.5, lock: 2.5, plates: [{ w: 2, n: 14 }, { w: 1, n: 2 }] });
  assert.equal(o[0].w, 5.5);
  assert.equal(o[1].w, 8);
  assert.equal(o.at(-1).w, 38);
  assert.equal(o.length, 17);
  assert.equal(sideText(nearest(o, 14)), '2kg 1장 + 1kg 1장');
});

test('v3 → v4: 0.5kg 원판 빼고 잠금 무게 추가', () => {
  const s = migrate({ version: 3, exercises: [], routines: [], workouts: [], body: [], settings: { db: { handle: 5.5, plates: [{ w: 2, n: 14 }, { w: 1, n: 2 }, { w: 0.5, n: 2 }] } } });
  assert.equal(s.version, 6);
  assert.deepEqual(s.settings.db.plates.map((p) => p.w), [2, 1]);
  assert.equal(s.settings.db.lock, 2.5);
});

import { planVolume } from '../js/stats.js';
test('매일 전신 7일: 근육별 주간 세트가 목표 구간 안, 60분이면 하루 15세트 이상', () => {
  const s = emptyState();
  for (const goal of ['근비대', '근력']) for (const minutes of [30, 45, 60]) {
    const { routines } = generateRoutines(s.exercises, { equipment: ['매트', '덤벨', '벤치', '복근롤러'], goal, days: 7, minutes, split: 'full' });
    const v = planVolume(s, routines, 7);
    for (const p of ['가슴', '등', '대퇴사두']) assert.ok(v[p] >= 6 && v[p] <= 18, `${goal} ${minutes} ${p} ${v[p]}`);
    assert.ok(routines.every((r) => r.items.length >= 4));
    if (goal === '근비대' && minutes === 60) assert.ok(routines.every((r) => r.items.reduce((n, i) => n + i.sets, 0) >= 15));
    for (const m of Object.keys(v)) assert.ok(v[m] <= 18, `${m} ${v[m]}`);
  }
});

test('v4 → v5: 기본 휴식 60초만 120초로', () => {
  const base = { version: 4, exercises: [], routines: [], workouts: [], body: [] };
  assert.equal(migrate({ ...base, settings: { rest: 60 } }).settings.rest, 120);
  assert.equal(migrate({ ...base, settings: { rest: 90 } }).settings.rest, 90);
});

test('매일 전신(주 5회 이상)은 하루면 회복', () => {
  const now = new Date('2026-12-05T18:00:00');
  const st = (days) => ({ exercises: [{ id: 'q', part: '하체' }], settings: { split: 'full', days },
    workouts: [{ finished: true, date: '2026-12-04T18:00:00', end: '2026-12-04T19:00:00', entries: [{ exerciseId: 'q', sets: [{ w: 10, r: 10, type: 'n' }, { w: 10, r: 10, type: 'n' }, { w: 10, r: 10, type: 'n' }] }] }] });
  const leg = (s) => recovery(s, now).find((r) => r.part === '하체').pct;
  assert.equal(leg(st(7)), 96);
  assert.equal(leg(st(3)), 32);
  const hard = st(7); hard.workouts[0].entries[0].sets[2].rpe = 10;
  assert.equal(leg(hard), 64); // 한계까지 갔으면 회복 ×1.5: 24h / 36h
});

test('weightTrend: 4주 체중 기울기와 목표 속도', async () => {
  const { weightTrend, trendText } = await import('../js/stats.js');
  const now = new Date('2026-12-05T12:00:00');
  const mk = (perWeek) => [0, 7, 14, 21].map((d) => ({ date: new Date(now - (21 - d) * 864e5).toISOString().slice(0, 10), weight: 63 + (d / 7) * perWeek }));
  assert.equal(weightTrend(mk(0), '근비대', now).verdict, 'slow');
  assert.equal(weightTrend(mk(0.25), '근비대', now).verdict, 'ok');
  assert.equal(weightTrend(mk(0.6), '근비대', now).verdict, 'fast');
  assert.equal(weightTrend(mk(-0.5), '체력', now).verdict, 'ok');
  assert.equal(weightTrend(mk(0.25).slice(0, 2), '근비대', now), null);
  assert.match(trendText(weightTrend(mk(0), '근비대', now), '근비대'), /더 먹어/);
});

test('정체 감지와 디로드 제안', async () => {
  const { plateaus, deloadAdvice } = await import('../js/stats.js');
  const now = new Date('2026-12-05T12:00:00');
  const day = (n) => new Date(now - n * 864e5).toISOString();
  const wo = (n, w) => ({ id: `w${n}`, finished: true, date: day(n), entries: [{ exerciseId: 'a', sets: [{ w, r: 10, type: 'n' }] }, { exerciseId: 'b', sets: [{ w, r: 10, type: 'n' }] }] });
  const ex = [{ id: 'a', name: 'A', kind: 'w' }, { id: 'b', name: 'B', kind: 'w' }];
  // 6주 동안 매일, 처음 며칠은 오르다가 이후 제자리
  const workouts = Array.from({ length: 42 }, (_, i) => wo(41 - i, Math.min(20, 10 + i * 2)));
  const state = { exercises: ex, workouts, settings: {} };
  assert.deepEqual(plateaus(state, now).map((x) => x.ex.id), ['a', 'b']);
  // 같은 배열을 그대로 고쳐도(기록 수정) 다시 계산
  workouts.at(-1).entries[1].sets[0].w = 30;
  assert.deepEqual(plateaus(state, now).map((x) => x.ex.id), ['a']);
  workouts.at(-1).entries[1].sets[0].w = 20;
  const d = deloadAdvice(state, now);
  assert.equal(d.weeks, 5); assert.equal(d.stuck.length, 2);
  // 오르는 중이면 정체 아님
  const rising = { ...state, workouts: Array.from({ length: 10 }, (_, i) => wo(9 - i, 10 + i)) };
  assert.equal(plateaus(rising, now).length, 0);
  // 미루기·진행 중
  assert.equal(deloadAdvice({ ...state, settings: { deloadSnooze: day(-3) } }, now), null);
  assert.equal(deloadAdvice({ ...state, settings: { deloadUntil: day(-3) } }, now).active, true);
  assert.equal(deloadAdvice({ ...state, settings: { deloadAt: day(10) } }, now), null);
});

test('quickPlan: 시간 없는 날 짧은 버전', async () => {
  const { quickPlan } = await import('../js/generator.js');
  const ex = [['s', 'squat'], ['b', 'push_h'], ['r', 'pull_h'], ['h', 'hinge'], ['l', 'side'], ['c', 'bi'], ['k', 'core']].map(([id, pattern]) => ({ id, pattern }));
  const items = ['b', 'c', 's', 'r', 'k', 'h', 'l'].map((exerciseId) => ({ exerciseId, sets: 3, reps: 10 }));
  const q10 = quickPlan(items, ex, 10);
  assert.deepEqual(q10.items.map((i) => i.exerciseId), ['b', 's', 'r']); // 루틴 순서 유지, 하체·밀기·당기기
  assert.ok(q10.items.every((i) => i.sets === 2 && i.reps === 10));
  assert.ok(q10.minutes <= 10);
  const q20 = quickPlan(items, ex, 20);
  assert.deepEqual(q20.items.map((i) => i.exerciseId), ['b', 's', 'r', 'h', 'l']);
  assert.ok(q20.minutes <= 20);
  // 해당 동작이 없으면 루틴 앞 종목으로 채움
  assert.equal(quickPlan(items.filter((i) => i.exerciseId !== 's'), ex, 10).items.length, 3);
});

test('식단: 목표·합계·자주 먹은 것', async () => {
  const { nutritionTargets, dayTotals, frequentFoods } = await import('../js/nutrition.js');
  const now = new Date('2026-12-05T12:00:00');
  const body = [0, 7, 14, 21].map((d) => ({ date: new Date(now - (21 - d) * 864e5).toISOString().slice(0, 10), weight: 63 }));
  const st = (goal) => ({ body, meals: [], settings: { goal } });
  const t = nutritionTargets(st('근비대'), now);
  assert.equal(t.kcal, Math.round((63 * 32 + 250 + 150) / 10) * 10); // 체중이 안 늘어서 +150 보정
  assert.equal(t.p, 126);
  assert.ok(Math.abs(t.p * 4 + t.c * 4 + t.f * 9 - t.kcal) < 15);
  assert.equal(nutritionTargets({ body: [], settings: {} }, now), null);
  assert.deepEqual(dayTotals([{ kcal: 100, p: 10, c: 5, f: 2, qty: 1.5 }, { kcal: 50, p: 1, c: 1, f: 1, qty: 1 }]), { kcal: 200, p: 16, c: 8.5, f: 4 });
  const meals = [['밥', 3], ['닭', 5], ['우유', 1]].flatMap(([name, n]) => Array.from({ length: n }, () => ({ name, date: '2026-12-01', kcal: 1, p: 1, c: 1, f: 1 })));
  assert.deepEqual(frequentFoods({ meals }, 2, now).map((f) => f.name), ['닭', '밥']);
});

test('식단: 먹었던 음식 전체(오래된 것도), 이름별 최근 기록', async () => {
  const { eatenFoods } = await import('../js/nutrition.js');
  const meals = [
    { name: '김치찌개', date: '2025-01-03', serving: '1그릇', kcal: 300, p: 20, c: 10, f: 15 },
    { name: '김치찌개', date: '2025-03-01', serving: '1그릇', kcal: 350, p: 22, c: 12, f: 18 },
    { name: '오트밀', date: '2026-12-01', kcal: 150, p: 5, c: 27, f: 3 },
    { date: '2026-12-01', kcal: 10 },
  ];
  const r = eatenFoods({ meals });
  assert.deepEqual(r.map((f) => f.name), ['김치찌개', '오트밀']); // 많이 먹은 순, 1년 넘은 것도
  assert.equal(r[0].kcal, 350); // 최근 기록 값
  assert.deepEqual(eatenFoods({}), []);
});

test('냉장고 재고: 더하기·빼기·단위·메모 반영·되돌리기·요리', async () => {
  const { changeStock, applyNote, undoNote, cookRecipe } = await import('../js/nutrition.js');
  let n = 0; const id = () => `i${++n}`;
  const p = [];
  changeStock(p, '닭가슴살', 2, 'kg', id);
  changeStock(p, '닭 가슴살', 300, 'g', id); // 띄어쓰기·단위 달라도 합침
  assert.deepEqual(p.map((x) => [x.name, x.qty, x.unit]), [['닭가슴살', 2.3, 'kg']]);
  changeStock(p, '계란', 10, '개', id); changeStock(p, '계란', -10, '개', id);
  assert.equal(p.length, 1); // 다 쓰면 빠짐
  const st = { pantry: p, meals: [] };
  const done = applyNote(st, { pantry: [{ name: '계란', qty: 30, unit: '개' }, { name: '계란', qty: -3, unit: '개' }], meals: [{ name: '계란 3개', kcal: 216, p: 19, c: 1, f: 14, slot: '아침', date: '2026-12-05' }] }, id);
  assert.equal(st.pantry.find((x) => x.name === '계란').qty, 27);
  assert.equal(st.meals.length, 1);
  undoNote(st, done, id);
  assert.equal(st.pantry.find((x) => x.name === '계란'), undefined);
  assert.equal(st.meals.length, 0);
  changeStock(st.pantry, '계란', 2, '개', id);
  const short = cookRecipe(st, { uses: [{ name: '닭가슴살', qty: 200, unit: 'g' }, { name: '계란', qty: 3, unit: '개' }, { name: '양파', qty: 1, unit: '개' }] }, id);
  assert.equal(st.pantry.find((x) => x.name === '닭가슴살').qty, 2.1);
  assert.equal(st.pantry.find((x) => x.name === '계란'), undefined);
  assert.deepEqual(short, ['계란', '양파']);
});

test('주간 리포트', async () => {
  const { weeklyReport } = await import('../js/report.js');
  const now = new Date('2026-12-05T20:00:00'); // 토요일
  const ex = [{ id: 'b', pattern: 'push_h', part: '가슴' }];
  const wo = (d, n, pr) => ({ finished: true, date: d, entries: [{ exerciseId: 'b', sets: Array.from({ length: n }, (_, i) => ({ w: 10, r: 10, type: 'n', pr: pr && i === 0 })) }] });
  const state = { exercises: ex, settings: { goal: '근비대' },
    workouts: [wo('2026-12-01T10:00:00', 3, true), wo('2026-12-02T10:00:00', 3), wo('2026-11-25T10:00:00', 4)],
    body: [{ date: '2026-12-01', weight: 63.4 }, { date: '2026-11-26', weight: 63 }],
    meals: [{ date: '2026-12-01', p: 130, kcal: 1, qty: 1 }, { date: '2026-12-02', p: 80, kcal: 1, qty: 1 }] };
  const r = weeklyReport(state, 0, now);
  assert.equal(r.elapsed, 6); assert.equal(r.days, 2); assert.equal(r.sets, 6); assert.equal(r.prevSets, 4); assert.equal(r.prs, 1);
  assert.equal(r.weightDelta, 0.4);
  assert.deepEqual(r.protein, { logged: 2, avg: 105, hit: 1, target: 127 });
  assert.ok(r.lacking.includes('등'));
  assert.equal(weeklyReport(state, 1, now).sets, 4);
});

import { waterTarget, waterOn } from '../js/nutrition.js';
test('물 목표: 체중×33ml, 운동한 날 +500, 기록 합계', () => {
  const st = { body: [{ date: '2026-12-01', weight: 63 }], workouts: [{ finished: true, date: new Date(2026, 11, 5, 19).toISOString() }], water: [{ date: '2026-12-05', ml: 250 }, { date: '2026-12-05', ml: 500 }, { date: '2026-12-04', ml: 150 }] };
  assert.equal(waterTarget(st, '2026-12-04'), 2100);
  assert.equal(waterTarget(st, '2026-12-05'), 2600);
  assert.equal(waterTarget({ body: [], workouts: [] }, '2026-12-05'), 2000);
  assert.equal(waterOn(st, '2026-12-05'), 750);
});

import { mealWater, foodWaterOn } from '../js/nutrition.js';
test('음식 수분: water 값 우선, 없으면 종류별 kcal 비율로 추정', () => {
  assert.equal(mealWater({ name: '아무거나', kcal: 500, water: 120, qty: 2 }), 240);
  assert.equal(mealWater({ name: '된장찌개 (밥 제외)', kcal: 150 }), 120);
  assert.equal(mealWater({ name: '사과', kcal: 104 }), 208);
  assert.equal(mealWater({ name: '닭가슴살 (익힌)', kcal: 165 }), 66);
  assert.ok(mealWater({ name: '아몬드', kcal: 164 }) < 5);
  assert.ok(mealWater({ name: '탕수육', kcal: 600 }) < 300);
  const st = { meals: [{ date: '2026-12-05', name: '사과', kcal: 104, qty: 1 }, { date: '2026-12-05', name: '흰쌀밥', kcal: 315, qty: 1 }, { date: '2026-12-04', name: '우유', kcal: 130 }] };
  assert.equal(foodWaterOn(st, '2026-12-05'), 330);
});

test('실수로 끝낸 운동: 남은 세트 세고, 끝내면 빈 종목 보관, 이어서 하면 원래 순서로 되살림', async () => {
  const { setsLeft, finishWorkout, resumeWorkout } = await import('../js/stats.js');
  const wo = { id: 'x', date: '2026-12-06T09:37:53Z', finished: false, entries: [
    { exerciseId: 'a', target: { sets: 2, reps: 10 }, sets: [{ w: 12, r: 10, type: 'n' }, { w: 16, r: 10, type: 'n' }] },
    { exerciseId: 'b', target: { sets: 2, reps: 10 }, sets: [{ w: 8, r: 8, type: 'w' }, { w: 16, r: 10, type: 'n' }] },
    { exerciseId: 'c', target: { sets: 2, reps: 10 }, sets: [] },
    { exerciseId: 'd', target: { sets: 4, reps: 12 }, sets: [] },
  ] };
  assert.equal(setsLeft(wo), 7); // 워밍업은 안 셈
  finishWorkout(wo, new Date('2026-12-06T09:44:41Z'));
  assert.equal(wo.finished, true);
  assert.deepEqual(wo.entries.map((e) => e.exerciseId), ['a', 'b']);
  assert.equal(wo.left.length, 2);
  resumeWorkout(wo);
  assert.equal(wo.finished, false);
  assert.equal(wo.end, undefined);
  assert.equal(wo.left, undefined);
  assert.deepEqual(wo.entries.map((e) => e.exerciseId), ['a', 'b', 'c', 'd']);
  // 지난 기록 수정 후 끝내기는 보관 안 함
  const ed = { entries: [{ exerciseId: 'a', sets: [{ w: 1, r: 1, type: 'n' }] }, { exerciseId: 'b', sets: [] }], orig: {} };
  finishWorkout(ed);
  assert.equal(ed.left, undefined);
  assert.equal(ed.orig, undefined);
});

test('홈: 오늘 끝냈지만 남은 종목이 있는 운동만 이어서 하기 대상', async () => {
  const { unfinishedToday } = await import('../js/stats.js');
  const now = new Date('2026-12-06T18:50:00');
  const left = [{ i: 2, e: { exerciseId: 'c', sets: [] } }];
  assert.equal(unfinishedToday({ workouts: [{ id: 'a', date: '2026-12-06T18:37:00', finished: true }] }, now), null);
  assert.equal(unfinishedToday({ workouts: [{ id: 'y', date: '2026-12-05T18:37:00', finished: true, left }] }, now), null);
  assert.equal(unfinishedToday({ workouts: [{ id: 't', date: '2026-12-06T18:37:00', finished: true, left }] }, now)?.id, 't');
});

test('종목 메모: 마지막으로 한 세션 것만, 안 한 종목 메모도 남고 백업 왕복 유지', () => {
  const s = mk();
  s.workouts[0].entries[0].note = '어깨 아팠음';
  assert.deepEqual(lastNote(s, 'b'), null); // 가장 최근(2번) 벤치엔 메모 없음 → 옛 메모 안 띄움
  s.workouts[1].entries[0].note = '무게 가벼웠음';
  assert.equal(lastNote(s, 'b').note, '무게 가벼웠음');
  assert.equal(lastNote(s, 'b', '2').note, '어깨 아팠음');
  const wo = { id: '9', date: '2026-12-06T10:00:00Z', finished: false, entries: [{ exerciseId: 's', sets: [], note: '무릎 아파서 뺌' }, { exerciseId: 'b', sets: [{ w: 60, r: 8, type: 'n' }] }] };
  s.workouts.push(wo);
  finishWorkout(wo);
  assert.equal(lastNote(s, 's').note, '무릎 아파서 뺌');
  assert.equal(parseBackup(toJSON(s)).workouts[1].entries[0].note, '무게 가벼웠음');
});

test('남은 세트·종목: 워밍업 빼고 목표 있는 종목만 셈', async () => {
  const { setsLeft, exLeft } = await import('../js/stats.js');
  const wo = { entries: [
    { target: { sets: 4 }, sets: [{ type: 'w' }, { type: 'n' }, { type: 'n' }, { type: 'n' }] },
    { target: { sets: 3 }, sets: [] },
    { target: { sets: 2 }, sets: [{ type: 'n' }, { type: 'n' }, { type: 'n' }] },
    { sets: [{ type: 'n' }] },
  ] };
  assert.equal(setsLeft(wo), 4);
  assert.equal(exLeft(wo), 2);
  wo.entries[0].sets.push({ type: 'n' }); wo.entries[1].sets.push(...[1, 2, 3].map(() => ({ type: 'n' })));
  assert.equal(setsLeft(wo), 0);
  assert.equal(exLeft(wo), 0);
});

test('종목 메모 모음: 최근 순, 지금 운동·메모 없는 세션 빼고, 안 한 종목 메모도 포함', async () => {
  const { exerciseNotes } = await import('../js/stats.js');
  const s = { workouts: [
    { id: '1', date: '2026-12-01T10:00:00Z', finished: true, entries: [{ exerciseId: 'b', note: '어깨 아팠음', sets: [{ w: 20, r: 10, type: 'w' }, { w: 60, r: 8, type: 'n' }] }] },
    { id: '2', date: '2026-12-03T10:00:00Z', finished: true, entries: [{ exerciseId: 'b', sets: [{ w: 60, r: 8, type: 'n' }] }] },
    { id: '3', date: '2026-12-04T10:00:00Z', finished: true, entries: [], left: [{ i: 0, e: { exerciseId: 'b', sets: [], note: '손목 아파서 뺌' } }] },
    { id: '4', date: '2026-12-05T10:00:00Z', finished: true, entries: [{ exerciseId: 'b', note: '가벼웠음', sets: [{ w: 62.5, r: 8, type: 'n' }] }] },
  ] };
  const ns = exerciseNotes(s, 'b');
  assert.deepEqual(ns.map((x) => x.note), ['가벼웠음', '손목 아파서 뺌', '어깨 아팠음']);
  assert.equal(ns[1].skipped, true);
  assert.deepEqual(ns[2].sets, [{ w: 60, r: 8, type: 'n' }]); // 워밍업 빠짐
  assert.deepEqual(exerciseNotes(s, 'b', '4').map((x) => x.note), ['손목 아파서 뺌', '어깨 아팠음']);
  assert.equal(exerciseNotes(s, 'b', null, 2).length, 2);
  assert.deepEqual(exerciseNotes(s, 'x'), []);
});

test('editSet: 끝낸 세트 횟수·RPE 고치면 반영, PR은 다시 판정', async () => {
  const { editSet } = await import('../js/stats.js');
  const s = mk();
  s.workouts = [];
  s.workouts.push({ id: 'old', date: '2026-01-01', finished: true, entries: [{ exerciseId: 'b', sets: [{ w: 60, r: 5, type: 'n' }] }] });
  const wo = { id: 'now', date: '2026-01-02', entries: [{ exerciseId: 'b', sets: [{ w: 60, r: 5, type: 'n', rpe: 8 }] }] };
  const set = editSet(s, wo, 0, 0, { w: 60, r: 8, rpe: '9' });
  assert.equal(set.r, 8); assert.equal(set.rpe, 9); assert.equal(set.pr, true);
  editSet(s, wo, 0, 0, { w: 60, r: 5, rpe: '' });
  assert.equal(wo.entries[0].sets[0].rpe, undefined); assert.equal(wo.entries[0].sets[0].pr, undefined);
  assert.equal(editSet(s, wo, 0, 0, { w: 60, r: '' }), null);
  assert.equal(wo.entries[0].sets[0].r, 5);
});

test('exerciseTrend: 세션별 최고 무게, PR, 기간 필터', async () => {
  const { exerciseTrend } = await import('../js/stats.js');
  const h = [{ date: '2026-01-01', maxW: 20, best: 30 }, { date: '2026-06-01', maxW: 25, best: 40 }, { date: '2026-11-20', maxW: 22, best: 36 }, { date: '2026-12-05', maxW: 27.5, best: 45 }];
  const now = new Date('2026-12-10');
  const all = exerciseTrend(h, 'w', 0, now);
  assert.equal(all.prs, 3); assert.equal(all.best.v, 27.5);
  const q = exerciseTrend(h, 'w', 90, now);
  assert.equal(q.pts.length, 2); assert.equal(q.prs, 1); assert.equal(q.delta, 5.5);
});

test('부위별 주간 목표: 가슴·등은 12, 부족하면 세트 +1', () => {
  assert.equal(partMin('가슴'), 12);
  assert.equal(partMin('팔'), 10);
});

test('dropAdvice: 횟수가 목표의 70% 이하면 한 단계 낮춤', () => {
  const ex = { kind: 'w', needs: ['바벨'] }, st = { step: 2.5 };
  assert.equal(dropAdvice(ex, { w: 60, r: 6, type: 'n' }, 10, st), 57.5);
  assert.equal(dropAdvice(ex, { w: 60, r: 8, type: 'n' }, 10, st), null);
  assert.equal(dropAdvice(ex, { w: 60, r: 9, rpe: 10, type: 'n' }, 10, st), 57.5);
  assert.equal(dropAdvice(ex, { w: 60, r: 6, type: 'w' }, 10, st), null);
});

test('restFor: 복합 길게, 고립 짧게, 직접 정하면 그대로, 끔(0)이면 0', () => {
  assert.equal(restFor({ kind: 'w', pattern: 'push_h' }, 120), 150);
  assert.equal(restFor({ kind: 'w', pattern: 'side' }, 120), 75);
  assert.equal(restFor({ kind: 'r', pattern: 'push_h' }, 120), 120);
  assert.equal(restFor({ pattern: 'push_h', rest: 200 }, 120), 200);
  assert.equal(restFor({ kind: 'w', pattern: 'push_h' }, 0), 0);
});

test('quickPlan: 5분(1세트)·30분(6종목)', async () => {
  const { quickPlan } = await import('../js/generator.js');
  const ex = [['s', 'squat'], ['b', 'push_h'], ['r', 'pull_h'], ['h', 'hinge'], ['l', 'side'], ['c', 'bi']].map(([id, pattern]) => ({ id, pattern }));
  const items = ex.map((e) => ({ exerciseId: e.id, sets: 3, reps: 10 }));
  assert.ok(quickPlan(items, ex, 5).items.every((i) => i.sets === 1));
  assert.equal(quickPlan(items, ex, 30).items.length, 6);
});
