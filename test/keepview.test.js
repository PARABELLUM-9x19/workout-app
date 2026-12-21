import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapView, restoreView, sameView } from '../js/keepview.js';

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

// 가짜 DOM 노드: 비교용 key와 입력칸 목록
const node = (key) => ({ isEqualNode: (o) => o.key === key, key });
const root = (keys, fields = []) => ({ childNodes: keys.map(node), querySelectorAll: () => fields });

test('똑같은 화면이면 다시 안 그림', () => {
  assert.equal(sameView(root(['a', 'b']), root(['a', 'b'])), true);
});

test('내용이 바뀌었거나 개수가 다르면 다시 그림', () => {
  assert.equal(sameView(root(['a', 'b']), root(['a', 'c'])), false);
  assert.equal(sameView(root(['a', 'b']), root(['a'])), false);
});

test('입력칸에 적다 만 게 있으면 다시 그림 (예전처럼 비움)', () => {
  const typed = { tagName: 'INPUT', type: 'search', value: '양파', defaultValue: '' };
  const clean = { tagName: 'INPUT', type: 'search', value: '', defaultValue: '' };
  assert.equal(sameView(root(['a'], [typed]), root(['a'])), false);
  assert.equal(sameView(root(['a'], [clean]), root(['a'])), true);
  const box = { tagName: 'INPUT', type: 'checkbox', checked: true, defaultChecked: false };
  assert.equal(sameView(root(['a'], [box]), root(['a'])), false);
  const sel = { tagName: 'SELECT', options: [{ selected: false, defaultSelected: true }, { selected: true, defaultSelected: false }] };
  assert.equal(sameView(root(['a'], [sel]), root(['a'])), false);
});

test('적다 만 입력칸은 다시 그려도 값 유지', () => {
  const inp = (name, value, defaultValue) => ({ name, type: 'text', tagName: 'INPUT', value, defaultValue, focus() {}, setSelectionRange() {} });
  const old = inp('qty_1', '300', ''), fresh = inp('qty_1', '', '');
  restoreView({ querySelectorAll: (s) => (s.includes('input[name]') ? [fresh] : []) }, snapView({ querySelectorAll: (s) => (s.includes('input[name]') ? [old] : []) }));
  assert.equal(fresh.value, '300');
});
