import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findIngr, item, totals, recipeItems, mineItems, labelIngr, searchIngr, chosung, searchRecipes, stepOf, deductPantry, scaleQty, scaleUses, convertUnit, unitGuess } from '../js/ingredients.js';

test('findIngr: 구체적인 이름 먼저, 별칭', () => {
  assert.equal(findIngr('계란 흰자').name, '달걀 흰자');
  assert.equal(findIngr('계란').name, '달걀');
  assert.equal(findIngr('닭가슴살 소시지').name, '닭가슴살 소시지');
  assert.equal(findIngr('냉동 닭가슴살').name, '닭가슴살');
  assert.equal(findIngr('알 수 없는 것'), null);
});

test('item·totals: 양에 비례', () => {
  const a = item('닭가슴살', 100, 'g'), b = item('달걀', 2, '개');
  assert.equal(totals([a]).p, 23);
  assert.equal(totals([b]).kcal, 145);
  a.qty = 200;
  assert.equal(totals([a, b]).p, 58.4);
  assert.equal(stepOf('g'), 10);
  assert.equal(stepOf('개'), 0.5);
});

test('recipeItems: 처음 열면 레시피 합계 그대로, 모르는 재료는 남는 걸 나눠 가짐', () => {
  const r = { kcal: 500, p: 40, c: 30, f: 20, uses: [{ name: '닭가슴살', qty: 100, unit: 'g' }, { name: '비밀소스', qty: 30, unit: 'g' }, { name: '후추', qty: 0, unit: '' }] };
  const items = recipeItems(r);
  const t = totals(items);
  assert.equal(t.kcal, 500); assert.equal(t.p, 40); assert.equal(t.f, 20);
  assert.ok(items[1].est);
  items[0].qty = 200; // 닭가슴살 두 배 → 23g 더
  assert.equal(totals(items).p, 63);
  items[1].qty = 0; // 소스 빼기
  assert.equal(totals(items).p, 46);
});

test('recipeItems: 모르는 재료 없으면 표 값을 레시피 합계에 맞춤', () => {
  const r = { kcal: 300, p: 30, c: 0, f: 5, uses: [{ name: '닭가슴살', qty: 100, unit: 'g' }, { name: '달걀', qty: 1, unit: '개' }] };
  assert.deepEqual(Object.values(totals(recipeItems(r))).slice(0, 2), [300, 30]);
});

test('mineItems: 원본 재료는 원본 영양, 새 재료는 표', () => {
  const r = { kcal: 500, p: 40, c: 30, f: 20, uses: [{ name: '닭가슴살', qty: 100, unit: 'g' }, { name: '비밀소스', qty: 30, unit: 'g' }] };
  const it = mineItems(r, [{ name: '비밀소스', qty: 15, unit: 'g' }, { name: '두부', qty: 300, unit: 'g' }]);
  assert.equal(it.length, 2);
  assert.ok(it[0].est);
  assert.equal(Math.round(it[1].per.p * it[1].qty), 27);
});

test('labelIngr: 라벨 값 → 단위당 영양, 내 재료가 표보다 먼저', () => {
  const bar = labelIngr({ name: '프로틴바', base: 1, unit: '개', kcal: 200, p: 20, c: 22, f: 7 });
  assert.equal(item('프로틴바', 2, '개', [bar]).per.kcal * 2, 400);
  const yog = labelIngr({ name: '그릭요거트', base: 100, unit: 'g', kcal: 60, p: 10, c: 4, f: 0 });
  assert.equal(totals([item('그릭요거트', 200, 'g', [yog])]).p, 20);
  assert.equal(searchIngr('그릭', [], [yog])[0].mine, true);
});

test('searchIngr: 재고 먼저, 초성도', () => {
  const pantry = [{ name: '두부', qty: 1, unit: '모' }];
  const r = searchIngr('두부', pantry);
  assert.equal(r[0].pantry, true);
  assert.ok(!r.slice(1).some((x) => x.name === '두부'));
  assert.ok(searchIngr('ㄷㄱㅅㅅ').some((x) => x.name === '닭가슴살'));
});

