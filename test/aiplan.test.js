import test from 'node:test';
import assert from 'node:assert/strict';
import { planInput, validatePlan, askGemini, geminiPlan, MODELS } from '../js/aiplan.js';

const plan = [
  { exerciseId: 'b', name: '덤벨 벤치프레스', w: 20, r: 8, sets: 3 },
  { exerciseId: 's', name: '사이드 레터럴 레이즈', w: 6, r: 15, sets: 3 },
];
const mk = () => ({
  exercises: [{ id: 'b', name: '덤벨 벤치프레스', part: '가슴', kind: 'w', pattern: 'push_h', needs: ['덤벨', '벤치'] }, { id: 's', name: '사이드 레터럴 레이즈', part: '어깨', kind: 'w', pattern: 'side', needs: ['덤벨'] }],
  workouts: [{ id: 'w1', date: '2026-12-10T10:00:00Z', finished: true, note: '컨디션 별로', entries: [
    { exerciseId: 'b', note: '어깨 찝힘', sets: [{ w: 8, r: 10, type: 'w' }, { w: 20, r: 8, type: 'n', rpe: 9 }] },
    { exerciseId: 'x', sets: [{ w: 5, r: 10, type: 'n' }] },
  ] }],
  body: [{ date: '2026-12-01', weight: 72 }],
  settings: { goal: '근비대', equipment: ['덤벨', '벤치'] },
});
const req = () => ({ id: 'p', type: 'plan', for: '2026-12-12', plan: structuredClone(plan), status: 'gemini', createdAt: '2026-12-11T12:00:00Z' });
const opts = [4, 6, 8, 20, 22.5, 25].map((w) => ({ w }));
const now = new Date('2026-12-11T12:00:00Z');

test('보내는 요약에 메모·세트·회복도·덤벨이 들어가고 계획 밖 종목·웜업은 빠짐', () => {
  const i = planInput(mk(), req(), { recovery: [{ part: '가슴', pct: 70 }], dbOpts: opts, now });
  assert.deepEqual(i.history.b, [{ date: '2026-12-10', sets: '20x8@9', note: '어깨 찝힘' }]);
  assert.equal(i.history.x, undefined);
  assert.deepEqual(i.workoutNotes, [{ date: '2026-12-10', note: '컨디션 별로' }]);
  assert.equal(i.recovery['가슴'], 70);
  assert.deepEqual(i.dumbbell, [4, 6, 8, 20, 22.5, 25]);
  assert.equal(i.bodyweight, 72);
  assert.equal(i.plan[0].reps, '6~10');
  assert.equal(i.plan[1].reps, '15~25');
});

const v1 = { dbOpts: opts, step: 2.5, isDb: (id) => id !== 'm' };
test('검증: 무게는 장비 칸 기준(2칸까지 올림, 내리는 건 허용), 덤벨은 맞출 수 있는 무게로, 세트 1~5', () => {
  const v = validatePlan({ note: '어깨 조심', items: {
    b: { w: 40, r: 8, sets: 3, why: '메모 어깨 찝힘 → 유지' },
    s: { w: 7.5, r: 16, sets: 9, why: '쉬웠음' },
    zz: { w: 1, r: 1, sets: 1 },
  } }, plan, v1);
  assert.equal(v.note, '어깨 조심');
  assert.deepEqual(v.items.b, { why: '메모 어깨 찝힘 → 유지', fixed: true }); // 20 → 40은 3칸 넘음
  assert.equal(v.items.s.w, 8); // 6 → 7.5는 덤벨 8로, 퍼센트는 커도 한 칸이라 허용
  assert.equal(v.items.s.r, 16);
  assert.equal(v.items.s.sets, 5);
  assert.equal(v.items.zz, undefined);
});

test('검증: 덤벨 2칸까지는 통과, 내리는 건 막지 않음', () => {
  assert.equal(validatePlan({ items: { b: { w: 25 } } }, plan, v1).items.b.w, 25); // 20 → 22.5 → 25
  assert.equal(validatePlan({ items: { b: { w: 8 } } }, plan, v1).items.b.w, 8);
});

