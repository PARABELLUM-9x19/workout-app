import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateMeal, mealSuspect, geminiMeal } from '../js/nutriai.js';

test('validateMeal: 정상·이상값', () => {
  assert.equal(validateMeal({ kcal: 500, p: 40, c: 50, f: 15, note: 'x' }).kcal, 500);
  assert.throws(() => validateMeal({ kcal: 50, p: 40, c: 50, f: 15 }));
  assert.throws(() => validateMeal({ kcal: 'a' }));
});
test('mealSuspect: 재료 합과 크게 다르면 추천', () => {
  const m = { kcal: 300, uses: [{ name: '닭가슴살', qty: 400, unit: 'g' }] };
  assert.equal(mealSuspect(m, []), true);
  assert.equal(mealSuspect({ ...m, kcal: 440 }, []), false);
  assert.equal(mealSuspect({ kcal: 300 }, []), false);
});
test('geminiMeal: 키 없으면 null, 있으면 결과', async () => {
  assert.equal(await geminiMeal({ name: 'a' }, '', { keys: [] }), null);
  const fetchImpl = async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"kcal":500,"p":40,"c":50,"f":15}' }] } }] }) });
  assert.equal((await geminiMeal({ name: 'a' }, '', { keys: ['k'], fetchImpl })).kcal, 500);
});
