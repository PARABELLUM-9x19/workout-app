// 사진 → 3D 이모지 아이콘: 제미나이 호출 순서·응답 읽기, 배경 지우기·색 단순화
import test from 'node:test';
import assert from 'node:assert/strict';
import { geminiEmoji, pickImage, floodBg, posterize, IMG_MODELS, emojiPrompt } from '../js/emojify.js';

const img = { mime: 'image/jpeg', data: 'AAA' };
const ok = (parts) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts } }] }) });
const bad = (status) => ({ ok: false, status, json: async () => ({}) });

test('응답에서 그림 꺼냄: inlineData·inline_data 둘 다, 생각 중 파트는 건너뜀', () => {
  assert.deepEqual(pickImage({ candidates: [{ content: { parts: [{ text: 'hi' }, { inlineData: { mimeType: 'image/png', data: 'X' } }] } }] }), { mime: 'image/png', data: 'X' });
  assert.deepEqual(pickImage({ candidates: [{ content: { parts: [{ thought: true, inlineData: { data: 'T' } }, { inline_data: { mime_type: 'image/webp', data: 'Y' } }] } }] }), { mime: 'image/webp', data: 'Y' });
  assert.equal(pickImage({}), null);
});

test('키 1→2→3, 막히면(429) 다음 키, 모델 없으면(404) 다음 모델', async () => {
  const calls = [];
  const fetchImpl = async (url, o) => {
    const m = url.match(/models\/([^:]+)/)[1], k = o.headers['x-goog-api-key'];
    calls.push(`${m}|${k}`);
    if (m === IMG_MODELS[0]) return bad(404);
    if (k === 'k1') return bad(429);
    return ok([{ inlineData: { mimeType: 'image/png', data: 'PNG' } }]);
  };
  const r = await geminiEmoji(img, '요거트', { keys: ['k1', 'k2'], fetchImpl });
  assert.deepEqual(calls, [`${IMG_MODELS[0]}|k1`, `${IMG_MODELS[1]}|k1`, `${IMG_MODELS[1]}|k2`]);
  assert.equal(r.model, IMG_MODELS[1]); assert.equal(r.key, 2); assert.equal(r.data, 'PNG');
});

test('다 막히면 마지막 상태로 실패 → 스티커로 넘어감, 키 없으면 바로 실패', async () => {
  await assert.rejects(geminiEmoji(img, 'x', { keys: ['k1'], fetchImpl: async () => bad(429) }), /429/);
  await assert.rejects(geminiEmoji(img, 'x', { keys: [], fetchImpl: async () => ok([]) }), /키 없음/);
});

test('사진·재료 이름을 같이 보내고 그림으로 달라고 함', async () => {
  let body;
  await geminiEmoji(img, '그릭 요거트', { keys: ['k'], fetchImpl: async (_, o) => { body = JSON.parse(o.body); return ok([{ inlineData: { data: 'Z' } }]); } });
  assert.deepEqual(body.generationConfig.responseModalities, ['TEXT', 'IMAGE']);
  assert.equal(body.contents[0].parts[0].inlineData.data, 'AAA');
  assert.match(body.contents[0].parts[1].text, /그릭 요거트/);
  assert.match(emojiPrompt(''), /white/);
});

test('배경 지우기: 가장자리와 이어진 비슷한 색만 투명, 가운데 물건은 남김', () => {
  const w = 7, h = 7, d = new Uint8ClampedArray(w * h * 4);
  for (let k = 0; k < w * h; k++) { const x = k % w, y = (k / w) | 0, inside = x >= 2 && x <= 4 && y >= 2 && y <= 4; d.set(inside ? [200, 30, 30, 255] : [250, 250, 248, 255], k * 4); }
  d.set([252, 252, 252, 255], (3 * w + 3) * 4); // 물건 안의 흰 점: 배경과 안 이어져서 남음
  const cut = floodBg(d, w, h, 40);
  assert.equal(cut, 40 / 49);
  assert.equal(d[(0 * w + 0) * 4 + 3], 0);
  assert.equal(d[(3 * w + 3) * 4 + 3], 255);
  assert.equal(d[(2 * w + 2) * 4 + 3], 255);
});

test('색 단순하게: 단계로 떨어지고 범위 안', () => {
  const d = new Uint8ClampedArray([10, 120, 240, 255, 128, 128, 128, 255]);
  posterize(d, 6);
  for (const i of [0, 1, 2, 4, 5, 6]) assert.equal(d[i] % 51, 0);
  assert.equal(d[3], 255);
});
