import test from 'node:test';
import assert from 'node:assert/strict';
import { dbCount, dumbbellSvg } from '../js/dumbbell.js';
import { DEFAULT_EXERCISES, SINGLE_DUMBBELL } from '../js/config.js';

test('한 개/한 쌍 구분', () => {
  assert.equal(dbCount({ name: '고블릿 스쿼트' }), 1);
  assert.equal(dbCount({ name: '덤벨컬' }), 2);
  assert.equal(dbCount({ name: '내 종목', dbCount: 1 }), 1);
});

test('한 개 종목 이름이 기본 종목에 다 있음', () => {
  const names = new Set(DEFAULT_EXERCISES.map((t) => t[0]));
  for (const n of SINGLE_DUMBBELL) assert.ok(names.has(n), n);
});

test('한 쌍이면 덤벨 두 개 그림', () => {
  const opt = { w: 5, side: [{ w: 1, n: 1 }] };
  const one = dumbbellSvg(opt, 48, 1), two = dumbbellSvg(opt, 48, 2);
  assert.match(two, /height="96"/);
  assert.equal((two.match(/fill="#4B5563"/g) || []).length, 2);
  assert.equal((one.match(/fill="#4B5563"/g) || []).length, 1);
});

test('체스트 서포티드 로우 → 인클라인 원암 덤벨로우 이름 변경', async () => {
  const { migrate } = await import('../js/db.js');
  const s = migrate({ version: 6, exercises: [{ id: 'x1', name: '체스트 서포티드 로우', part: '등', needs: [], kind: 'w' }], routines: [], workouts: [], settings: {} });
  assert.equal(s.exercises.filter((e) => e.name === '인클라인 원암 덤벨로우').length, 1);
  assert.equal(s.exercises.find((e) => e.name === '인클라인 원암 덤벨로우').id, 'x1');
  assert.ok(SINGLE_DUMBBELL.has('인클라인 원암 덤벨로우'));
});
