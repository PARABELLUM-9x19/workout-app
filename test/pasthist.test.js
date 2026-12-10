import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFleek, mappedBest, historyStart, rampFactor, genWeights } from '../js/pasthist.js';
import { generateRoutines } from '../js/generator.js';
import { DEFAULT_EXERCISES } from '../js/config.js';
import { makeExercise } from '../js/db.js';

const H = 'Date,Exercise,Weight(kg),Reps,Duration(s),Distance(m),Rpe,Set type,Grip type\n';
const row = (d, n, w, r, t = '일반') => `${d}T10:00:00.000Z,${n},${w},${r},-,-,-,${t},노멀\n`;
const csv = H + row('2025-06-01', '바벨 플랫 벤치 프레스', 80, 10) + row('2025-06-01', '바벨 플랫 벤치 프레스', 40, 10, '웜업')
  + row('2025-05-01', '덤벨 플랫 벤치 프레스', 22, 10) + row('2025-05-01', '풀 업', '-', 10);

test('parseFleek: 웜업 제외, 종목별 추정 1RM', () => {
  const h = parseFleek(csv);
  assert.equal(h.days, 2);
  assert.equal(h.ex['바벨 플랫 벤치 프레스'].n, 1);
  assert.equal(h.ex['바벨 플랫 벤치 프레스'].e1, 106.7);
  assert.equal(h.ex['풀 업'].e1, 0);
  assert.throws(() => parseFleek(H));
});

test('덤벨 종목은 직접 기록 우선, 없으면 바벨 환산(추정)', () => {
  const m = mappedBest(parseFleek(csv));
  assert.equal(m['덤벨 벤치프레스'].est, false);
  assert.equal(m['덤벨 벤치프레스'].w, 22);
  assert.equal(m['덤벨 플라이'].est, true);
});

test('복귀 램프: 오래 쉬면 55%에서 시작, 주마다 올라 90%까지', () => {
  const st = { pastHist: parseFleek(csv), workouts: [] };
  const now = new Date('2026-12-10');
  assert.equal(rampFactor(st, now), 0.55);
  st.workouts = [{ finished: true, date: '2026-11-01' }];
  assert.equal(rampFactor(st, now), 0.9);
  const ex = makeExercise(DEFAULT_EXERCISES.find((t) => t[0] === '덤벨 벤치프레스'));
  st.workouts = [];
  assert.equal(historyStart(st, ex, now).w, 12);
  assert.equal(historyStart({ workouts: [] }, ex, now), null);
});

test('루틴 생성: 과거 기록 없으면 그대로, 있어도 정상 생성', () => {
  const exs = DEFAULT_EXERCISES.map(makeExercise);
  const o = { equipment: ['매트', '덤벨', '벤치'], goal: '근비대', days: 7, minutes: 60 };
  const a = generateRoutines(exs, o), b = generateRoutines(exs, { ...o, pastHist: parseFleek(csv) });
  assert.deepEqual(generateRoutines(exs, o).routines.map((r) => r.items.length), a.routines.map((r) => r.items.length));
  assert.ok(b.routines.every((r) => r.items.length >= 4));
  assert.ok(genWeights(parseFleek(csv)).weak.includes('하체'));
});

import { fleekSessions, applySessions, appNameOf } from '../js/pasthist.js';
test('예전 세트를 운동 기록으로: 날짜별, 웜업 구분, 다시 넣어도 중복 없음, 없는 종목은 새로 추가', () => {
  const c = csv + row('2025-06-01', '티바로우', 40, 12) + row('2025-06-02', '야외 싸이클', '-', '-');
  const ss = fleekSessions(c);
  assert.equal(ss.length, 2);
  const st = { exercises: DEFAULT_EXERCISES.map(makeExercise), workouts: [] };
  let n = 0;
  applySessions(st, ss, () => `x${n++}`);
  applySessions(st, ss, () => `y${n++}`);
  assert.equal(st.workouts.length, 2);
  const w = st.workouts.find((x) => x.id === 'fleek-2025-06-01');
  assert.equal(w.entries[0].exerciseId, st.exercises.find((e) => e.name === '벤치프레스').id);
  assert.equal(w.entries[0].sets[1].type, 'w');
  assert.ok(st.exercises.find((e) => e.name === '티바로우' && e.custom));
  assert.equal(appNameOf('풀 업'), '풀업');
});

test('가져온 과거 운동(fleek-)은 복귀 램프 주차에 안 셈', () => {
  const st = { pastHist: parseFleek(csv), workouts: [{ id: 'fleek-2025-06-01', finished: true, date: '2025-06-01T12:00:00.000Z' }] };
  assert.equal(rampFactor(st, new Date('2026-12-10')), 0.55);
});

import { progression } from '../js/stats.js';
test('마지막 기록이 5개월 전이면 예전 무게 그대로가 아니라 55%로 다시 시작', () => {
  const ex = { id: 'sq', name: '스쿼트', kind: 'w', needs: ['헬스장'] };
  const st = { exercises: [ex], workouts: [{ id: 'fleek-2025-06-01', finished: true, date: '2025-06-01T12:00:00.000Z', entries: [{ exerciseId: 'sq', sets: [{ w: 95, r: 10, type: 'n' }] }] }] };
  const p = progression(st, ex, 10, { step: 2.5 });
  assert.equal(p.w, 52.5);
  st.workouts.push({ id: 'a', finished: true, date: new Date().toISOString(), entries: [{ exerciseId: 'sq', sets: [{ w: 52.5, r: 10, type: 'n' }] }] });
  assert.notEqual(progression(st, ex, 10, { step: 2.5 })?.w, 52.5 * 0.55); // 최근 기록이 생기면 일반 진행
});

test('rampInfo: 단계와 헬스장 모드 복귀', async () => {
  const { rampInfo } = await import('../js/pasthist.js');
  const { setGym } = await import('../js/db.js');
  const now = new Date('2026-12-10');
  const st = { pastHist: { to: '2026-01-01' }, workouts: [{ id: 'a', finished: true, date: '2026-11-25T10:00:00Z' }] };
  const r = rampInfo(st, now);
  assert.equal(r.total, 5); assert.equal(r.weeks, 2); assert.equal(Math.round(r.factor * 100), 69);
  const s = { equipment: ['매트', '덤벨'] };
  setGym(s, true); assert.ok(s.equipment.includes('헬스장') && s.equipment.includes('덤벨'));
  setGym(s, false); assert.deepEqual(s.equipment, ['매트', '덤벨']); assert.equal(s.gymHome, undefined);
});
