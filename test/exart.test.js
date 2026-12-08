import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ART, MUSCLES, artHtml } from '../js/exart.js';
import { exAnimNames, exPhase } from '../js/exanim.js';
import { muscleMap, muscleNames } from '../js/muscles.js';
import { DEFAULT_EXERCISES } from '../js/config.js';

const names = new Set(DEFAULT_EXERCISES.map((x) => x[0]));
const root = new URL('../', import.meta.url);

test('근육 그림: 기본 종목 이름이고 이완·수축 파일 둘 다 있음', () => {
  for (const [n, [id, start]] of Object.entries(ART)) {
    assert.ok(names.has(n), n);
    assert.ok(['r', 't'].includes(start), n);
    for (const k of ['r', 't']) assert.ok(existsSync(new URL(`img/ex/${id}-${k}.svg`, root)), `${n} ${id}-${k}`);
    assert.match(artHtml(n), new RegExp(`img/ex/${id}-${start}.svg.*img/ex/${id}-`));
  }
});

test('쓰는 근육: 애니메이션·그림 있는 종목은 전부 있고, 지도에 있는 근육 이름만 씀', () => {
  const known = new Set(muscleNames());
  for (const n of [...exAnimNames(), ...Object.keys(ART)]) assert.ok(MUSCLES[n], n);
  for (const [n, [p, s]] of Object.entries(MUSCLES)) {
    assert.ok(names.has(n), n);
    assert.ok(p.length, `${n} 주 근육`);
    for (const m of [...p, ...s]) assert.ok(known.has(m), `${n} ${m}`);
  }
  const svg = muscleMap(['chest'], ['triceps']);
  assert.ok(svg.includes('var(--danger)') && svg.includes('var(--warn)'));
});

test('그림 겹치기 정도는 0~1, 첫 장면은 0이고 한 회 안에 반대 자세(1)까지 감', () => {
  for (const n of exAnimNames()) {
    const v = [0, 0.4, 0.9, 1.5, 2.1, 2.6, 3.3, 9.9].map((t) => exPhase(n, t));
    for (const x of v) assert.ok(x >= 0 && x <= 1, `${n} ${x}`);
    assert.equal(exPhase(n, 0), 0, n);
  }
  assert.ok(Math.max(...[0.5, 1, 1.5, 2, 2.2].map((t) => exPhase('덤벨 벤치프레스', t))) > 0.95);
  assert.ok(exPhase('슈퍼맨', 2) > 0.95);
});

test('새 js 파일이 오프라인 캐시 목록에 있음', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const f of ['js/exanim.js', 'js/exart.js', 'js/muscles.js']) assert.ok(sw.includes(`'${f}'`), f);
});

test('표에 없는 종목은 부위 라벨로 근육 지도', async () => {
  const { musclesOf } = await import('../js/exart.js');
  assert.deepEqual(musclesOf({ name: '내 종목', part: '가슴', pattern: 'push_h' }), [['chest'], ['triceps', 'front_deltoids']]);
  assert.equal(musclesOf({ name: '유산소', part: '유산소', pattern: 'cardio' }), null);
});

test('근육 그림 종목은 히트맵이 있고, 주동 근육 색이 최소 하나 칠해짐', () => {
  for (const n of Object.keys(ART)) {
    const h = artHtml(n);
    assert.ok(h.includes('class="heat fa"') && h.includes('class="heat fb"'), `${n} 히트맵`);
    assert.ok(h.includes('var(--danger)'), `${n} 주동 근육 위치`);
    assert.ok(!h.includes('NaN'), n);
  }
});
