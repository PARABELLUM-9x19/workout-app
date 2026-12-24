import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pairUp, condMinutes } from '../js/superset.js';
import { routineLoad, growthLine, progression } from '../js/stats.js';

const pat = { a: 'push_h', b: 'pull_h', c: 'bi', d: 'tri', e: 'squat', f: 'push_v' };
const L = (...ids) => ids.map((exerciseId) => ({ exerciseId, sets: 3 }));
const P = (xs) => pairUp(xs, (i) => pat[i.exerciseId], (i) => i.sets);

test('밀기↔당기기, 이두↔삼두를 붙임', () => {
  const r = P(L('a', 'e', 'c', 'b', 'd'));
  assert.deepEqual(r.map((x) => x.exerciseId), ['a', 'b', 'e', 'c', 'd']);
  assert.deepEqual(r.map((x) => x.ss), [false, true, false, false, true]);
});
test('세트 수가 2 이상 차이나면 안 붙임, 짝 없으면 그대로', () => {
  const r = P([{ exerciseId: 'a', sets: 5 }, { exerciseId: 'b', sets: 3 }, { exerciseId: 'e', sets: 3 }]);
  assert.ok(r.every((x) => !x.ss));
  assert.deepEqual(P(L('a', 'f')).map((x) => x.ss), [false, false]);
});
test('컨디션: 피곤은 시간 줄이고 좋음은 늘림, 5분은 그대로', () => {
  assert.equal(condMinutes(60, '피곤'), 48);
  assert.equal(condMinutes(60, '좋음'), 69);
  assert.equal(condMinutes(60, '보통'), 60);
  assert.equal(condMinutes(5, '피곤'), 5);
});
const st = {
  exercises: [{ id: 'a', name: '벤치', kind: 'w', pattern: 'push_h', part: '가슴' }, { id: 'b', name: '로우', kind: 'w', pattern: 'pull_h', part: '등' }],
  settings: { warmSets: false }, body: [{ date: '2026-10-20', weight: 62 }, { date: '2026-12-10', weight: 63 }],
  workouts: [
    { finished: true, date: '2026-10-20T10:00:00Z', entries: [{ exerciseId: 'a', sets: [{ w: 50, r: 8 }] }] },
    { finished: true, date: '2026-12-10T10:00:00Z', entries: [{ exerciseId: 'a', sets: [{ w: 55, r: 8 }] }] },
  ],
};
test('슈퍼세트 짝은 휴식 한 번만 계산해서 시간이 줄어듦', () => {
  const items = [{ exerciseId: 'a', sets: 3, reps: 10 }, { exerciseId: 'b', sets: 3, reps: 10 }];
  const t1 = routineLoad(st, { items }, 90).seconds;
  const t2 = routineLoad(st, { items: [items[0], { ...items[1], ss: true }] }, 90).seconds;
  assert.ok(t2 < t1);
});
test('월 성장 한 줄', () => {
  const g = growthLine(st, new Date('2026-12-18T00:00:00Z'));
  assert.match(g, /벤치 추정 1RM 63→70kg/);
  assert.match(g, /체중 \+1kg/);
});
test('덤벨 최대 무게면 방식으로 진행', () => {
  const s = { exercises: [{ id: 'x', kind: 'w', needs: ['덤벨'], name: '컬' }], settings: { db: { handle: 5.5, plates: [{ w: 2, n: 2 }] }, step: 2.5 },
    workouts: [{ finished: true, date: '2026-12-10T10:00:00Z', entries: [{ exerciseId: 'x', sets: [{ w: 99, r: 12 }, { w: 99, r: 12 }] }] }] };
  const p = progression(s, s.exercises[0], 10, s.settings);
  assert.ok(p && /천천히|정지|1\.5|한 팔/.test(p.reason), p?.reason);
});

// 슈퍼세트 진행 순서: 기록할 때마다 afterSet이 가라는 곳으로 가서 세트 순서를 뽑아봄
import { afterSet } from '../js/superset.js';
function runSS(entries, warm = []) {
  const left = new Set(warm), log = [];
  let i = 0;
  for (let k = 0; k < 40; k++) {
    const e = entries[i];
    const type = left.has(i) && !e.sets.length ? 'w' : 'n';
    if (type === 'n' && e.sets.filter((x) => x.type !== 'w').length >= e.target.sets) break;
    e.sets.push({ type }); left.delete(i);
    const r = afterSet(entries, i, type, (j) => left.has(j) && !entries[j].sets.length);
    log.push(`${type === 'w' ? 'W' : ''}${e.exerciseId}${r.rest ? '|' : ''}`);
    if (r.next < 0) break;
    i = r.next;
  }
  return log.join(' ');
}
const G = (...xs) => xs.map(([id, n]) => ({ exerciseId: id, group: 'g', target: { sets: n }, sets: [] }));

test('슈퍼세트: A → B 쉬지 않고, 휴식 뒤엔 다시 A부터', () => {
  assert.equal(runSS(G(['a', 3], ['b', 3])), 'a b| a b| a b|');
});
test('슈퍼세트: 웜업은 A·B 몰아서 하고 쉰 뒤 A부터', () => {
  assert.equal(runSS(G(['a', 2], ['b', 2]), [0, 1]), 'Wa Wb| a b| a b|');
});
test('슈퍼세트: 세트 수 다르면 끝난 종목은 건너뜀', () => {
  assert.equal(runSS(G(['a', 3], ['b', 2])), 'a b| a b| a|');
  assert.equal(runSS(G(['a', 2], ['b', 3])), 'a b| a b| b|');
});
test('덤벨 무게 조건이 안 맞으면 안 묶음', () => {
  const r = pairUp(L('a', 'b'), (i) => pat[i.exerciseId], (i) => i.sets, () => false);
  assert.ok(r.every((x) => !x.ss));
});

test('정석 짝이 없어도 부위 안 겹치면 붙임 (3분할 날 포함)', () => {
  const p2 = { u: 'side', v: 'push_h', w: 'squat', x: 'calf', y: 'pull_h', z: 'hinge', k: 'core' };
  const R = (xs) => pairUp(L(...xs), (i) => p2[i.exerciseId], (i) => i.sets).map((x) => x.ss);
  assert.deepEqual(R(['v', 'u']), [false, true]); // 가슴 + 측면 어깨
  assert.deepEqual(R(['w', 'x']), [false, true]); // 스쿼트 + 종아리
  assert.deepEqual(R(['y', 'z']), [false, false]); // 당기기 + 데드류는 안 붙임
  assert.deepEqual(R(['z', 'k']), [false, true]); // 코어는 아무 데나
});