test('검증: 덤벨 아닌 종목은 step 단위로 맞추고 2칸까지', () => {
  const mp = [{ exerciseId: 'm', name: '머신', w: 40, r: 10, sets: 3 }];
  assert.equal(validatePlan({ items: { m: { w: 44 } } }, mp, v1).items.m.w, 45); // 2.5 단위 반올림, 2칸
  assert.equal(validatePlan({ items: { m: { w: 50 } } }, mp, v1).items.m.fixed, true); // 4칸
});

test('검증: 상한은 실제로 든 무게(last) 기준, 앱이 이미 올린 계획 무게에서 2칸 더 못 감', () => {
  const mp = [{ exerciseId: 'm', name: '머신', w: 45, last: 40, r: 10, sets: 3 }];
  assert.equal(validatePlan({ items: { m: { w: 45 } } }, mp, v1).items.m.w, undefined); // 계획 그대로
  assert.equal(validatePlan({ items: { m: { w: 50 } } }, mp, v1).items.m.fixed, true); // 40에서 4칸
  assert.equal(validatePlan({ items: { m: { w: 42.5 } } }, mp, v1).items.m.w, 42.5); // 내리는 건 허용
});

test('검증: 하루 세트 합이 줄면 세트는 원래대로', () => {
  const v = validatePlan({ items: { b: { w: 20, r: 8, sets: 2 }, s: { w: 6, r: 15, sets: 3 } } }, plan, v1);
  assert.equal(v.items.b.sets, undefined);
});

test('검증: 형식이 틀리면 에러', () => {
  assert.throws(() => validatePlan(null, plan));
  assert.throws(() => validatePlan({ items: { q: {} } }, plan));
});

const ok = (obj) => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }) });
const fail = (status) => ({ ok: false, status, json: async () => ({}) });

test('키 1이 막히면 키 2로', async () => {
  const seen = [];
  const fetchImpl = async (url, o) => { seen.push([url.includes(MODELS[0]), o.headers['x-goog-api-key']]); return o.headers['x-goog-api-key'] === 'k1' ? fail(429) : ok({ items: {} }); };
  const out = await askGemini({}, ['k1', 'k2', 'k3'], { fetchImpl });
  assert.equal(out.key, 2);
  assert.deepEqual(seen, [[true, 'k1'], [true, 'k2']]);
});

test('성공하면 요청은 done, 내일 계획에 제미나이 표시', async () => {
  const s = mk(), r = req();
  const fetchImpl = async () => ok({ note: '가슴 유지', items: { b: { w: 20, r: 8, sets: 3, why: '어깨 찝힘 메모라 유지' } } });
  const res = await geminiPlan(s, r, { dbOpts: opts, now }, { keys: ['k1'], fetchImpl });
  assert.ok(res);
  assert.equal(r.status, 'done');
  assert.equal(s.settings.aiPlan.date, '2026-12-12');
  assert.match(s.settings.aiPlan.by, /^gemini:/);
  assert.equal(s.settings.aiPlan.items.b.why, '어깨 찝힘 메모라 유지');
});

test('키가 다 실패하면 예약 처리로 돌림(queued), 계획은 안 바뀜', async () => {
  const s = mk(), r = req();
  const res = await geminiPlan(s, r, { dbOpts: opts, now }, { keys: ['k1', 'k2'], fetchImpl: async () => fail(500) });
  assert.equal(res, null);
  assert.equal(r.status, 'queued');
  assert.equal(s.settings.aiPlan, undefined);
});

test('생각 끄기를 400으로 거부하면 켠 채로 다시', async () => {
  const bodies = [];
  const fetchImpl = async (url, o) => { bodies.push(o.body); return bodies.length === 1 ? fail(400) : ok({ items: {} }); };
  const out = await askGemini({}, ['k1'], { fetchImpl });
  assert.equal(out.key, 1);
  assert.ok(bodies[0].includes('thinkingBudget') && !bodies[1].includes('thinkingBudget'));
});
