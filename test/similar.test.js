// 표기만 다른 재료(사이시옷·띄어쓰기·자주 틀리는 표기)는 같은 재료로, 애매하게 비슷한 건 "같은 거야?"로 물음
import test from 'node:test';
import assert from 'node:assert/strict';
import { sameIngr, findIngr, isStaple, pantryMatch, similarStock, notSame, syncLinks, searchPantry } from '../js/ingredients.js';

test('사이시옷·띄어쓰기 차이는 같은 재료', () => {
  for (const [a, b] of [['고추가루', '고춧가루'], ['후추가루', '후춧가루'], ['깨잎', '깻잎'], ['고추 가루', '고춧가루'], ['청양 고추가루', '청양고춧가루'], ['다진 마늘', '다진마늘']]) assert.ok(sameIngr(a, b), `${a} = ${b}`);
  assert.equal(findIngr('고추가루').name, '고춧가루'); // 전엔 고추(생)로 잡혔음
  assert.equal(findIngr('깨잎').name, '잎채소');
  assert.ok(isStaple('고추가루'));
});

test('자주 틀리는 표기는 동의어', () => {
  for (const [a, b] of [['소세지', '소시지'], ['쭈꾸미', '주꾸미'], ['샐러리', '셀러리'], ['오뎅', '어묵'], ['마요네스', '마요네즈'], ['모차렐라 치즈', '모짜렐라'], ['돈까스', '돈가스']]) assert.ok(sameIngr(a, b), `${a} = ${b}`);
  assert.equal(findIngr('소세지').name, '닭가슴살 소시지');
});

test('원래 다른 재료는 그대로 다름', () => {
  for (const [a, b] of [['마늘', '마늘종'], ['버터', '땅콩버터'], ['우유', '아몬드우유'], ['소금', '후추'], ['고추', '고춧가루'], ['고추', '고추장'], ['밥', '현미밥'], ['맛살', '맛술'], ['토마토', '토마토소스']]) assert.ok(!sameIngr(a, b), `${a} ≠ ${b}`);
  assert.equal(findIngr('버섯볶음').name, '버섯');
});

test('재고 검색도 표기 차이 무시', () => {
  assert.deepEqual(searchPantry([{ id: 'a', name: '고춧가루' }], '고추가루').map((x) => x.name), ['고춧가루']);
});

test('레시피 고추가루가 재고 고춧가루랑 이어짐', () => {
  assert.ok(pantryMatch({ name: '태양초 고춧가루' }, '고추가루') || pantryMatch({ name: '고춧가루' }, '고추가루'));
});

const st = (...names) => ({ pantry: names.map((name, i) => ({ id: `p${i}`, name, qty: 1, unit: '개' })) });

test('비슷한 이름 재고를 찾아 물음', () => {
  assert.equal(similarStock(st('양파', '돼지고기 앞다리살'), '돼지고기')?.name, '돼지고기 앞다리살'); // 한쪽이 품음
  assert.equal(similarStock(st('양파', '파프리카'), '빨간 파프리카')?.name, '파프리카');
  assert.equal(similarStock(st('양송이버섯'), '양송이 버섯 슬라이스')?.name, '양송이버섯');
  assert.equal(similarStock(st('앞다리살'), '돼지고기')?.name, '앞다리살'); // 영양표에서 같은 재료(돼지고기)
  assert.equal(similarStock(st('모짜렐라치즈'), '슈레드 모짜렐라')?.name, '모짜렐라치즈');
});

test('이미 이어졌거나 영양표가 다르다고 아는 건 안 물음', () => {
  assert.equal(similarStock(st('고춧가루'), '고추가루'), null); // 이미 같은 재료
  assert.equal(similarStock(st('땅콩버터'), '버터'), null);
  assert.equal(similarStock(st('대파'), '양파'), null); // 두 글자 한 글자 차이는 안 침
  assert.equal(similarStock(st('소금'), '후추'), null);
  assert.equal(similarStock(st('상추'), '소금'), null); // 양념
});

test('아니라고 하면 다시 안 물음, 다 먹고 다시 사도', () => {
  const s = st('마늘종');
  assert.equal(similarStock(s, '마늘')?.name, '마늘종');
  notSame(s, '마늘종', '마늘');
  assert.equal(similarStock(s, '마늘'), null);
  s.pantry = [];
  syncLinks(s);
  assert.deepEqual(s.ingrLinks, [{ id: '마늘종', name: '마늘종', no: ['마늘'] }]);
  s.pantry = [{ id: 'n', name: '마늘종', qty: 1, unit: '봉' }];
  assert.equal(similarStock(s, '마늘'), null);
});

test('짧은 이름 한 글자 차이는 다른 재료일 때가 많아서 안 물음', () => {
  assert.equal(similarStock(st('양송이'), '새송이'), null);
  assert.equal(similarStock(st('뒷다리'), '앞다리'), null);
  assert.equal(similarStock(st('파프리가'), '파프리카')?.name, '파프리가'); // 네 글자 오타는 물음
});
