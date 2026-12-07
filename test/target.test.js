import { test } from 'node:test';
import assert from 'node:assert/strict';
import { targetOf, targetTags, countNote } from '../js/target.js';

test('풀오버는 가슴·등 둘 다 주동', () => {
  const t = targetOf({ name: '덤벨 풀오버', part: '등', pattern: 'pull_v' });
  assert.deepEqual(t.filter((x) => x.main).map((x) => x.m).sort(), ['가슴', '등']);
});

test('힙 쓰러스트는 둔근 주동, 햄스트링 보조(하체 색)', () => {
  const t = targetOf({ name: '덤벨 힙 쓰러스트', part: '하체', pattern: 'glute' });
  assert.deepEqual(t, [{ m: '둔근', part: '하체', main: true }, { m: '햄스트링', part: '하체', main: false }]);
  assert.match(targetTags({ name: '덤벨 힙 쓰러스트', part: '하체', pattern: 'glute' }), /class="main".*둔근.*class="sub".*햄스트링/);
});

test('횟수 세는 법: 편측은 다리당, 트위스트는 좌우 왕복 1회, 일반 종목은 없음', () => {
  assert.match(countNote({ name: '덤벨 스텝업', kind: 'w' }), /다리당/);
  assert.match(countNote({ name: '벤치 원암 덤벨로우', kind: 'w' }), /팔당/);
  assert.equal(countNote({ name: '덤벨 러시안 트위스트', kind: 'w' }), '좌우 한 번씩 = 1회');
  assert.equal(countNote({ name: '인클라인 덤벨 프레스', kind: 'w' }), '');
});
