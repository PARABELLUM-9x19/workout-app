import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mealAt, mealProtein } from '../js/nutrition.js';

test('mealAt: 시각으로 끼니', () => {
  assert.equal(mealAt(new Date(2026, 11, 6, 7, 30)), '아침');
  assert.equal(mealAt(new Date(2026, 11, 6, 12, 0)), '점심');
  assert.equal(mealAt(new Date(2026, 11, 6, 19, 0)), '저녁');
});

test('mealProtein: 아침 가볍게, 저녁은 남은 거 전부', () => {
  assert.equal(mealProtein(126, 126, '아침'), 25);
  assert.equal(mealProtein(126, 80, '점심'), 38);
  assert.equal(mealProtein(126, 70, '저녁'), 70);
  assert.equal(mealProtein(126, 10, '아침'), 10);
});
