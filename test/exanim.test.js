import test from 'node:test';
import assert from 'node:assert/strict';
import { exAnimNames, exFrame, exSvg, hasExAnim } from '../js/exanim.js';
import { DEFAULT_EXERCISES } from '../js/config.js';

const names = new Set(DEFAULT_EXERCISES.map((x) => x[0]));

test('종목 그림 이름은 전부 기본 종목에 있는 이름', () => {
  for (const n of exAnimNames()) assert.ok(names.has(n), n);
});

test('덤벨·벤치·롤러·매트로 하는 무게 종목은 전부 그림이 있음', () => {
  const mine = new Set(['덤벨', '벤치', '복근롤러', '매트', '']);
  const miss = DEFAULT_EXERCISES.filter(([n, , needs, kind, pattern]) => kind === 'w' && pattern && needs.split('+').every((x) => mine.has(x)) && !hasExAnim(n)).map((x) => x[0]);
  assert.deepEqual(miss, []);
});

test('종목 그림은 매 순간 그려지고 설명이 있음 (NaN 없음, 화면 밖으로 안 나감)', () => {
  for (const n of exAnimNames()) {
    for (const t of [0, 0.5, 1.3, 2.2, 3.1, 7.7]) {
      const f = exFrame(n, t);
      assert.ok(f.svg.includes('<line') && !f.svg.includes('NaN'), `${n} ${t}초`);
      assert.ok(f.label, `${n} ${t}초 설명`);
      for (const [, v] of f.svg.matchAll(/[xy][12]?="(-?[\d.]+)"/g)) assert.ok(+v > -30 && +v < 310, `${n} ${t}초 좌표 ${v}`);
    }
    assert.ok(exSvg(n).startsWith('<svg'), n);
  }
  assert.equal(exFrame('없는 종목', 0), null);
});
