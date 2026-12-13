import test from 'node:test';
import assert from 'node:assert/strict';
import { toggleGot, addOnSpot, checkout, shopGot, shopLeft, shopPool, shopSuggest, addToShop, shopStorage } from '../js/shopping.js';

let n = 0;
const id = () => `n${++n}`;

test('탭 한 번으로 담음/취소, 끝난 건 안 바뀜', () => {
  const shop = [{ id: 'a', name: '계란', qty: 30, unit: '개' }, { id: 'b', name: '우유', qty: 1, unit: 'L', done: true }];
  toggleGot(shop, 'a');
  assert.equal(shop[0].got, true);
  assert.deepEqual(shopGot(shop).map((x) => x.id), ['a']);
  toggleGot(shop, 'a');
  assert.equal(shop[0].got, undefined);
  assert.equal(toggleGot(shop, 'b'), null);
  assert.equal(shopLeft(shop).length, 1);
});

test('마트에서 바로 추가: 담은 채로, 같은 이름은 기존 걸 담음', () => {
  const shop = [{ id: 'a', name: '두부', qty: 0, unit: '개' }];
  addOnSpot(shop, '두부', 2, '모', id);
  assert.equal(shop.length, 1);
  assert.deepEqual([shop[0].got, shop[0].qty, shop[0].unit], [true, 2, '모']);
  const x = addOnSpot(shop, ' 바나나 ', '', '송이', id);
  assert.deepEqual([x.name, x.qty, x.unit, x.got], ['바나나', 0, '송이', true]);
  assert.equal(addOnSpot(shop, '  ', 1, '개', id), null);
});

test('다 샀어: 고친 값으로 재고에 넣고 완료, 양 없으면 체크만', () => {
  const shop = [
    { id: 'a', name: '닭가슴살', qty: 1, unit: 'kg', got: true },
    { id: 'b', name: '휴지', qty: 0, unit: '개', got: true },
    { id: 'c', name: '양파', qty: 2, unit: '개' },
  ];
  const pantry = [{ id: 'p', name: '닭가슴살', qty: 500, unit: 'g', storage: 'freezer' }];
  const added = checkout(shop, pantry, [
    { id: 'a', name: '닭가슴살', qty: 2, unit: 'kg', exp: '2026-12-30', storage: 'freezer' },
    { id: 'b', name: '휴지', qty: '' },
  ], id);
  assert.deepEqual(added, [{ name: '닭가슴살', unit: 'kg' }]);
  assert.equal(pantry.length, 1);
  assert.equal(pantry[0].qty, 2500);
  assert.equal(pantry[0].exp, '2026-12-30');
  assert.deepEqual(shop.map((x) => [x.done ?? false, x.got ?? false]), [[true, false], [true, false], [false, false]]);
});

test('다 샀어: 새 재료는 고른 보관 위치로', () => {
  const shop = [{ id: 'a', name: '그릭요거트', qty: 1, unit: '개', got: true }];
  const pantry = [];
  checkout(shop, pantry, [{ id: 'a', name: '그릭 요거트 플레인', qty: 3, unit: '개', storage: 'fridge' }], id);
  assert.deepEqual([pantry[0].name, pantry[0].qty, pantry[0].storage], ['그릭 요거트 플레인', 3, 'fridge']);
});

test('살 것 후보: 가진 재료(단위·위치 그대로) → 내 재료 → 전에 산 것, 목록에 있는 건 뺌', () => {
  const state = {
    pantry: [{ id: 'p1', name: '닭가슴살', qty: 2, unit: 'kg', storage: 'freezer' }, { id: 'p2', name: '계란', qty: 1, unit: '개', storage: 'fridge' }],
    myIngr: [{ id: 'm', name: '그릭 요거트', unit: '개' }, { id: 'm2', name: '닭가슴살', unit: 'g' }],
    shop: [{ id: 's1', name: '두부', qty: 1, unit: '모', done: true }, { id: 's2', name: '그릭 요거트', qty: 0, unit: '개' }],
  };
  const pool = shopPool(state);
  assert.deepEqual(pool.find((x) => x.name === '닭가슴살'), { name: '닭가슴살', unit: 'kg', storage: 'freezer', have: true, low: false });
  assert.deepEqual(shopSuggest(state, 'ㄷ').map((x) => x.name), ['두부', '닭가슴살']);
  assert.deepEqual(shopSuggest(state, '').map((x) => x.name), ['계란', '두부']); // 얼마 안 남은 것 → 전에 샀는데 지금 없는 것
  assert.ok(!shopSuggest(state, '요거트').length); // 이미 목록에 있음
});

test('가진 재료 골라 넣으면 그 이름·단위·위치로, 사면 그 재고에 더함', () => {
  const pantry = [{ id: 'p1', name: '닭가슴살', qty: 500, unit: 'g', storage: 'freezer' }];
  const shop = [];
  const x = addToShop(shop, shopPool({ pantry })[0], id);
  assert.deepEqual([x.name, x.unit, x.storage], ['닭가슴살', 'g', 'freezer']);
  assert.equal(addToShop(shop, { name: ' 닭가슴살 ' }, id), null); // 같은 거 두 번 안 들어감
  assert.equal(shopStorage(x, pantry), 'freezer');
  assert.equal(shopStorage({ name: '닭가슴살' }, pantry), 'freezer');
  assert.equal(shopStorage({ name: '바나나' }, pantry), null);
  const y = addToShop(shop, { name: '바나나' }, id, true);
  assert.deepEqual([y.unit, y.got], ['개', true]);
  x.got = true;
  checkout(shop, pantry, [{ id: x.id, name: x.name, qty: 1, unit: 'kg', storage: shopStorage(x, pantry) }], id);
  assert.equal(pantry.length, 1);
  assert.equal(pantry[0].qty, 1500);
});

test('나 탭 장보기 줄: 안 산 것만 세고 앞 3개 이름', async () => {
  const { shopLine } = await import('../js/shopping.js');
  assert.equal(shopLine([]), '살 거 없음 · 눌러서 적기');
  assert.equal(shopLine([{ name: '우유', done: true }]), '살 거 없음 · 눌러서 적기');
  const xs = ['계란', '우유', '두부', '양파'].map((name) => ({ name }));
  assert.equal(shopLine(xs), '살 거 4개 · 계란, 우유, 두부 …');
  assert.equal(shopLine(xs.slice(0, 2)), '살 거 2개 · 계란, 우유');
});
