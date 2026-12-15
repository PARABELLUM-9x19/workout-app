// 식재료 아이콘: 3D 그림·한국 재료 SVG·소스병 고르기
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { foodIcon, emojiIcon, has3d, DRAWN_KEYS } from '../js/foodicon.js';
import { ICONS, shelfOf } from '../js/fridge.js';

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

test('고르기 창 아이콘은 전부 그림(3D 또는 그린 것)으로 나옴, 겹치는 것 없음', () => {
  for (const e of ICONS) assert.match(emojiIcon(e), /^<(img|svg)/, e);
  assert.equal(new Set(ICONS).size, ICONS.length);
  for (const k of DRAWN_KEYS) assert.ok(ICONS.includes(k), k);
});

test('한국 재료 이름은 그린 아이콘으로 자동, 멸치액젓은 병', () => {
  for (const n of ['김', '조미김', '김치', '깻잎', '콩나물', '가래떡', '미역', '멸치', '애호박', '팽이버섯', '그릭 요거트']) assert.match(foodIcon(n, '🫙'), /^<svg/, n);
  assert.equal(foodIcon('김', '🍙'), emojiIcon('#김'));
  assert.equal(foodIcon('멸치액젓', '🫙'), foodIcon('액젓', '🫙'));
  assert.notEqual(foodIcon('김밥', '🍙'), emojiIcon('#김'));
});

test('이름으로 3D 아이콘 짐작 (칸은 그대로)', () => {
  assert.equal(shelfOf('문어')[1], '🐙');
  assert.equal(shelfOf('바지락')[1], '🐚');
  assert.equal(shelfOf('비타민C')[1], '💊');
  assert.equal(shelfOf('감자튀김')[0], shelfOf('감자')[0]);
});
