import test from 'node:test';
import assert from 'node:assert/strict';
import { extractUrls, newUrls, importRequests, addImported, normUrl } from '../js/share.js';

let n = 0; const uid = () => `id${++n}`;

test('공유 텍스트에서 인스타 링크 정리', () => {
  assert.equal(normUrl('https://www.instagram.com/reel/AbC_1/?igsh=xyz'), 'https://www.instagram.com/reel/AbC_1/');
  assert.equal(normUrl('https://instagram.com/someone/p/Q1w2/?img_index=1'), 'https://www.instagram.com/p/Q1w2/');
  assert.deepEqual(extractUrls('닭가슴살 덮밥 https://www.instagram.com/reel/AbC_1/?igsh=xyz 꼭 해봐'), ['https://www.instagram.com/reel/AbC_1/']);
});
test('저장 목록 내보내기(JSON)에서 인스타 게시물만', () => {
  const saved = JSON.stringify({ saved_saved_media: [
    { title: 'cook', string_map_data: { 'Saved on': { href: 'https://www.instagram.com/p/AAA/', timestamp: 1 } } },
    { title: 'gym', string_map_data: { 'Saved on': { href: 'https://www.instagram.com/reel/BBB/', timestamp: 2 } } },
    { title: 'x', string_map_data: { 'Saved on': { href: 'https://www.instagram.com/p/AAA/', timestamp: 3 } } },
    { title: 'y', string_map_data: { link: { href: 'https://example.com/a' } } },
  ] });
  assert.deepEqual(extractUrls(saved, true), ['https://www.instagram.com/p/AAA/', 'https://www.instagram.com/reel/BBB/']);
});
test('중복 링크 무시, 10개씩 묶음', () => {
  const state = { aiReqs: [{ type: 'import', urls: ['u1'] }], recipes: [{ source: 'u2' }] };
  assert.deepEqual(newUrls(state, ['u1', 'u2', 'u3', 'u3']), ['u3']);
  const reqs = importRequests(Array.from({ length: 23 }, (_, i) => `u${i}`), uid);
  assert.deepEqual(reqs.map((r) => r.urls.length), [10, 10, 3]);
  assert.equal(reqs[0].status, 'queued');
});
test('못 가져온 링크는 다시 보낼 수 있음', () => {
  const state = { aiReqs: [{ type: 'import', urls: ['u1', 'u2'], status: 'done', result: { recipes: [], failed: [{ url: 'u1', reason: 'x' }] } }] };
  assert.deepEqual(newUrls(state, ['u1', 'u2']), ['u1']);
});
test('결과를 레시피북에 한 번만', () => {
  const state = { recipes: [] };
  const res = { recipes: [{ title: 'A', source: 'u1' }, { title: 'B', source: 'u2' }] };
  assert.equal(addImported(state, res, uid), 2);
  assert.equal(addImported(state, res, uid), 0);
  assert.equal(state.recipes.length, 2);
});
