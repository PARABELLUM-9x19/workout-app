import test from 'node:test';
import assert from 'node:assert/strict';
import { validateNutri, geminiNutri, mergeEst, NUTRI_PROMPT } from '../js/nutriai.js';
import { item, totals, labelIngr } from '../js/ingredients.js';

const fake = (obj, seen = []) => async (url, init) => { seen.push({ url, init }); return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }) }; };

test('검증: g는 100g당, 개는 100g당 + 1개 무게로, 말 안 되는 값·모르는 이름은 버림', () => {
  const out = validateNutri({ items: {
    A치킨: { kcal: 250, p: 18, c: 12, f: 14 },
    B만두: { kcal: 200, p: 8, c: 25, f: 7, unitG: 25 },
    C이상: { kcal: 2000, p: 10, c: 10, f: 10 },
    D음수: { kcal: 100, p: -1, c: 10, f: 1 },
    Z모름: { kcal: 100, p: 1, c: 1, f: 1 },
  } }, [{ name: 'A치킨', unit: 'g' }, { name: 'B만두', unit: '개' }, { name: 'C이상', unit: 'g' }, { name: 'D음수', unit: 'g' }]);
  assert.deepEqual(out.map((x) => [x.name, x.unit]), [['A치킨', 'g'], ['B만두', 'g'], ['B만두', '개']]);
  assert.ok(out.every((x) => x.est));
  assert.equal(out[0].per1.kcal, 2.5);
  assert.equal(Math.round(out[2].per1.kcal), 50); // 25g 한 개 = 50kcal
  assert.throws(() => validateNutri(null, []));
});

test('제미나이 호출: 영양 프롬프트로 보내고 결과를 추정 내 재료로', async () => {
  const seen = [];
  const out = await geminiNutri([{ name: 'A치킨', unit: 'g' }], { keys: ['k1'], fetchImpl: fake({ items: { A치킨: { kcal: 250, p: 18, c: 12, f: 14 } } }, seen) });
  assert.equal(out.length, 1);
  const body = JSON.parse(seen[0].init.body);
  assert.equal(body.systemInstruction.parts[0].text, NUTRI_PROMPT);
  assert.deepEqual(JSON.parse(body.contents[0].parts[0].text), { items: [{ name: 'A치킨', unit: 'g' }] });
  assert.equal(await geminiNutri([{ name: 'A치킨', unit: 'g' }], { keys: [] }), null);
});

test('추정은 내 재료에 들어가 영양이 0이 아니게 되고, 라벨 값이 있으면 안 덮고, 라벨 값을 넣으면 추정이 바뀜', () => {
  const est = validateNutri({ items: { A치킨: { kcal: 250, p: 18, c: 12, f: 14 } } }, [{ name: 'A치킨', unit: 'g' }]);
  let id = 0;
  const mine = [];
  assert.equal(totals([item('A치킨', 200, 'g', mine)]).kcal, 0);
  assert.deepEqual(mergeEst(mine, est, () => ++id), ['A치킨']);
  const x = item('A치킨', 200, 'g', mine);
  assert.equal(x.est, true);
  assert.equal(totals([x]).kcal, 500);
  // 라벨 값으로 덮어씀 (화면의 bLabel처럼 같은 이름·단위 빼고 넣기)
  const lab = labelIngr({ name: 'A치킨', base: 100, unit: 'g', kcal: 230, p: 20, c: 10, f: 12 });
  const mine2 = [...mine.filter((y) => !(y.name === lab.name && y.unit === lab.unit)), { id: 'L', ...lab }];
  const y = item('A치킨', 200, 'g', mine2);
  assert.equal(y.est, undefined);
  assert.equal(totals([y]).kcal, 460);
  // 라벨 값이 있으면 추정이 덮지 않음
  assert.deepEqual(mergeEst(mine2, est, () => ++id), []);
  assert.equal(totals([item('A치킨', 100, 'g', mine2)]).kcal, 230);
});
