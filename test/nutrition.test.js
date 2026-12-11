import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mealAt, mealProtein, swapText, changeStock, expDays, expiringSoon, applyNote } from '../js/nutrition.js';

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

test('applyNote: 22시 뒤 보낸 간식이 다음날 아침 처리돼도 보낸 날로 (AI가 날짜 빠뜨려도)', () => {
  const st = { pantry: [], meals: [] };
  let n = 0;
  applyNote(st, { meals: [{ name: '라면', kcal: 500, p: 10, slot: '간식' }] }, () => `id${n++}`, {}, '2026-12-06');
  assert.equal(st.meals[0].date, '2026-12-06');
  // AI가 날짜를 주면 그 날짜 ("어제 저녁에…")
  applyNote(st, { meals: [{ name: '치킨', kcal: 900, p: 50, slot: '저녁', date: '2026-12-05' }] }, () => `id${n++}`, {}, '2026-12-06');
  assert.equal(st.meals[1].date, '2026-12-05');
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

test('swapText: 대체 재료와 칼로리·단백질 변화', () => {
  assert.equal(swapText({ from: '닭가슴살 100g', to: '두부 150g', kcal: -40, p: -9 }), '닭가슴살 100g → 두부 150g (−40kcal · 단백질 −9g)');
  assert.equal(swapText({ from: '우유', to: '두유', kcal: 10, p: 0 }), '우유 → 두유 (+10kcal · 단백질 ±0g)');
  assert.equal(swapText({ from: '파', to: '양파' }), '파 → 양파');
});

test('소비기한: 넣을 때 기록, 더 넣으면 이른 기한 유지, 소비해도 기한 그대로', () => {
  let n = 0; const id = () => `i${n++}`;
  const p = [];
  changeStock(p, '우유', 1, 'L', id, '2026-12-10');
  changeStock(p, '우유', 1, 'L', id, '2026-12-08');
  changeStock(p, '우유', 1, 'L', id, '2026-12-20');
  assert.equal(p[0].exp, '2026-12-08');
  changeStock(p, '우유', -0.5, 'L', id);
  assert.deepEqual(p, [{ id: 'i0', name: '우유', qty: 2.5, unit: 'L', storage: 'fridge', exp: '2026-12-08' }]);
  changeStock(p, '계란', 10, '개', id);
  assert.equal('exp' in p[1], false);
  // 말로 적기 "계란 이제 5개 남음" → −5, 기한은 건드리지 않음
  const st = { pantry: [{ id: 'e', name: '계란', qty: 10, unit: '개', exp: '2026-12-15' }] };
  applyNote(st, { pantry: [{ name: '계란', qty: -5, unit: '개' }, { name: '두부', qty: 1, unit: '모', exp: '2026-12-09' }] }, id);
  assert.deepEqual(st.pantry.map((x) => [x.name, x.qty, x.exp]), [['계란', 5, '2026-12-15'], ['두부', 1, '2026-12-09']]);
});

test('expiringSoon: 오늘~3일, 지난 건 빼고 급한 순', () => {
  assert.equal(expDays('2026-12-09', '2026-12-06'), 3);
  assert.equal(expDays(undefined, '2026-12-06'), null);
  const p = [{ name: 'a', exp: '2026-12-05' }, { name: 'b', exp: '2026-12-09' }, { name: 'c', exp: '2026-12-06' }, { name: 'd', exp: '2026-12-10' }, { name: 'e' }];
  assert.deepEqual(expiringSoon(p, '2026-12-06'), [{ name: 'c', exp: '2026-12-06', days: 0 }, { name: 'b', exp: '2026-12-09', days: 3 }]);
});

test('aiShownOn: 대기 중은 늘, 끝난 건 그날 것만', async () => {
  const { aiShownOn } = await import('../js/nutrition.js');
  assert.equal(aiShownOn({ status: 'sent', date: '2026-12-01' }, '2026-12-07'), true);
  assert.equal(aiShownOn({ status: 'done', date: '2026-12-06' }, '2026-12-07'), false);
  assert.equal(aiShownOn({ status: 'done', date: '2026-12-07' }, '2026-12-07'), true);
  assert.equal(aiShownOn({ status: 'error', date: '2026-12-06' }, '2026-12-06'), true);
});

test('fridge: 칸·아이콘·게이지·기한 색', async () => {
  const { shelfOf, fillOf, isLow, expLevel } = await import('../js/fridge.js');
  assert.deepEqual(shelfOf('계란'), ['d', '🥚']);
  assert.equal(shelfOf('삼겹살')[0], 'm');
  assert.equal(shelfOf('햇반')[0], 'c');
  assert.equal(shelfOf('양상추')[0], 'v');
  assert.deepEqual(shelfOf('이상한재료'), ['e', '🫙']);
  assert.equal(fillOf({ qty: 5, unit: '개' }), 0.5);
  assert.equal(fillOf({ qty: 9999, unit: 'g' }), 1);
  assert.ok(isLow({ qty: 1, unit: '개' }) && isLow({ qty: 80, unit: 'g' }) && !isLow({ qty: 300, unit: 'g' }));
  assert.deepEqual([-2, 0, 1, 3, 10, null].map(expLevel), ['bad', 'bad', 'bad', 'soon', 'ok', 'none']);
});

test('editMeal: 끼니 옮기기·이름·영양·양 고치기, 빈 칸은 그대로, id 유지', async () => {
  const { editMeal, dayTotals } = await import('../js/nutrition.js');
  const st = { meals: [{ id: 'r-0', date: '2026-12-07', slot: '저녁', qty: 1, name: '비빔밥', serving: '', kcal: 550, p: 15, c: 90, f: 12, ai: true }] };
  const m = editMeal(st, 'r-0', { slot: '점심', name: ' 야채비빔밥 ', kcal: '600', p: '', c: 'abc', serving: '1그릇', qty: '1.5' }, new Date('2026-12-07T13:00:00Z'));
  assert.equal(m.id, 'r-0');
  assert.equal(m.slot, '점심');
  assert.equal(m.name, '야채비빔밥');
  assert.equal(m.kcal, 600);
  assert.equal(m.p, 15); // 빈 칸은 그대로
  assert.equal(m.c, 90); // 숫자 아니면 그대로
  assert.equal(m.serving, '1그릇');
  assert.equal(m.ai, true);
  assert.equal(m.editedAt, '2026-12-07T13:00:00.000Z');
  assert.equal(dayTotals(st.meals).kcal, 900);
  editMeal(st, 'r-0', { slot: '야식', name: '' }); // 없는 끼니·빈 이름은 무시
  assert.equal(m.slot, '점심');
  assert.equal(m.name, '야채비빔밥');
  assert.equal(editMeal(st, 'nope', {}), null);
});

test('removeMeal: ✕로 지우면 그 음식이 깎은 재고만 돌려놓고, 되돌리기가 두 번 돌려놓지 않음', async () => {
  const { removeMeal, undoNote } = await import('../js/nutrition.js');
  const st = { pantry: [{ id: 'a', name: '계란', qty: 10, unit: '개' }], meals: [], aiReqs: [] };
  let n = 0; const id = () => `id${n++}`;
  const done = applyNote(st, { pantry: [{ name: '계란', qty: -2, unit: '개' }, { name: '우유', qty: 1, unit: 'L' }], meals: [{ name: '계란밥', kcal: 400, p: 20 }] }, id, { slot: '아침', date: '2026-12-07' });
  st.aiReqs.push({ id: 'r', type: 'note', status: 'done', done });
  assert.equal(st.pantry.find((x) => x.name === '계란').qty, 8);
  assert.equal(removeMeal(st, done.meals[0], id), '계란 2개');
  assert.equal(st.meals.length, 0);
  assert.equal(st.pantry.find((x) => x.name === '계란').qty, 10);
  assert.deepEqual(done.pantry.map((x) => x.name), ['우유']); // 장본 건 남음 → 되돌리기로
  assert.equal(done.back[0].name, '계란');
  undoNote(st, done, id);
  assert.equal(st.pantry.find((x) => x.name === '계란').qty, 10); // 이중 복구 없음
  assert.equal(st.pantry.find((x) => x.name === '우유'), undefined);
});

test('removeMeal: 여러 음식이 같이 반영된 건 재고 안 건드리고 null, 연결 없는 항목도 null', async () => {
  const { removeMeal } = await import('../js/nutrition.js');
  const st = { pantry: [{ id: 'a', name: '계란', qty: 10, unit: '개' }], meals: [{ id: 'old', name: '옛날 기록', kcal: 1 }], aiReqs: [] };
  let n = 0; const id = () => `id${n++}`;
  const done = applyNote(st, { pantry: [{ name: '계란', qty: -3, unit: '개' }], meals: [{ name: 'A', kcal: 1 }, { name: 'B', kcal: 1 }] }, id);
  st.aiReqs.push({ id: 'r', type: 'note', status: 'done', done });
  assert.equal(removeMeal(st, done.meals[0], id), null);
  assert.equal(st.pantry[0].qty, 7);
  assert.equal(removeMeal(st, 'old', id), null);
  assert.equal(st.meals.length, 1);
});

test('scaleMealStock·editMeal: 양 바꾸면 깎은 재고도 비율대로, 되돌리기도 바뀐 양 기준', async () => {
  const { editMeal, undoNote } = await import('../js/nutrition.js');
  const st = { pantry: [{ id: 'a', name: '닭가슴살', qty: 1000, unit: 'g' }], meals: [], aiReqs: [] };
  let n = 0; const id = () => `id${n++}`;
  const done = applyNote(st, { pantry: [{ name: '닭가슴살', qty: -200, unit: 'g' }], meals: [{ name: '닭밥', kcal: 500, p: 40 }] }, id, { slot: '저녁', date: '2026-12-07' });
  st.aiReqs.push({ id: 'r', type: 'note', status: 'done', done });
  const m = editMeal(st, done.meals[0], { qty: 1.5 }, new Date(), id);
  assert.equal(m.stock, '닭가슴살 300g');
  assert.equal(st.pantry[0].qty, 700);
  editMeal(st, done.meals[0], { slot: '점심' }, new Date(), id); // 끼니만 옮기면 재고 그대로
  assert.equal(st.pantry[0].qty, 700);
  undoNote(st, done, id);
  assert.equal(st.pantry[0].qty, 1000);
});

test('vitaminStreak: 오늘 안 먹었어도 어제까지 이어졌으면 유지', async () => {
  const { vitaminStreak, vitaminOn } = await import('../js/nutrition.js');
  const st = { vitamin: [{ id: 'a', date: '2026-12-06' }, { id: 'b', date: '2026-12-07' }, { id: 'c', date: '2026-12-04' }] };
  assert.equal(vitaminStreak(st, '2026-12-08'), 2);
  assert.equal(vitaminStreak(st, '2026-12-07'), 2);
  assert.equal(vitaminStreak(st, '2026-12-10'), 0);
  assert.equal(vitaminOn(st, '2026-12-08'), false);
});

test('보관 위치: 없으면 냉장, 이름으로 추정, 같은 재료도 위치별로 따로, 실온은 기한 경고 제외', async () => {
  const { storageOf, guessStorage, warnable } = await import('../js/fridge.js');
  assert.equal(storageOf({}), 'fridge');
  assert.equal(storageOf({ storage: '엉뚱' }), 'fridge');
  assert.equal(storageOf({ storage: 'room' }), 'room');
  assert.equal(guessStorage('냉동 만두'), 'freezer');
  assert.equal(guessStorage('쌀'), 'room');
  assert.equal(guessStorage('신라면'), 'room');
  assert.equal(guessStorage('우유'), 'fridge');
  assert.equal(warnable({ storage: 'room' }), false);
  assert.equal(warnable({ storage: 'freezer' }), true);
  let n = 0; const id = () => `s${n++}`;
  const p = [];
  changeStock(p, '우유', 1, 'L', id); // 위치 안 줌 → 이름으로 추정(냉장)
  changeStock(p, '우유', 1, 'L', id, undefined, 'freezer'); // 직접 냉동 → 따로
  changeStock(p, '우유', 1, 'L', id, undefined, 'freezer'); // 같은 위치 → 합침
  assert.deepEqual(p.map((x) => [x.storage, x.qty]), [['fridge', 1], ['freezer', 2]]);
  changeStock(p, '우유', 0.5, 'L', id); // 위치 안 줌 → 있는 재고에 합침(첫 번째)
  assert.equal(p[0].qty, 1.5);
  changeStock(p, '쌀', 1, 'kg', id);
  assert.equal(p.at(-1).storage, 'room');
  const st = { pantry: [] };
  applyNote(st, { pantry: [{ name: '아이스크림', qty: 2, unit: '개', storage: 'freezer' }, { name: '두부', qty: 1, unit: '개' }] }, id, {}, '2026-12-08');
  assert.deepEqual(st.pantry.map((x) => x.storage), ['freezer', 'fridge']);
  const q = [{ id: 'a', name: '쌀', qty: 1, unit: 'kg', storage: 'room', exp: '2026-12-08' }, { id: 'b', name: '우유', qty: 1, unit: 'L', exp: '2026-12-09' }];
  assert.deepEqual(expiringSoon(q, '2026-12-08', 3).map((x) => x.name), ['우유']);
});

import { renameStock } from '../js/nutrition.js';
test('renameStock: 이름만 바뀌고 칸·아이콘 유지, 같은 이름은 합침', () => {
  const p = [{ id: 'a', name: '생강준말', qty: 1, unit: '개', storage: 'fridge', shelf: 'e', icon: '🫚' }, { id: 'b', name: '생강가루', qty: 2, unit: '개', storage: 'fridge' }];
  assert.equal(renameStock(p, 'a', '생강분말'), 'renamed');
  assert.deepEqual([p[0].name, p[0].shelf, p[0].icon], ['생강분말', 'e', '🫚']);
  assert.equal(renameStock(p, 'a', '생강 가루'), 'merged');
  assert.equal(p.length, 1); assert.equal(p[0].qty, 3);
});

test('applyNote: 재료 목록(uses)이 다 표에 있으면 AI 숫자 대신 재료 기준 계산', () => {
  const st = { pantry: [], meals: [] };
  applyNote(st, { meals: [{ name: '닭 구이', kcal: 100, p: 5, c: 0, f: 1, uses: [{ name: '닭가슴살', qty: 200, unit: 'g' }] }] }, () => 'm1', {}, '2026-12-10');
  assert.equal(st.meals[0].kcal, 218);
  assert.equal(st.meals[0].p, 46);
  const st2 = { pantry: [], meals: [] };
  applyNote(st2, { meals: [{ name: '비밀 요리', kcal: 100, p: 5, c: 0, f: 1, uses: [{ name: '정체불명 재료', qty: 200, unit: 'g' }] }] }, () => 'm2', {}, '2026-12-10');
  assert.equal(st2.meals[0].kcal, 100);
});

test('요리 화면 기록(took): ✕로 지우면 뺀 칸에 그대로 돌려놓고, 0이 돼 빠진 칸은 보관·기한 그대로 다시 생김', async () => {
  const { removeMeal } = await import('../js/nutrition.js');
  const { deductPantry } = await import('../js/ingredients.js');
  const st = { pantry: [{ id: 'a', name: '달걀', qty: 2, unit: '개', storage: 'fridge', exp: '2026-12-20' }, { id: 'b', name: '달걀', qty: 10, unit: '개', storage: 'room', exp: '2026-12-30' }, { id: 'c', name: '두부', qty: 1, unit: '모' }], meals: [] };
  let n = 0; const id = () => `id${n++}`;
  const took = [];
  deductPantry(st.pantry, [{ name: '계란', qty: 3, unit: '개' }, { name: '두부', qty: 150, unit: 'g' }, { name: '버터', qty: 10, unit: 'g' }], took);
  assert.deepEqual(st.pantry.map((x) => `${x.name}${x.qty}`), ['달걀9', '두부0.5']); // 냉장 달걀 칸은 0이 돼서 빠짐
  st.meals.push({ id: 'm', name: '계란두부', qty: 1, took });
  assert.equal(removeMeal(st, 'm', id), '달걀 2개, 달걀 1개, 두부 0.5모');
  assert.equal(st.meals.length, 0);
  const egg = st.pantry.find((x) => x.name === '달걀' && x.storage === 'fridge');
  assert.equal(egg.qty, 2);
  assert.equal(egg.exp, '2026-12-20');
  assert.equal(st.pantry.find((x) => x.storage === 'room').qty, 10);
  assert.equal(st.pantry.find((x) => x.name === '두부').qty, 1);
});

test('요리 화면 기록(took): 양 바꾸면 비율대로 더 빼거나 돌려놓고, 지우면 바뀐 양만큼 돌아옴', async () => {
  const { scaleMealStock, editMeal, removeMeal } = await import('../js/nutrition.js');
  const st = { pantry: [{ id: 'a', name: '닭가슴살', qty: 800, unit: 'g' }], meals: [{ id: 'm', name: '닭밥', qty: 1, took: [{ name: '닭가슴살', qty: 200, unit: 'g' }] }] };
  let n = 0; const id = () => `id${n++}`;
  assert.equal(scaleMealStock(st, 'm', 1, 1.5, id), '닭가슴살 300g');
  assert.equal(st.pantry[0].qty, 700);
  st.meals[0].qty = 1.5; // 화면(dietQty)이 하는 것처럼 끼니 양도 바꿈
  const m = editMeal(st, 'm', { qty: 0.5 }, new Date(), id);
  assert.equal(m.stock, '닭가슴살 100g');
  assert.equal(st.pantry[0].qty, 900);
  assert.equal(removeMeal(st, 'm', id), '닭가슴살 100g');
  assert.equal(st.pantry[0].qty, 1000);
});

test('요리 화면 기록인데 재고 빼기 껐거나 뺄 게 없었으면 재고 안 건드림', async () => {
  const { removeMeal, scaleMealStock } = await import('../js/nutrition.js');
  const st = { pantry: [{ id: 'a', name: '쌀', qty: 1000, unit: 'g' }], meals: [{ id: 'm', name: '밥', qty: 1, took: [] }, { id: 'o', name: '옛 기록', qty: 1 }] };
  assert.equal(scaleMealStock(st, 'm', 1, 2, () => 'x'), '');
  assert.equal(removeMeal(st, 'm', () => 'x'), '');
  assert.equal(removeMeal(st, 'o', () => 'x'), null);
  assert.equal(st.pantry[0].qty, 1000);
});

test('mealUses: 기록 uses → AI 요청 재료 → 양 글 순으로 재료 줄 복원, 수량(×)까지 곱함', async () => {
  const { mealUses, servingUses } = await import('../js/nutrition.js');
  assert.deepEqual(mealUses({}, { id: 'a', qty: 2, uses: [{ name: '닭가슴살', qty: 100, unit: 'g' }] }), [{ name: '닭가슴살', qty: 200, unit: 'g' }]);
  const st = { aiReqs: [{ type: 'note', done: { meals: ['x', 'b'] }, result: { meals: [{}, { uses: [{ name: '프로틴', qty: 30, unit: 'g' }, { name: '우유', qty: 250, unit: 'ml' }] }] } }] };
  assert.deepEqual(mealUses(st, { id: 'b', qty: 1, serving: '1잔' }).map((u) => `${u.name}${u.qty}${u.unit}`), ['프로틴30g', '우유250ml']);
  assert.deepEqual(mealUses({}, { id: 'c', qty: 1, serving: '2인분 · 닭가슴살 200g, 현미밥 210g' }).map((u) => `${u.name}${u.qty}${u.unit}`), ['닭가슴살200g', '현미밥210g']);
  assert.deepEqual(mealUses({}, { id: 'd', qty: 1, serving: '1그릇' }), []);
  assert.deepEqual(servingUses('계란 2개'), [{ name: '계란', qty: 2, unit: '개' }]);
});

test('remakeMeal: 기록한 끼니 재료를 냉장고 재료로 바꾸면 영양 다시 계산·전에 뺀 재고 돌려놓고 차이만큼만 뺌', async () => {
  const { remakeMeal, removeMeal } = await import('../js/nutrition.js');
  let n = 0; const id = () => `id${n++}`;
  // 이름이 달라 재고가 안 빠졌던 쉐이크 (AI가 적은 기록, 연결된 요청 깎은 재고 없음)
  const st = { pantry: [{ id: 'p', name: '마이프로틴 초코', qty: 1000, unit: 'g' }, { id: 'm', name: '우유', qty: 1000, unit: 'ml' }],
    aiReqs: [{ type: 'note', done: { meals: ['s'], pantry: [] }, result: { meals: [{}] } }],
    meals: [{ id: 's', date: '2026-12-11', slot: '아침', qty: 1, name: '쉐이크', serving: '1잔', kcal: 200, p: 20, c: 10, f: 3, ai: true }] };
  const r = remakeMeal(st, 's', { name: '쉐이크', serving: '마이프로틴 초코 30g, 우유 250ml', kcal: 270, p: 30, c: 15, f: 8, uses: [{ name: '마이프로틴 초코', qty: 30, unit: 'g' }, { name: '우유', qty: 250, unit: 'ml' }], stock: true, slot: '아침' }, id);
  assert.equal(r.diff, '마이프로틴 초코 30g 더 씀, 우유 250ml 더 씀');
  assert.equal(st.pantry.find((x) => x.name === '마이프로틴 초코').qty, 970);
  assert.equal(st.meals.length, 1);
  assert.equal(st.meals[0].id, 's');
  assert.equal(st.meals[0].date, '2026-12-11');
  assert.equal(st.meals[0].kcal, 270);
  assert.equal(st.meals[0].qty, 1);
  // 한 번 더 고치면 차이만큼만: 우유 250→200
  const r2 = remakeMeal(st, 's', { name: '쉐이크', serving: '', kcal: 250, p: 29, c: 13, f: 7, uses: [{ name: '마이프로틴 초코', qty: 30, unit: 'g' }, { name: '우유', qty: 200, unit: 'ml' }], stock: true }, id);
  assert.equal(r2.diff, '우유 50ml 돌려놓음');
  assert.equal(st.pantry.find((x) => x.name === '우유').qty, 800);
  assert.equal(st.pantry.find((x) => x.name === '마이프로틴 초코').qty, 970);
  // 지우면 다 돌아옴
  removeMeal(st, 's', id);
  assert.equal(st.pantry.find((x) => x.name === '우유').qty, 1000);
  assert.equal(st.pantry.find((x) => x.name === '마이프로틴 초코').qty, 1000);
});

test('remakeMeal: AI 기록이 깎았던 재고는 돌려놓고 요청 되돌리기와 안 겹침, 재고 빼기 끄면 돌려놓기만', async () => {
  const { remakeMeal, undoNote } = await import('../js/nutrition.js');
  let n = 0; const id = () => `id${n++}`;
  const req = { type: 'note', done: { meals: ['s'], pantry: [{ name: '두부', qty: -1, unit: '모' }] }, result: { meals: [{}] } };
  const st = { pantry: [{ id: 't', name: '두부', qty: 1, unit: '모' }], aiReqs: [req], meals: [{ id: 's', qty: 1, name: '두부부침', kcal: 150, p: 15, c: 3, f: 9, ai: true }] };
  const r = remakeMeal(st, 's', { name: '두부부침', kcal: 0, uses: [{ name: '두부', qty: 1, unit: '모' }], stock: false }, id);
  assert.equal(r.diff, '두부 1모 돌려놓음');
  assert.equal(st.pantry[0].qty, 2);
  assert.deepEqual(req.done.pantry, []);
  assert.deepEqual(st.meals[0].took, []);
  // 다시 빼기 켜고 고친 뒤 요청 통째로 되돌리면 끼니가 뺀 것도 돌아옴
  remakeMeal(st, 's', { name: '두부부침', kcal: 0, uses: [{ name: '두부', qty: 0.5, unit: '모' }], stock: true }, id);
  assert.equal(st.pantry[0].qty, 1.5);
  undoNote(st, req.done, id);
  assert.equal(st.meals.length, 0);
  assert.equal(st.pantry[0].qty, 2);
});

test('remakeMeal: 없는 기록이면 null', async () => {
  const { remakeMeal } = await import('../js/nutrition.js');
  assert.equal(remakeMeal({ meals: [] }, 'x', { uses: [] }, () => 'i'), null);
});
