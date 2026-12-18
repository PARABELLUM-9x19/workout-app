import test from 'node:test';
import assert from 'node:assert/strict';
import { warmupPlan, warmupSecs, planOpen } from '../js/warmup.js';
import { dayStreak, weeklySummary, workoutSets } from '../js/stats.js';

const FULL = ['squat', 'hinge', 'push_h', 'pull_h', 'side', 'bi', 'calf'];
const names = (p) => p.map((m) => m.name);

test('전신 날: 다리·어깨·가슴·등 동작, 3~5분, 밴드 없으면 밴드 동작 없음', () => {
  const p = warmupPlan(FULL, ['매트', '덤벨']);
  assert.ok(warmupSecs(p) >= 180 && warmupSecs(p) <= 300, `${warmupSecs(p)}초`);
  for (const n of ['팔 돌리기', '가슴 열기', '고양이-소', '레그 스윙', '천천히 맨몸 스쿼트']) assert.ok(names(p).includes(n), n);
  assert.ok(!names(p).some((n) => n.includes('밴드')));
  assert.ok(p.every((m) => m.how && m.secs > 0));
});

test('밴드 있으면 어깨 돌리기·풀어파트·힙 오픈을 밴드로', () => {
  const p = warmupPlan(FULL, ['매트', '덤벨', '밴드']);
  for (const n of ['밴드 어깨 돌리기', '밴드 풀어파트', '밴드 힙 오픈']) assert.ok(names(p).includes(n), n);
  assert.ok(warmupSecs(p) <= 300, `${warmupSecs(p)}초`);
});

test('하체만 하는 날엔 상체 동작 없음', () => {
  const p = warmupPlan(['squat', 'lunge'], []);
  assert.ok(!names(p).includes('가슴 열기') && !names(p).includes('팔 돌리기'));
  assert.ok(names(p).includes('레그 스윙'));
});

test('워밍업 표시가 있어도 세트·주간 세트·연속 일수는 본세트로만 셈', () => {
  const d = new Date().toISOString();
  const wo = { id: 'a', date: d, end: d, finished: true, warmup: 'done', entries: [{ exerciseId: 'x', target: { sets: 3, reps: 10 }, sets: [{ w: 10, r: 10, type: 'n' }] }] };
  assert.equal(workoutSets(wo), 1);
  const s = { workouts: [wo], exercises: [{ id: 'x', name: 'x', part: '가슴', kind: 'w', pattern: 'push_h' }], settings: {} };
  assert.equal(weeklySummary(s, 1)[0].sets, 1);
  assert.equal(dayStreak(s), 1);
});

test('워밍업 동작마다 그림(스틱맨 애니메이션)·주의 한 줄이 있음', async () => {
  const { hasAnim, moveFrame } = await import('../js/stickman.js');
  const all = [...warmupPlan(FULL, ['밴드']), ...warmupPlan(FULL, []), ...warmupPlan(['core'], [])];
  for (const m of all) {
    assert.ok(hasAnim(m.id), m.name);
    assert.ok(m.tip, m.name);
    for (const t of [0, 0.7, 1.9, 3.3]) { const f = moveFrame(m.id, t); assert.ok(f.svg.includes('<line') && !f.svg.includes('NaN'), `${m.name} ${t}초`); }
  }
});

test('종목별 웜업 세트: 큰 복합 55%·고립 50%, ×8 한 세트. 코어·맨몸은 없음', async () => {
  const { warmSet } = await import('../js/warmup.js');
  const snap = (w) => Math.round(w / 2) * 2;
  assert.deepEqual(warmSet({ kind: 'w', pattern: 'push_h' }, 20, snap), { w: 12, r: 8 });
  assert.deepEqual(warmSet({ kind: 'w', pattern: 'squat' }, 16, snap), { w: 8, r: 8 });
  for (const p of ['side', 'rear', 'bi', 'tri', 'calf']) assert.deepEqual(warmSet({ kind: 'w', pattern: p }, 20, snap), { w: 10, r: 8 }, p);
  for (const p of ['core', 'cardio']) assert.equal(warmSet({ kind: 'w', pattern: p }, 20, snap), null, p);
  assert.equal(warmSet({ kind: 'r', pattern: 'push_h' }, 0, snap), null); // 맨몸
  assert.equal(warmSet({ kind: 'w', pattern: 'push_h' }, 2, () => 2), null); // 더 가볍게 못 맞추면 생략
});

