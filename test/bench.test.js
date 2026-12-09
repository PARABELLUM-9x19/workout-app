import test from 'node:test';
import assert from 'node:assert/strict';
import { BENCH_ANGLE, benchLine } from '../js/bench.js';
import { GUIDES } from '../js/guides.js';
const esc = (x) => x;
test('벤치 각도 종목은 모두 가이드에 있음', () => { for (const n of Object.keys(BENCH_ANGLE)) assert.ok(GUIDES[n], n); });
test('구멍 번호 있으면 표시, 없으면 안내, 벤치 종목 아니면 빈 문자열', () => {
  assert.match(benchLine({ benchHole: { '인클라인 덤벨 프레스': 3 } }, '인클라인 덤벨 프레스', esc), /30°.*3번째 구멍/);
  assert.match(benchLine({}, '인클라인 덤벨 컬', esc), /50°.*적어두면/);
  assert.equal(benchLine({}, '맨몸 스쿼트', esc), '');
});
