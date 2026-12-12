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

test('recipeItems: 모르는 재료 없으면 표 값 그대로 (레시피 합계에 안 맞춤)', () => {
  const r = { kcal: 300, p: 30, c: 0, f: 5, uses: [{ name: '닭가슴살', qty: 100, unit: 'g' }, { name: '달걀', qty: 1, unit: '개' }] };
  assert.deepEqual(Object.values(totals(recipeItems(r))).slice(0, 2), [182, 29.2]);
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
  const chick = searchIngr('닭').map((x) => x.name);
  assert.ok(chick.includes('닭가슴살') && chick.includes('닭다리살') && chick.includes('닭날개'));
});

test('recipeItems: 표 재료만으로 넘치면 줄이지 않고 표 값 그대로', () => {
  const r = { kcal: 200, p: 10, c: 5, f: 10, uses: [{ name: '두부', qty: 200, unit: 'g' }, { name: '달걀', qty: 2, unit: '개' }, { name: '비밀소스', qty: 20, unit: 'g' }] };
  assert.equal(totals(recipeItems(r)).kcal, 313);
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

test('cookable: 양념 빼고, 바로 만들 수 있는 것 → 고른 재료 많이 쓰는 것 순, 부족한 재료', async () => {
  const { cookable, isStaple, sameIngr, bookIngrs } = await import('../js/ingredients.js');
  assert.ok(isStaple('진간장') && isStaple('저당 굴소스') && isStaple('물') && !isStaple('물만두') && !isStaple('대파'));
  assert.ok(sameIngr('계란', '삶은 달걀') && sameIngr('다진마늘', '마늘') && !sameIngr('밥', '현미밥'));
  const book = [
    { title: 'A', p: 10, uses: [{ name: '계란', qty: 2, unit: '개' }, { name: '양파', qty: 0, unit: '' }, { name: '소금', qty: 0, unit: '' }] },
    { title: 'B', p: 30, uses: [{ name: '닭다리살', qty: 200, unit: 'g' }, { name: '양파', qty: 0, unit: '' }] },
    { title: 'C', p: 5, uses: [{ name: '삶은 달걀', qty: 1, unit: '개' }, { name: '간장', qty: 1, unit: '큰술' }] },
    { title: '링크', linkOnly: true },
    { title: 'D', uses: [{ name: '두부', qty: 1, unit: '모' }] },
    { title: 'E', p: 50, uses: [{ name: '양파', qty: 1, unit: '개' }] },
  ];
  const out = cookable(book, ['달걀', '양파'], ['양파']);
  assert.deepEqual(out.map((x) => x.r.title), ['A', 'E', 'C', 'B']); // E·C 1개씩: 급한 양파 쓰는 E 먼저 // A·C 부족 0 (A가 고른 재료 2개) → B 부족 1
  assert.equal(out[3].miss[0].name, '닭다리살');
  assert.equal(out[0].total, 2); // 소금은 개수에서 빠짐
  assert.deepEqual(cookable(book, []), []);
  assert.deepEqual(bookIngrs(book, 2), ['양파', '계란']);
});

test('searchIngr: 냉동·생 같은 앞말 빼고 다시 찾음', () => {
  assert.equal(searchIngr('냉동블루베리')[0].name, '블루베리');
  assert.equal(searchIngr('얼음')[0].name, '물');
  assert.equal(searchIngr('없는재료xyz').length, 0);
});

test('운동 재료 추가: 겹치는 이름이 기존 재료를 가리지 않음', () => {
  for (const [a, b] of [['땅콩버터', '땅콩버터'], ['닭가슴살 소시지', '닭가슴살 소시지'], ['냉동블루베리', '블루베리'], ['프로틴 파우더', '프로틴 파우더'], ['달걀 흰자', '달걀 흰자'], ['고구마', '고구마'], ['저지방 우유', '저지방 우유'], ['아몬드 우유', '아몬드 우유'], ['크림치즈', '크림치즈']]) assert.equal(findIngr(a)?.name, b, a);
});

import { stillMissing as _sm, sameIngr as _same } from '../js/ingredients.js';
test('없는 재료: 보관 위치 무관·양념·동의어는 빼고, 소스는 생재료로 안 침', () => {
  const pantry = [{ name: '햇반', qty: 2, unit: '개', storage: 'room' }, { name: '참기름', qty: 450, unit: 'ml' }, { name: '굴소스', qty: 60, unit: 'ml', storage: 'room' }, { name: '청정원 토마토 스파게티소스', qty: 550, unit: 'g' }, { name: '파프리카 시즈닝', qty: 1, unit: '개' }, { name: '파래김자반', qty: 1, unit: 'g' }, { name: '냉동 닭', qty: 1, unit: 'kg', storage: 'freezer' }];
  const miss = [{ name: '밥', qty: 210, unit: 'g' }, { name: '대파', qty: 0.3, unit: '대' }, { name: '참기름', qty: 0.5, unit: '스푼' }, { name: '토마토', qty: 1, unit: '개' }, { name: '굴소스', qty: 0.5, unit: '스푼' }, { name: '식용유', qty: 1, unit: '스푼' }];
  assert.deepEqual(_sm(miss, pantry).map((x) => x.name), ['대파', '토마토']);
  assert.equal(_same('다진마늘', '마늘'), true);
});

import { deductPantry as _dp } from '../js/ingredients.js';
test('재료 차감: 냉장·냉동에 나뉜 같은 재료는 이어서 뺌', () => {
  const p = [{ name: '달걀', qty: 6, unit: '개' }, { name: '달걀', qty: 4, unit: '개', storage: 'freezer' }];
  _dp(p, [{ name: '계란', qty: 8, unit: '개' }]);
  assert.deepEqual(p.map((x) => x.qty), [2]);
});

test('올리고당 = 알룰로스 같은 재료, 꿀·설탕과는 다름', () => {
  assert.ok(_same('올리고당', '알룰로스') && _same('알룰로스', '올리고당') && _same('알룰로스가루', '올리고당'));
  assert.ok(!_same('올리고당', '설탕') && !_same('올리고당', '꿀'));
});

test('recipeItems: servings 2인 레시피는 재료 통째 양을 1인분으로 나눔', () => {
  const r = { kcal: 680, p: 40, c: 38, f: 36, servings: 2, uses: [{ name: '닭다리살', qty: 500, unit: 'g' }, { name: '마요네즈', qty: 5, unit: '큰술' }] };
  const rows = recipeItems(r);
  assert.equal(rows[0].qty, 250);
  assert.equal(Math.round(rows[0].per.kcal * rows[0].qty), 313); // 닭다리살 250g = 125*2.5, 레시피 합계로 안 깎임
});

test('swapItem: 냉장고 재료로 바꾸면 이름·영양이 그 재료 기준, 양·단위는 그대로', async () => {
  const { swapItem } = await import('../js/ingredients.js');
  const old = item('초코맛 단백질 쉐이크 가루', 35, 'g'); // 표에 없음 → 영양 모름
  const y = swapItem(old, '닭가슴살', []);
  assert.equal(y.name, '닭가슴살');
  assert.equal(y.qty, 35); assert.equal(y.unit, 'g');
  assert.equal(totals([y]).kcal, Math.round(109 * 0.35));
  assert.equal(y.from, '초코맛 단백질 쉐이크 가루');
});

test('swapItem: 새 재료 영양 모르면 원래 영양을 추정으로 유지, 내 라벨 재료는 그 단위로 환산', async () => {
  const { swapItem } = await import('../js/ingredients.js');
  const old = { name: '레시피 가루', qty: 30, unit: 'g', per: { kcal: 4, p: 0.8, c: 0, f: 0, w: 0 } };
  const y = swapItem(old, '이상한이름xyz', []);
  assert.equal(y.est, true); assert.equal(totals([y]).kcal, 120);
  const mine = [labelIngr({ name: '내 프로틴', base: 1, unit: '스쿱', kcal: 120, p: 24 })];
  const z = swapItem({ name: '프로틴 파우더', qty: 30, unit: 'g', per: null }, '내 프로틴', mine);
  assert.equal(z.unit, '스쿱'); assert.equal(z.qty, 1); assert.equal(totals([z]).kcal, 120);
});

test('rankPantry: 이름 겹치는 순, 검색어 비면 전부', async () => {
  const { rankPantry } = await import('../js/ingredients.js');
  const pantry = [{ name: '양파' }, { name: '마이프로틴 초코' }, { name: '두부' }];
  assert.equal(rankPantry(pantry, '초코맛 프로틴 파우더')[0].x.name, '마이프로틴 초코');
  assert.equal(rankPantry(pantry, '').length, 3);
});

test('searchPantry: 쳐야 뜸, 단어 모두 포함·초성 OK, 앞에서 맞는 것 먼저', async () => {
  const { searchPantry } = await import('../js/ingredients.js');
  const pantry = [{ name: '냉동 블루베리' }, { name: '마이프로틴 초코' }, { name: '프로틴 바' }, { name: '양파' }];
  assert.deepEqual(searchPantry(pantry, ''), []);
  assert.deepEqual(searchPantry(pantry, '프로틴').map((x) => x.name), ['프로틴 바', '마이프로틴 초코']);
  assert.deepEqual(searchPantry(pantry, 'ㅍㄹㅌ').map((x) => x.name), ['프로틴 바', '마이프로틴 초코']);
  assert.deepEqual(searchPantry(pantry, '프로틴 초코').map((x) => x.name), ['마이프로틴 초코']);
  assert.deepEqual(searchPantry(pantry, '바나나'), []);
});

test('대분류: 이름으로 추측, 그릭요거트 ≠ 요거트, 맛 들어간 건 안 묶음, 직접 고른 값 우선', async () => {
  const { guessCat, catOf, pantryMatch } = await import('../js/ingredients.js');
  assert.equal(guessCat('피코크 에이클래스 우유'), '우유');
  assert.equal(guessCat('매일 바이오 요거트'), '요거트');
  assert.equal(guessCat('피코크 에이클래스 그릭 요거트'), '그릭요거트');
  assert.equal(guessCat('아몬드우유'), '아몬드 우유');
  assert.equal(guessCat('바나나우유'), '');
  assert.equal(guessCat('블루베리 그릭요거트'), '');
  assert.equal(guessCat('비요뜨'), '');
  assert.equal(catOf({ name: '비요뜨', cat: '요거트' }), '요거트');
  assert.equal(catOf({ name: '매일 바이오 요거트', cat: '' }), '');
  const milk = { name: '피코크 에이클래스 우유' }, almond = { name: '아몬드우유' }, greek = { name: '피코크 그릭 요거트' }, yog = { name: '매일 바이오 요거트' };
  assert.ok(pantryMatch(milk, '우유'));
  assert.ok(!pantryMatch(almond, '우유'));
  assert.ok(pantryMatch(yog, '요거트') && !pantryMatch(yog, '그릭요거트'));
  assert.ok(pantryMatch(greek, '그릭 요거트') && !pantryMatch(greek, '요거트'));
  assert.ok(!pantryMatch({ ...yog, cat: '' }, '요거트'));
});

test('대분류: 레시피 요거트 → 요거트 묶음에서 기한 빠른 것부터, 그릭은 안 건드림', () => {
  const pantry = [{ id: 1, name: '매일 바이오 요거트', qty: 400, unit: 'g', exp: '2026-12-20' }, { id: 2, name: '비요뜨', qty: 2, unit: '개', cat: '요거트', exp: '2026-12-15' }, { id: 3, name: '피코크 그릭 요거트', qty: 300, unit: 'g', exp: '2026-12-01' }];
  const log = [];
  deductPantry(pantry, [{ name: '요거트', qty: 150, unit: 'g' }], log);
  assert.deepEqual(log.map((x) => [x.name, x.qty]), [['비요뜨', 2], ['매일 바이오 요거트', 50]]);
  assert.deepEqual(pantry.map((x) => [x.name, x.qty]), [['매일 바이오 요거트', 350], ['피코크 그릭 요거트', 300]]);
});

test('대분류 묶음: 2개 이상만 한 칸, 가장 급한 기한', async () => {
  const { groupByCat } = await import('../js/ingredients.js');
  const xs = [{ x: { name: '매일 바이오 요거트' }, d: 5 }, { x: { name: '피코크 그릭 요거트' }, d: 1 }, { x: { name: '비요뜨', cat: '요거트' }, d: 2 }, { x: { name: '피코크 에이클래스 우유' }, d: null }];
  const g = groupByCat(xs);
  assert.equal(g.length, 3);
  assert.equal(g[0].cat, '요거트');
  assert.equal(g[0].items.length, 2);
  assert.equal(g[0].d, 2);
  assert.equal(g[1].x.name, '피코크 그릭 요거트');
  assert.equal(g[2].cat, undefined);
});

test('stockItems: 영양은 실제로 빠질 제품 기준, 모자란 만큼은 원래 줄', async () => {
  const { stockItems } = await import('../js/ingredients.js');
  const pantry = [{ id: 1, name: '매일 바이오 요거트', qty: 400, unit: 'g', exp: '2026-12-20' }, { id: 2, name: '비요뜨', qty: 2, unit: '개', cat: '요거트', exp: '2026-12-15' }];
  const mine = [{ name: '비요뜨', unit: '개', per1: { kcal: 140, p: 4, c: 20, f: 5, w: 60 } }];
  const [y] = stockItems([item('요거트', 150, 'g')], pantry, mine);
  assert.equal(Math.round(y.per.kcal * y.qty), 280 + 33); // 비요뜨 2개 + 요거트 50g(65kcal/100g)
  assert.equal(pantry[1].qty, 2); // 원본 재고는 안 건드림
  const [z] = stockItems([item('요거트', 150, 'g')], [], mine);
  assert.equal(Math.round(z.per.kcal * z.qty), 98); // 냉장고에 없으면 그대로
});

test('searchNames: 검색해서 고르는 창 공용, 이름 꺼내는 함수 지정', async () => {
  const { searchNames } = await import('../js/ingredients.js');
  const ex = [{ name: '바벨 벤치프레스' }, { name: '덤벨 벤치프레스' }, { name: '벤치 딥스' }, { name: '스쿼트' }];
  assert.deepEqual(searchNames(ex, ''), []);
  assert.deepEqual(searchNames(ex, '벤치').map((x) => x.name), ['벤치 딥스', '덤벨 벤치프레스', '바벨 벤치프레스']);
  assert.deepEqual(searchNames(ex, 'ㅅㅋㅌ').map((x) => x.name), ['스쿼트']);
  assert.deepEqual(searchNames(['요거트', '그릭요거트', '우유'], 'ㅇㄱㅌ', (c) => c), ['요거트', '그릭요거트']);
});

test('swapCandidates: 냉장·냉동·실온 다 찾고, 지금 줄과 같은 이름은 same으로 따로', async () => {
  const { swapCandidates } = await import('../js/ingredients.js');
  const pantry = [{ name: '냉동 바나나', storage: 'freezer' }, { name: '바나나칩', storage: 'room' }, { name: '바나나 우유', storage: 'fridge' }];
  const r = swapCandidates(pantry, '바나나', '냉동 바나나');
  assert.deepEqual(r.rows.map((x) => x.name).sort(), ['바나나 우유', '바나나칩']);
  assert.deepEqual(r.same.map((x) => x.storage), ['freezer']);
  assert.deepEqual(swapCandidates(pantry.slice(0, 1), '바나나', '냉동 바나나').rows, []);
});