test('웜업 세트는 본세트 수·통계에 안 들어감', () => {
  const wo = { entries: [{ exerciseId: 'a', target: { sets: 2, reps: 10 }, sets: [{ w: 12, r: 8, type: 'w' }, { w: 20, r: 10, type: 'n' }] }] };
  assert.equal(workoutSets(wo), 1);
});

import { cooldownPlan } from '../js/warmup.js';
import { CUES } from '../js/cues.js';
import { DEFAULT_EXERCISES } from '../js/config.js';

test('쿨다운: 그날 쓴 근육만 늘리고 마지막은 호흡, 시간은 적당히', () => {
  const full = cooldownPlan(FULL);
  assert.equal(full.at(-1).name, '깊은 호흡');
  const secs = warmupSecs(full);
  assert.ok(secs >= 150 && secs <= 330, `${secs}초`);
  assert.ok(full.every((m) => m.how && m.secs > 0));
  const upper = names(cooldownPlan(['push_h', 'pull_h']));
  assert.ok(upper.includes('문틀 가슴 늘리기') && !upper.includes('서서 허벅지 앞 당기기'));
  const legs = names(cooldownPlan(['squat', 'hinge']));
  assert.ok(legs.includes('서서 허벅지 앞 당기기') && !legs.includes('문틀 가슴 늘리기'));
});

test('쿨다운: 패턴이 없어도 최소 3동작 + 호흡', () => {
  assert.ok(cooldownPlan([]).length >= 4);
});

test('자극 포인트: 기본 종목 전부 킥과 실수가 있음', () => {
  const miss = DEFAULT_EXERCISES.map((e) => (Array.isArray(e) ? e[0] : e.name)).filter((n) => !(CUES[n]?.[0] && CUES[n]?.[1]));
  assert.deepEqual(miss, []);
});

test('날짜가 바뀌면 같은 역할의 다른 동작이 나오고, 같은 날은 항상 같은 구성', async () => {
  const { daySeed } = await import('../js/warmup.js');
  const { hasAnim, moveFrame } = await import('../js/stickman.js');
  const key = (s) => warmupPlan(FULL, ['매트', '덤벨'], s).map((m) => m.id).join();
  assert.equal(key(5), key(5));
  assert.ok(new Set([0, 1, 2, 3, 4, 5, 6, 7].map(key)).size >= 4);
  for (let s = 0; s < 12; s++) {
    const p = warmupPlan(FULL, ['매트', '덤벨'], s);
    assert.ok(warmupSecs(p) >= 180 && warmupSecs(p) <= 300);
    for (const m of p) { assert.ok(hasAnim(m.id), m.id); for (const t of [0, 0.9, 2.1]) assert.ok(!moveFrame(m.id, t).svg.includes('NaN'), m.id); }
  }
  assert.equal(daySeed('2026-12-09T10:00:00') + 1, daySeed('2026-12-10T10:00:00'));
});

test('시간 고르기 카드: 시작 전에만, 워밍업 시작하면 고른 시간으로 고정돼 숨김', () => {
  assert.equal(planOpen({ pending: true, plan: 30 }), true);
  assert.equal(planOpen({ pending: true, timed: true, plan: 30 }), false); // 워밍업 시작
  assert.equal(planOpen({ pending: true, timed: true, warmup: 'done' }), false); // 워밍업 그만하고 본운동
  assert.equal(planOpen({ pending: true, warmup: 'skip' }), true); // 건너뛰면 아직 고를 수 있음
  assert.equal(planOpen({ timed: true }), false); // 첫 세트 체크 후
  assert.equal(planOpen(null), false);
});
