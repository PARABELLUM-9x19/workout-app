// 식재료 아이콘: 3D 그림·한국 재료 SVG·소스병 고르기
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { foodIcon, emojiIcon, has3d } from '../js/foodicon.js';
import { ICONS } from '../js/fridge.js';

test('3D 그림이 있는 이모지는 img/food 그림으로, 파일도 실제로 있음', () => {
  assert.match(emojiIcon('🥚'), /img\/food\/egg\.webp/);
  for (const e of ICONS) if (has3d(e)) assert.ok(existsSync(new URL(`../${emojiIcon(e).match(/img\/food\/[a-z_]+\.webp/)[0]}`, import.meta.url)), e);
  assert.equal(emojiIcon('🦄'), '🦄');
});

test('무·대파·양배추·두부는 SVG, 소스는 병·통 (토마토 케첩은 토마토 말고 병)', () => {
  for (const n of ['무', '대파', '양배추', '두부']) assert.match(foodIcon(n, '🫙'), /^<svg/);
  assert.match(foodIcon('토마토 케첩', '🍅'), /<svg[\s\S]*#d6332a/);
  assert.match(foodIcon('간장', '🫙'), /^<svg/);
  assert.match(foodIcon('달걀', '🥚'), /egg\.webp/);
  assert.match(foodIcon('무말랭이', '🫙'), /jar\.webp/);
});

test('내가 고른 이모지는 이름 규칙보다 먼저', () => {
  assert.match(foodIcon('대파', '🧅', true), /onion\.webp/);
});
