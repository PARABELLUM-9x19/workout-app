import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapView, restoreView } from '../js/keepview.js';

// 가짜 화면: [태그, 글자, 위치(top), 펼침]
const el = ([tagName, text, top, open]) => ({ tagName, open, dataset: {}, textContent: text, querySelector: () => null, getBoundingClientRect: () => ({ top, bottom: top + 50 }) });
const page = (rows) => { const els = rows.map(el); return { els, querySelectorAll: () => els }; };

test('다시 그려도 펼친 목록 유지 (개수 바뀌어도 같은 목록)', () => {
  const before = page([['H3', '레시피 가져오기', -300], ['DETAILS', '못 가져온 링크 2개', -200, true], ['DETAILS', '직접 입력해서 레시피 추가', 400, false]]);
  const after = page([['H3', '레시피 가져오기', -300], ['DETAILS', '못 가져온 링크 3개', -200, false], ['DETAILS', '직접 입력해서 레시피 추가', 400, false]]);
  restoreView(after, snapView(before));
  assert.equal(after.els[1].open, true);
  assert.equal(after.els[2].open, false);
});

test('위에 내용이 늘어도 보던 덩어리가 같은 높이에 오게 스크롤', () => {
  const before = page([['SECTION', '레시피 A', -500], ['H3', '레시피 가져오기', 20]]);
  const after = page([['SECTION', '레시피 A', -500], ['SECTION', '레시피 B', -300], ['H3', '레시피 가져오기', 140]]);
  assert.equal(restoreView(after, snapView(before)), 120);
});

test('같은 덩어리를 못 찾으면 스크롤 안 함', () => {
  const before = page([['H3', '오늘', 10]]);
  assert.equal(restoreView(page([['H3', '다른 화면', 10]]), snapView(before)), 0);
});
