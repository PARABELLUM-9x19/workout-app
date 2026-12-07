// 종목 메모에 단 질문 → AI 답변 (entries[].noteReply). 형식: docs/ai-requests.md `ex_note`
// 요청 id는 운동·종목으로 고정: 여러 기기가 만들어도 하나로 겹치고, 처리 쪽이 미리 답을 올려둘 수도 있음

// 물음표, ~냐/~까/~건가, 어디·어떻게·뭐가, 설명·알려·적어 달라는 말
const Q = /[?？]|[냐까](?=[\s.,!~ㅋㅎ]|$)|건가|인가|나요|어디|어떻게|뭐가|뭔지|모르겠|설명|알려|적어\s*주|해\s*주(?:세|삼|셈|라|라고)/;
export const isQuestion = (note) => Q.test(String(note ?? ''));

export const noteReqId = (woId, exId) => `exnote-${woId}-${exId}`;
const DAYS = 14;

// 끝난 운동(최근 2주)의 질문 메모 중 아직 답도 요청도 없는 것 → 새 요청 (status queued, 동기화가 올림)
export function noteRequests(state, now = new Date()) {
  const have = new Set((state.aiReqs ?? []).map((r) => r.id));
  const from = new Date(now - DAYS * 864e5).toISOString();
  const name = (id) => state.exercises.find((x) => x.id === id)?.name ?? '';
  const out = [];
  for (const wo of state.workouts) {
    if (!wo.finished || wo.date < from) continue;
    for (const e of [...wo.entries, ...(wo.left ?? []).map((x) => x.e)]) {
      const id = noteReqId(wo.id, e.exerciseId);
      if (!e.note || e.noteReply || have.has(id) || !isQuestion(e.note)) continue;
      have.add(id);
      out.push({ id, type: 'ex_note', createdAt: now.toISOString(), woId: wo.id, exerciseId: e.exerciseId, date: wo.date.slice(0, 10),
        exercise: name(e.exerciseId), note: e.note, sets: (e.sets ?? []).filter((x) => x.type !== 'w').map((x) => `${x.w}x${x.r}`).join(', '), status: 'queued' });
    }
  }
  return out;
}

// 답 받으면 그 메모에 붙임. 질문이 아니었으면(빈 답) 아무것도 안 함
export function applyNoteReply(state, r) {
  const reply = String(r.result?.reply ?? '').trim();
  const wo = state.workouts.find((w) => w.id === r.woId);
  const e = wo && [...wo.entries, ...(wo.left ?? []).map((x) => x.e)].find((x) => x.exerciseId === r.exerciseId);
  if (!e || !reply) return false;
  e.noteReply = reply;
  return true;
}
