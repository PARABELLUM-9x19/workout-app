import test from 'node:test';
import assert from 'node:assert/strict';
import { validateNutri, geminiNutri, mergeEst, NUTRI_PROMPT, fillMeals, mealUnknowns } from '../js/nutriai.js';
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

test('기록한 끼니: 그때 0으로 들어간 재료를 추정값으로 더하고, AI·레시피로 이미 들어간 건 안 건드림', () => {
  const mine = validateNutri({ items: { A치킨: { kcal: 250, p: 18, c: 12, f: 14 } } }, [{ name: 'A치킨', unit: 'g' }]);
  const old = { id: 'm1', name: '치킨', qty: 1, kcal: 0, p: 0, c: 0, f: 0, water: 0, uses: [{ name: 'A치킨', qty: 200, unit: 'g' }] };
  const mixed = { id: 'm2', name: '밥이랑', qty: 1, kcal: 300, p: 5.4, c: 66, f: 0.6, uses: [{ name: '밥', qty: 200, unit: 'g' }, { name: 'A치킨', qty: 100, unit: 'g' }] };
  const ai = { id: 'm3', name: 'AI', qty: 1, kcal: 480, p: 30, c: 20, f: 28, uses: [{ name: 'A치킨', qty: 200, unit: 'g' }] };
  const fresh = { id: 'm4', name: '새 기록', qty: 1, kcal: 0, p: 0, c: 0, f: 0, uses: [{ name: 'A치킨', qty: 100, unit: 'g' }], unk: ['A치킨'] };
  const done = { id: 'm5', name: '다 앎', qty: 1, kcal: 250, p: 18, c: 12, f: 14, uses: [{ name: 'A치킨', qty: 100, unit: 'g' }], unk: [] };
  const meals = [old, mixed, ai, fresh, done];
  assert.deepEqual(mealUnknowns(meals, []).map((x) => x.name), ['A치킨']);
  assert.equal(fillMeals(meals, mine), 4);
  assert.deepEqual([old.kcal, old.p, old.est, old.unk], [500, 36, true, []]);
  assert.ok(old.water > 0);
  assert.equal(mixed.kcal, 550);
  assert.deepEqual([ai.kcal, ai.est, ai.unk], [480, undefined, []]); // AI 합계는 그대로
  assert.equal(fresh.kcal, 250);
  assert.equal(done.kcal, 250);
  assert.equal(fillMeals(meals, mine), 0); // 두 번 더하지 않음
  assert.deepEqual(mealUnknowns(meals, mine), []);
});

import { validateLabel, geminiLabel, LABEL_PROMPT, recheckWants, applySearch, geminiRecheck, recheckDue, SEARCH_PROMPT, RECHECK_MAX } from '../js/nutriai.js';
import { parse } from '../js/aiplan.js';

test('성분표 사진: 읽은 값 검증, 이상하거나 못 읽으면 throw', () => {
  assert.deepEqual(validateLabel({ name: ' 닭가슴살 소시지 ', base: 100, unit: 'g', kcal: 150.4, p: 18.26, c: 6, f: 5 }), { name: '닭가슴살 소시지', base: 100, unit: 'g', kcal: 150, p: 18.3, c: 6, f: 5 });
  assert.equal(validateLabel({ base: 1, unit: '봉', kcal: 200, p: 10, c: 20, f: 8 }).unit, '개'); // 봉·컵은 개로
  assert.equal(validateLabel({ base: 200, unit: 'mL', kcal: 120, p: 6, c: 9, f: 6 }).unit, 'ml');
  assert.equal(validateLabel({ base: 300, unit: 'g', kcal: 450, p: 30, c: 40, f: 15 }).base, 300); // 총 내용량당
  assert.throws(() => validateLabel({ error: '표가 안 보임' }));
  assert.throws(() => validateLabel({ base: 100, unit: 'g', kcal: 3000, p: 1, c: 1, f: 1 }));
  assert.throws(() => validateLabel({ base: 100, unit: 'g', kcal: 0, p: 0, c: 0, f: 0 }));
  assert.throws(() => validateLabel(null));
});

test('성분표 사진: 사진을 inlineData로 같이 보내고 JSON 모드', async () => {
  const seen = [];
  const out = await geminiLabel({ mime: 'image/jpeg', data: 'QUJD' }, { keys: ['k1'], fetchImpl: fake({ name: '프로틴바', base: 1, unit: '개', kcal: 210, p: 20, c: 22, f: 7 }, seen) });
  assert.equal(out.unit, '개');
  const body = JSON.parse(seen[0].init.body);
  assert.equal(body.systemInstruction.parts[0].text, LABEL_PROMPT);
  assert.deepEqual(body.contents[0].parts[0], { inlineData: { mimeType: 'image/jpeg', data: 'QUJD' } });
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.equal(body.tools, undefined);
  assert.equal(await geminiLabel({ mime: 'image/jpeg', data: 'x' }, { keys: [] }), null);
});

