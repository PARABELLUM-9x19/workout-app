// 검색창 입력 중에 입력칸을 다시 그리면 한글 조합이 끊겨서 "파"가 "ㅍ ㅏ"로 쳐짐.
// 검색 입력 핸들러는 결과 영역만 바꾸고, 입력칸을 품은 화면·시트를 통째로 다시 그리면 안 됨.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../js/views/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]);

test('검색 입력 핸들러는 입력칸을 다시 그리지 않음', () => {
  let n = 0;
  for (const [f, src] of files) {
    const keys = [...src.matchAll(/<input[^>]*type="search"[^>]*data-input="(\w+)"/g)].map((m) => m[1]);
    for (const k of keys) {
      const line = src.split('\n').find((l) => new RegExp(`^\\s+${k}\\(`).test(l));
      assert.ok(line, `${f}: ${k} 핸들러 없음`);
      assert.doesNotMatch(line, /\brender\(|Sheet\(|\.blur\(/, `${f}: ${k}가 입력칸까지 다시 그림`);
      n++;
    }
  }
  assert.ok(n >= 10, `검색창 ${n}개만 찾음`);
});
