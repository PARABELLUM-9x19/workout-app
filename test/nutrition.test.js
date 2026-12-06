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
  assert.equal(mealProtein(126, 100, '간식'), 19);
});

test('applyNote: 끼니 화면에서 적은 건 그 끼니·날짜로 고정', async () => {
  const { applyNote } = await import('../js/nutrition.js');
  const st = { pantry: [{ id: 'a', name: '그릭요거트', qty: 400, unit: 'g' }], meals: [] };
  let n = 0;
  const done = applyNote(st, { pantry: [{ name: '그릭요거트', qty: -100, unit: 'g' }], meals: [{ name: '쉐이크', kcal: 300, p: 35, slot: '간식', date: '2026-12-05' }] }, () => `id${n++}`, { slot: '아침', date: '2026-12-06' });
  assert.equal(st.meals.length, 1);
  assert.equal(st.meals[0].slot, '아침');
  assert.equal(st.meals[0].date, '2026-12-06');
  assert.equal(st.pantry[0].qty, 300);
  assert.equal(done.meals.length, 1);
});

test('mealMenus: 같은 메뉴 이름은 묶고 재료 변형은 최신 순', async () => {
  const { mealMenus } = await import('../js/nutrition.js');
  const r = (text, name, extra = {}) => ({ type: 'note', slot: '아침', status: 'done', text, result: { meals: [{ name }] }, ...extra });
  const menus = mealMenus([
    r('그릭 100, 블루베리 20', '그릭요거트 쉐이크'),
    r('계란 3개', '스크램블'),
    r('그릭 150, 바나나 반개', '그릭요거트  쉐이크'),
    r('그릭 150, 바나나 반개', '그릭요거트 쉐이크'),
    r('메모', 'x', { slot: undefined }),
  ]);
  assert.deepEqual(menus.map((m) => m.name), ['그릭요거트 쉐이크', '스크램블']);
  assert.deepEqual(menus[0].variants, ['그릭 150, 바나나 반개', '그릭 100, 블루베리 20']);
});
