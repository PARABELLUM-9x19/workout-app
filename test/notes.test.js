import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isQuestion, noteRequests, applyNoteReply, noteReqId } from '../js/notes.js';

test('질문 메모만 골라냄', () => {
  for (const q of ['허벅지에 힘들어가는데 맞냐? 무게는 좀 가벼운듯', '승모 좀 쓰이는건가? 동작 아직 어려움', '이거 어디타겟인지도 적어주삼', 'ㄱㅊ 무게 올릴까', '이런거 돔 운동 설명 좀 해주셈', '12키로 아직 가볍 어떻게 타겟하는지 좀 더 해봐야할듯'])
    assert.ok(isQuestion(q), q);
  for (const n of ['무게 올려도 될듯', '원 암으로 햐야할듯 영쪽 컨트롤이랑 세팅이 안됨', '무개보다 갯수를 많이치게 해야할듯 자극으로 할려면', ''])
    assert.ok(!isQuestion(n), n);
});

const st = () => ({
  exercises: [{ id: 'a', name: '덤벨 풀오버' }, { id: 'b', name: '덤벨 컬' }],
  aiReqs: [],
  workouts: [
    { id: 'w1', date: '2026-12-07T10:00:00Z', finished: true, entries: [
      { exerciseId: 'a', note: '이거 어디 타겟이냐?', sets: [{ w: 8, r: 15, type: 'n' }, { w: 4, r: 8, type: 'w' }] },
      { exerciseId: 'b', note: '무게 올려도 될듯', sets: [] }],
      left: [{ e: { exerciseId: 'b', note: '왜 못했지?', sets: [] } }] },
    { id: 'w0', date: '2026-11-01T10:00:00Z', finished: true, entries: [{ exerciseId: 'a', note: '맞냐?', sets: [] }] },
    { id: 'w2', date: '2026-12-08T10:00:00Z', finished: false, entries: [{ exerciseId: 'a', note: '맞냐?', sets: [] }] },
  ],
});

test('끝난 운동 최근 2주 질문 메모만 요청, 한 번만', () => {
  const s = st();
  const r = noteRequests(s, new Date('2026-12-08T00:00:00Z'));
  assert.deepEqual(r.map((x) => x.id), [noteReqId('w1', 'a'), noteReqId('w1', 'b')]);
  assert.equal(r[0].sets, '8x15');
  assert.equal(r[0].exercise, '덤벨 풀오버');
  assert.equal(r[0].status, 'queued');
  s.aiReqs.push(...r);
  assert.equal(noteRequests(s, new Date('2026-12-08T00:00:00Z')).length, 0);
});

test('답 붙이기: 빈 답이면 안 붙임, 안 한 종목 메모에도 붙음', () => {
  const s = st();
  assert.ok(applyNoteReply(s, { woId: 'w1', exerciseId: 'a', result: { reply: '가슴·등 둘 다' } }));
  assert.equal(s.workouts[0].entries[0].noteReply, '가슴·등 둘 다');
  assert.ok(!applyNoteReply(s, { woId: 'w1', exerciseId: 'a', result: { reply: '' } }));
  assert.equal(s.workouts[0].entries[0].noteReply, '가슴·등 둘 다');
  s.workouts[0].entries = [s.workouts[0].entries[0]];
  assert.ok(applyNoteReply(s, { woId: 'w1', exerciseId: 'b', result: { reply: 'ㅇㅇ' } }));
  assert.equal(s.workouts[0].left[0].e.noteReply, 'ㅇㅇ');
  assert.equal(noteRequests(s, new Date('2026-12-08T00:00:00Z')).length, 0);
});
