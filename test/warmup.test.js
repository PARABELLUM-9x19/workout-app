import test from 'node:test';
import assert from 'node:assert/strict';
import { warmupPlan, warmupSecs } from '../js/warmup.js';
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