test('searchRecipes: 초성·여러 재료·즐겨찾기·재고 순', () => {
  assert.equal(chosung('닭가슴살'), 'ㄷㄱㅅㅅ');
  const book = [
    { title: '두부 스테이크', uses: [{ name: '두부', qty: 300, unit: 'g' }, { name: '계란', qty: 1, unit: '개' }] },
    { title: '닭가슴살 볶음', uses: [{ name: '닭가슴살', qty: 100, unit: 'g' }, { name: '양파', qty: 1, unit: '개' }] },
    { title: '계란 두부 부침', fav: true, uses: [{ name: '두부', qty: 150, unit: 'g' }, { name: '계란', qty: 2, unit: '개' }] },
    { title: '계란말이', uses: [{ name: '계란', qty: 3, unit: '개' }] },
  ];
  assert.deepEqual(searchRecipes(book, 'ㄷㄱㅅㅅ').map((x) => x.i), [1]);
  assert.deepEqual(searchRecipes(book, '계란 두부').map((x) => x.i), [2, 0, 3]);
  assert.deepEqual(searchRecipes(book, '계란', [{ name: '계란', qty: 10, unit: '개' }]).map((x) => x.i), [2, 3, 0]);
});

test('deductPantry: 같은 재료(계란=달걀), 단위 달라도 무게로', () => {
  const pantry = [{ name: '두부', qty: 1, unit: '모' }, { name: '달걀', qty: 10, unit: '개' }, { name: '우유', qty: 1, unit: 'L' }];
  const got = deductPantry(pantry, [{ name: '두부', qty: 150, unit: 'g' }, { name: '계란', qty: 2, unit: '개' }, { name: '우유', qty: 1000, unit: 'ml' }, { name: '소금', qty: 0, unit: '' }]);
  assert.deepEqual(got, ['두부', '달걀', '우유']);
  assert.equal(pantry[0].qty, 0.5);
  assert.equal(pantry[1].qty, 8);
  assert.equal(pantry.length, 2);
  assert.equal(searchIngr('닭')[0].name, '닭가슴살');
});

test('recipeItems: 표 재료만으로 넘치면 줄여서 레시피 합계에 맞춤', () => {
  const r = { kcal: 200, p: 10, c: 5, f: 10, uses: [{ name: '두부', qty: 200, unit: 'g' }, { name: '달걀', qty: 2, unit: '개' }, { name: '비밀소스', qty: 20, unit: 'g' }] };
  assert.equal(totals(recipeItems(r)).kcal, 200);
});

test('scaleQty/scaleUses: 인분 바꾸면 개수는 0.5 단위, g은 정수', () => {
  assert.deepEqual(scaleUses([{ name: '사과', qty: 1, unit: '개' }, { name: '계란', qty: 1, unit: '개' }, { name: '오트밀', qty: 30, unit: 'g' }], 2).map((u) => u.qty), [2, 2, 60]);
  assert.equal(scaleQty(1, '개', 0.5), 0.5);
  assert.equal(scaleQty(1, '개', 1.5), 1.5);
  assert.equal(scaleQty(3, '개', 0.5), 1.5);
  assert.equal(scaleQty(0.3, '큰술', 1), 0.3); // 1인분은 그대로
  assert.equal(scaleQty(35, 'g', 1.5), 53);
  assert.deepEqual(scaleUses(['소금'], 2), ['소금']);
});

test('convertUnit: 단위 바꾸면 양(무게)·칼로리 유지, 스푼 환산은 표 우선', () => {
  const x = item('설탕', 12, 'g');
  const y = convertUnit(x, '큰술');
  assert.equal(y.qty, 1); // 설탕 큰술 12g
  assert.equal(Math.round(y.per.kcal * y.qty), Math.round(x.per.kcal * x.qty));
  assert.equal(unitGuess('설탕', '큰술'), false);
  assert.equal(unitGuess('전분가루', '작은술'), true);
  assert.equal(convertUnit(item('계란', 0, 'g'), '개').qty, 0);
});

test('recipeItems: 양 없는 재료는 맞는 단위로 (계란 0g → 0개)', () => {
  const rows = recipeItems({ kcal: 130, uses: [{ name: '사과', qty: 1, unit: '개' }, { name: '계란', qty: 0, unit: 'g' }, { name: '설탕', qty: 0, unit: 'g' }] });
  assert.deepEqual(rows.map((x) => x.unit), ['개', '개', 'g']);
});

test('recipeItems: 양 비어 있던 표 재료는 레시피 합계 맞추기에 안 끌려감', () => {
  const rows = recipeItems({ kcal: 130, p: 3.5, uses: [{ name: '사과', qty: 1, unit: '개' }, { name: '계란', qty: 0, unit: 'g' }] });
  assert.equal(Math.round(rows[1].per.p * 10) / 10, 6.2); // 계란 1개 표 값
});