test('검색 모드는 글 속 JSON도 읽음', () => {
  assert.deepEqual(parse('찾았어:\n```json\n{"items":{}}\n```'), { items: {} });
  assert.deepEqual(parse('결과 {"a":1} 끝'), { a: 1 });
});

const est = (name, unit, kcal, extra = {}) => ({ id: `${name}${unit}`, name, unit, per1: { kcal, p: 0, c: 0, f: 0, w: 0 }, est: true, ...extra });

test('추정 다시 확인 대상: 추정만, 이름당 하나(개 단위 우선), 최근 못 찾은 건 빼고, 개수 제한', () => {
  const now = new Date('2026-12-13T00:00:00Z');
  const mine = [
    est('만두', 'g', 2), est('만두', '개', 50),
    est('최근확인', 'g', 1, { chk: '2026-12-10T00:00:00Z' }),
    est('예전확인', 'g', 1, { chk: '2026-11-01T00:00:00Z' }),
    { id: 'L', name: '라벨', unit: 'g', per1: { kcal: 1 } },
    { id: 'S', name: '검색', unit: 'g', per1: { kcal: 1 }, srch: true },
  ];
  assert.deepEqual(recheckWants(mine, now), [{ name: '만두', unit: '개' }, { name: '예전확인', unit: 'g' }]);
  const many = Array.from({ length: 9 }, (_, i) => est(`x${i}`, 'g', 1));
  assert.equal(recheckWants(many, now).length, RECHECK_MAX);
});

test('검색 결과 반영: 추정은 검색 값으로(srch), 라벨 값은 절대 안 건드림, 못 찾은 건 추정 그대로 + 확인 시각', () => {
  const now = new Date('2026-12-13T00:00:00Z');
  const mine = [est('A치킨', 'g', 2.5), est('B만두', 'g', 2), { id: 'L', name: 'C라벨', unit: 'g', per1: { kcal: 1.2 } }];
  const wants = [{ name: 'A치킨', unit: 'g' }, { name: 'B만두', unit: 'g' }];
  const found = validateNutri({ items: { A치킨: { kcal: 230, p: 20, c: 10, f: 12 }, C라벨: { kcal: 500, p: 1, c: 1, f: 1 } } }, [...wants, { name: 'C라벨', unit: 'g' }]);
  assert.deepEqual(applySearch(mine, found, wants, () => 'new', now), ['A치킨']);
  const a = mine.find((x) => x.name === 'A치킨');
  assert.equal(a.est, undefined); assert.equal(a.srch, true); assert.equal(a.id, 'A치킨g'); assert.equal(a.per1.kcal, 2.3);
  const x = item('A치킨', 100, 'g', mine);
  assert.equal(x.srch, true); assert.equal(totals([x]).kcal, 230);
  assert.equal(mine.find((x) => x.name === 'C라벨').per1.kcal, 1.2);
  const b = mine.find((x) => x.name === 'B만두');
  assert.equal(b.est, true); assert.equal(b.chk, now.toISOString());
  // 검색 값은 나중 추정이 덮지 않음
  assert.deepEqual(mergeEst(mine, validateNutri({ items: { A치킨: { kcal: 999 / 2, p: 1, c: 1, f: 1 } } }, [{ name: 'A치킨', unit: 'g' }]), () => 'z'), []);
});

test('추정 다시 확인 호출: 구글 검색 켜고, 검색 출처가 없으면 못 찾은 걸로', async () => {
  const withSrc = (obj, seen) => async (url, init) => { seen.push(init); return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: `찾음 ${JSON.stringify(obj)}` }] }, groundingMetadata: { groundingChunks: [{ web: { uri: 'https://x', title: 't' } }] } }] }) }; };
  const now = new Date('2026-12-13T00:00:00Z');
  const res = { items: { A치킨: { kcal: 230, p: 20, c: 10, f: 12 } } };
  let seen = [], mine = [est('A치킨', 'g', 2.5)];
  assert.deepEqual(await geminiRecheck(mine, () => 'n', { keys: ['k'], now, fetchImpl: withSrc(res, seen) }), ['A치킨']);
  const body = JSON.parse(seen[0].body);
  assert.deepEqual(body.tools, [{ google_search: {} }]);
  assert.equal(body.generationConfig.responseMimeType, undefined);
  assert.equal(body.systemInstruction.parts[0].text, SEARCH_PROMPT);
  mine = [est('A치킨', 'g', 2.5)];
  assert.deepEqual(await geminiRecheck(mine, () => 'n', { keys: ['k'], now, fetchImpl: fake(res) }), []);
  assert.equal(mine[0].est, true); assert.ok(mine[0].chk);
  assert.equal(await geminiRecheck([], () => 'n', { keys: ['k'], now }), null);
});

test('추정 다시 확인은 하루 한 번', () => {
  const now = new Date('2026-12-13T05:00:00Z');
  const s = { settings: {}, myIngr: [est('A', 'g', 1)] };
  assert.equal(recheckDue(s, now), true);
  assert.equal(recheckDue(s, now), false);
  assert.equal(recheckDue({ settings: {}, myIngr: [] }, now), false);
});
