import { test } from 'node:test';
import assert from 'node:assert/strict';
import { explain } from '../js/syncerr.js';

test('상태 코드별 이유', () => {
  assert.match(explain(401), /만료/);
  assert.match(explain(403), /권한/);
  assert.match(explain(403, true), /한도/);
  assert.match(explain(404, false, true), /Contents 쓰기/);
  assert.match(explain(404), /못 찾았/);
  assert.match(explain(422), /다른 기기/);
  assert.match(explain(500), /500/);
});
