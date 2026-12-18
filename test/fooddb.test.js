import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoodDb, dbName } from '../js/fooddb.js';

const rows = JSON.parse(readFileSync(new URL('../data/food-db.json', import.meta.url)));

test('성분표 파일: 행 모양과 크기', () => {
  assert.ok(rows.length > 5000);
  assert.ok(readFileSync(new URL('../data/food-db.json', import.meta.url)).length < 600e3);
  for (const [n, s, k, p, c, f] of rows.slice(0, 200)) assert.ok(n && s && k >= 0 && p >= 0 && f >= 0 && (c === null || c >= 0));
});

test('이름 검색: 정확히 같은 이름 먼저, 초성도 됨', () => {
  const hit = searchFoodDb('김밥', 5, rows);
  assert.equal(hit[0][0], '김밥');
  assert.ok(searchFoodDb('ㄱㅂ', 5, rows).length > 0);
  assert.equal(dbName('김밥_김치'), '김밥 · 김치');
});
