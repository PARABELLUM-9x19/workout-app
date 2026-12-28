import test from 'node:test';
import assert from 'node:assert/strict';
import { dayTotals, mealWater, brothFactor, applyNote, editMeal } from '../js/nutrition.js';

test('국물 절반이면 국물 몫만 줄어든다', () => {
  const m = { name: '뼈해장국', kcal: 850, p: 40, c: 60, f: 30, water: 650, qty: 1, broth: 0.6, brothEaten: 0.5 };
  assert.equal(brothFactor(m), 0.7);
  assert.equal(Math.round(mealWater(m)), 455);
  assert.deepEqual(dayTotals([m]), { kcal: 769, p: 40, c: 60, f: 21 }); // 단백질·탄수는 국물을 남겨도 그대로
});
test('국물 칩 없는 옛 기록과 일반 음식은 그대로', () => {
  assert.equal(brothFactor({ name: '뼈해장국', kcal: 850 }), 1);
  assert.equal(brothFactor({ name: '닭가슴살', broth: undefined, brothEaten: 0 }), 1);
});
test('말로 적은 국물 음식은 기본 절반, 나중에 편집 가능', () => {
  const st = { meals: [], pantry: [] };
  applyNote(st, { meals: [{ name: '뼈해장국', kcal: 850, water: 650 }] }, () => 'a', {}, '2026-12-09');
  assert.equal(st.meals[0].brothEaten, 0.5);
  editMeal(st, 'a', { brothEaten: 0 });
  assert.equal(st.meals[0].brothEaten, 0);
  assert.equal(brothFactor(st.meals[0]), 0.4);
  applyNote(st, { meals: [{ name: '닭가슴살', kcal: 200 }] }, () => 'b', {}, '2026-12-09');
  assert.equal(st.meals[1].brothEaten, undefined);
});

test('uses가 일부 재료만이면(달걀만) AI 숫자를 유지, 전부면 재료표로 계산', () => {
  const st = { meals: [], pantry: [] };
  applyNote(st, { meals: [{ name: '라면', kcal: 1120, c: 160, uses: [{ name: '달걀', qty: 3, unit: '개' }] }] }, () => 'x', {}, '2026-12-15');
  assert.equal(st.meals[0].kcal, 1120);
  applyNote(st, { meals: [{ name: '라면', kcal: 1000, uses: [{ name: '라면', qty: 2, unit: '봉' }, { name: '달걀', qty: 3, unit: '개' }] }] }, () => 'y', {}, '2026-12-15');
  assert.ok(st.meals[1].kcal > 900 && st.meals[1].uses);
});
