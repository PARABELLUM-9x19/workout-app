import test from 'node:test';
import assert from 'node:assert/strict';
import { solveDirect, dbRows } from '../js/fastai.js';

const gem = (o) => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] }) });
const fake = (answers, seen = []) => async (url, o) => {
  if (url.endsWith('.md')) return { ok: true, text: async () => '규칙' };
  if (url.endsWith('food-db.json')) return { ok: true, json: async () => [['달걀_삶은것', '100g', 140, 13, 1, 9]] };
  seen.push(JSON.parse(o.body));
  return gem(answers.shift());
};

test('note: 성분표 줄을 같이 보내고 id·by를 붙임', async () => {
  const seen = [];
  const out = await solveDirect({ id: 'a', type: 'note', text: '계란 2개' }, [], { keys: ['k'], fetchImpl: fake([{ reply: 'ㅇ', pantry: [], meals: [] }], seen) });
  assert.equal(out.id, 'a');
  assert.match(out.by, /^gemini:/);
  assert.ok(seen[0].contents[0].parts.at(-1).text.includes('달걀_삶은것'));
});

test('형식이 안 맞으면 검색 끄고 다시, 그래도 안 되면 던짐', async () => {
  const seen = [];
  await assert.rejects(solveDirect({ id: 'b', type: 'photo' }, [{ mime: 'image/jpeg', data: 'QQ==' }], { keys: ['k'], fetchImpl: fake([{}, {}], seen) }));
  assert.ok(seen[0].tools && !seen[1].tools);
  assert.ok(seen[0].contents[0].parts[0].inlineData);
});

test('dbRows: 맞는 이름 없으면 빈 목록', () => assert.deepEqual(dbRows({ text: '라면' }, [['달걀', '100g']]), []));
