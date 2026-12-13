// 직접 한 레시피 연결·대분류를 제품 이름으로 기억해서, 다 먹고 다시 사도 붙는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { syncLinks, forgetLink, forgetCat, setCat, pantryMatch } from '../js/ingredients.js';
import { changeStock } from '../js/nutrition.js';
import { mergeStates } from '../js/merge.js';

const id = (() => { let n = 0; return () => `p${++n}`; })();

test('기존 칸의 연결이 기억으로 옮겨짐', () => {
  const s = { pantry: [{ id: 'a', name: '매일 바이오', qty: 1, unit: '개', recipeAliases: ['요거트'] }] };
  syncLinks(s);
  assert.deepEqual(s.ingrLinks, [{ id: '매일바이오', name: '매일 바이오', aliases: ['요거트'] }]);
});

test('다 먹고 다시 사면 연결이 다시 붙음', () => {
  const s = { pantry: [{ id: 'a', name: '매일 바이오', qty: 1, unit: '개', recipeAliases: ['요거트'] }] };
  syncLinks(s);
  changeStock(s.pantry, '매일 바이오', -1, '개', id);
  assert.equal(s.pantry.length, 0);
  syncLinks(s);
  changeStock(s.pantry, '매일바이오', 2, '개', id);
  syncLinks(s);
  assert.deepEqual(s.pantry[0].recipeAliases, ['요거트']);
  assert.ok(pantryMatch(s.pantry[0], '요거트'));
});

test('직접 고른 대분류도 기억, 대분류 없음(빈 글자)도', () => {
  const s = { pantry: [{ id: 'a', name: '서울우유 1L', qty: 1, unit: '개' }, { id: 'b', name: '바나나킥', qty: 1, unit: '개' }] };
  setCat(s, '서울우유 1L', '우유');
  setCat(s, '바나나킥', '');
  s.pantry = [];
  changeStock(s.pantry, '서울우유 1L', 1, '개', id);
  changeStock(s.pantry, '바나나킥', 1, '개', id);
  syncLinks(s);
  assert.equal(s.pantry[0].cat, '우유');
  assert.equal(s.pantry[1].cat, '');
});

test('연결 해제하면 기억에서도 빠지고 다시 안 붙음', () => {
  const s = { pantry: [{ id: 'a', name: '매일 바이오', qty: 1, unit: '개', recipeAliases: ['요거트', '플레인요거트'] }, { id: 'b', name: '매일 바이오', qty: 1, unit: '개', storage: 'freezer' }] };
  syncLinks(s);
  assert.deepEqual(s.pantry[1].recipeAliases, ['요거트', '플레인요거트']);
  forgetLink(s, '매일 바이오', '요거트');
  syncLinks(s);
  assert.deepEqual(s.pantry.map((x) => x.recipeAliases), [['플레인요거트'], ['플레인요거트']]);
  forgetLink(s, '매일 바이오', '플레인요거트');
  syncLinks(s);
  assert.deepEqual(s.ingrLinks, []);
  assert.ok(s.pantry.every((x) => !x.recipeAliases));
});

test('대분류 자동으로 돌리면 기억에서도 빠짐', () => {
  const s = { pantry: [{ id: 'a', name: '서울우유 1L', qty: 1, unit: '개' }] };
  setCat(s, '서울우유 1L', '우유');
  forgetCat(s, '서울우유 1L');
  s.pantry = [{ id: 'c', name: '서울우유 1L', qty: 1, unit: '개' }];
  syncLinks(s);
  assert.equal(s.pantry[0].cat, undefined);
  assert.deepEqual(s.ingrLinks, []);
});

test('기억은 기기끼리 동기화로 합쳐짐', () => {
  const l = { id: '매일바이오', name: '매일 바이오', aliases: ['요거트'] };
  const out = mergeStates({}, { ingrLinks: [l] }, { ingrLinks: [] });
  assert.deepEqual(out.ingrLinks, [l]);
});

test('아이콘은 이름으로 기억: 다 먹고 다시 사도 같은 아이콘, 자동으로 하면 기억도 지움', async () => {
  const { setIcon } = await import('../js/ingredients.js');
  const s = { pantry: [{ id: 'a', name: '대파', qty: 1, unit: '개' }] };
  setIcon(s, '대파', { icon: '🌿' });
  assert.equal(s.pantry[0].icon, '🌿');
  s.pantry = [{ id: 'b', name: '대파', qty: 2, unit: '개' }];
  syncLinks(s);
  assert.equal(s.pantry[0].icon, '🌿');
  setIcon(s, '대파', {});
  assert.equal(s.pantry[0].icon, undefined);
  assert.equal((s.ingrLinks ?? []).length, 0);
  syncLinks(s);
  assert.equal(s.pantry[0].icon, undefined);
});

test('예전 사진 아이콘(img·alt)은 저장할 때 지워져 자동 아이콘으로, 고른 3D 아이콘은 그대로', () => {
  const s = {
    pantry: [{ id: 'a', name: '대파', qty: 1, unit: '개', img: 'data:E', alt: 'data:R' }, { id: 'b', name: '두부', qty: 1, unit: '개', icon: '🧀' }],
    ingrLinks: [{ id: '대파', name: '대파', img: 'data:E', alt: 'data:R' }, { id: '양파', name: '양파', img: 'data:X', aliases: ['양파'] }],
  };
  syncLinks(s);
  assert.equal(s.pantry[0].img, undefined); assert.equal(s.pantry[0].alt, undefined); assert.equal(s.pantry[0].icon, undefined);
  assert.equal(s.pantry[1].icon, '🧀');
  assert.ok(!JSON.stringify(s).includes('data:'));
  assert.deepEqual(s.ingrLinks.map((l) => l.id).sort(), ['두부', '양파']); // 사진만 있던 기억은 없어짐
});

