import test from 'node:test';
import assert from 'node:assert/strict';
import { extractUrls, newUrls, importRequests, addImported, normUrl, hasContent, needsCaption, parseUses } from '../js/share.js';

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

test('캡션·스크린샷 있어야 처리 가능, 12시간 지나면 캡션 필요 표시', () => {
  const old = new Date(Date.now() - 13 * 3600e3).toISOString();
  const link = { type: 'import', status: 'sent', urls: ['u1'], text: 'https://www.instagram.com/reel/A/', createdAt: old };
  assert.equal(hasContent(link), false);
  assert.equal(needsCaption(link), true);
  assert.equal(needsCaption({ ...link, createdAt: new Date().toISOString() }), false);
  assert.equal(hasContent({ ...link, text: '닭가슴살 200g 간장 2스푼 넣고 볶아요 맛있어요' }), true);
  assert.equal(needsCaption({ ...link, photo: true }), false);
  assert.deepEqual(newUrls({ aiReqs: [link] }, ['u1']), ['u1']); // 캡션 기다리는 링크는 다시 보낼 수 있음
  assert.deepEqual(newUrls({ aiReqs: [{ ...link, status: 'cancel' }] }, ['u1']), ['u1']);
});
test('스크린샷만(링크 없이)도 요청, 직접 입력 재료 파싱', () => {
  const r = importRequests([], uid, new Date(), '', true);
  assert.equal(r.length, 1); assert.deepEqual(r[0].urls, []); assert.equal(r[0].photo, true);
  assert.deepEqual(importRequests([], uid), []);
  assert.deepEqual(parseUses('닭가슴살 150 g\n계란 2개\n소금'), [{ name: '닭가슴살', qty: 150, unit: 'g' }, { name: '계란', qty: 2, unit: '개' }, { name: '소금', qty: 0, unit: '개' }]);
});

test('importRequests: 스크린샷 여러 장이면 photos 개수', () => {
  const [r] = importRequests([], () => 'x', new Date(), '', 3);
  assert.equal(r.photo, true);
  assert.equal(r.photos, 3);
});
