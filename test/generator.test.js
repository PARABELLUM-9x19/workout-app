import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateRoutines } from '../js/generator.js';
import { DEFAULT_EXERCISES, MUSCLES, muscleLoad } from '../js/config.js';
import { makeExercise } from '../js/db.js';

test('매일 전신 벌크업 60분: 팔 위주 구성과 주간 세트', () => {
  const ex = DEFAULT_EXERCISES.map(makeExercise);
  const byId = Object.fromEntries(ex.map((e) => [e.id, e]));
  const { routines } = generateRoutines(ex, { equipment: ['매트', '덤벨', '벤치', '복근롤러'], goal: '근비대', days: 7, minutes: 60, split: 'full' });
  const day = (name) => Object.fromEntries(routines.find((r) => r.name === name).items.map((i) => [byId[i.exerciseId].name, `${i.sets}x${i.reps}`]));
  const A = day('전신 A'), B = day('전신 B');
  assert.equal(A['해머컬'], '2x12');
  assert.equal(A['덤벨 카프 레이즈'], '3x15');
  assert.equal(A['덤벨 벤치프레스'].split('x')[1], '8'); // 상체 복합 저반복
  assert.equal(A['고블릿 스쿼트'].split('x')[1], '12'); // 하체는 덤벨 무게 한계라 12
  assert.equal(B['오버헤드 트라이셉스 익스텐션'], '2x12');
  assert.equal(B['라잉 트라이셉스 익스텐션'], undefined);
  const w = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  for (const r of routines) for (const i of r.items) for (const [m, f] of Object.entries(muscleLoad(byId[i.exerciseId]))) w[m] += (i.sets * f * 7) / routines.length;
  assert.ok(w.이두 > 17 && w.이두 <= 18, `이두 ${w.이두}`);
  assert.ok(Math.abs(w.삼두 - 15.2) < 0.1, `삼두 ${w.삼두}`);
  assert.ok(Math.abs(w.종아리 - 7) < 0.1, `종아리 ${w.종아리}`);
});

test('모든 목표·횟수·시간 조합에서 생성이 에러 없이 됨 (커팅 유산소 포함)', () => {
  const ex = DEFAULT_EXERCISES.map(makeExercise);
  for (const goal of ['근비대', '근력', '체력']) for (const days of [2, 3, 4, 5, 6, 7]) for (const minutes of [20, 30, 45, 60]) for (const split of ['full', 'split']) for (const equipment of [['매트'], ['매트', '덤벨', '벤치', '복근롤러']]) {
    const { routines } = generateRoutines(ex, { equipment, goal, days, minutes, split });
    assert.ok(routines.length >= 2);
  }
});

import { rotate, ROTATE_DAYS } from '../js/rotate.js';
import { emptyState } from '../js/db.js';

test('4주마다 고립 종목만 같은 근육 다른 종목으로 교체', () => {
  const s = emptyState();
  const added = ['인클라인 사이드 레터럴 레이즈', '체스트 서포티드 리어 델트 플라이', '싱글레그 덤벨 카프 레이즈'];
  s.exercises = s.exercises.filter((e) => !added.includes(e.name)); // 예전 사용자: 새 종목이 목록에 없음
  const id = (n) => s.exercises.find((e) => e.name === n).id;
  s.routines = [
    { id: 'a', name: 'A', items: [{ exerciseId: id('고블릿 스쿼트'), sets: 2, reps: 10 }, { exerciseId: id('해머컬'), sets: 2, reps: 12 }, { exerciseId: id('사이드 레터럴 레이즈'), sets: 4, reps: 12 }, { exerciseId: id('덤벨 카프 레이즈'), sets: 3, reps: 12 }] },
    { id: 'c', name: 'C', items: [{ exerciseId: id('인클라인 덤벨 컬'), sets: 2, reps: 12 }, { exerciseId: id('오버헤드 트라이셉스 익스텐션'), sets: 2, reps: 12 }, { exerciseId: id('사이드 레터럴 레이즈'), sets: 2, reps: 12 }] },
  ];
  s.workouts = [{ id: 'w', date: '2026-12-01T10:00:00.000Z', finished: true, entries: [{ exerciseId: id('라잉 트라이셉스 익스텐션'), sets: [] }] }];
  const names = () => s.routines.map((r) => r.items.map((i) => s.exercises.find((e) => e.id === i.exerciseId).name));
  assert.equal(rotate(s, '2026-12-06'), true); // 처음: 셈만 시작
  assert.equal(s.settings.rotatedAt, '2026-12-06');
  const before = JSON.stringify(names());
  assert.equal(rotate(s, '2027-01-02'), false); // 27일: 아직
  assert.equal(JSON.stringify(names()), before);
  assert.equal(rotate(s, '2027-01-03'), true); // 28일
  const [A, C] = names();
  assert.equal(A[0], '고블릿 스쿼트'); // 큰 종목 그대로
  assert.equal(A[1], '덤벨컬');
  assert.equal(C[0], '해머컬'); // A에서 빠진 해머컬이 C로
  assert.equal(C[1], '덤벨 킥백'); // 라잉은 최근에 했으니 안 한 킥백 먼저
  assert.equal(A[3], '싱글레그 덤벨 카프 레이즈'); // 새 종목은 종목 목록에 추가
  assert.ok(A[2] !== C[2] && [A[2], C[2]].includes('인클라인 사이드 레터럴 레이즈'));
  assert.equal(s.exercises.filter((e) => e.name === '싱글레그 덤벨 카프 레이즈').length, 1);
  assert.deepEqual(s.routines[0].items.map((i) => i.sets), [2, 2, 4, 3]); // 세트·횟수 유지
  assert.equal(s.settings.rotateNote.date, '2027-01-03');
  assert.equal(ROTATE_DAYS, 28);
});

test('운동 중이면 교체 안 함', () => {
  const s = emptyState();
  s.routines = [{ id: 'a', name: 'A', items: [{ exerciseId: s.exercises.find((e) => e.name === '해머컬').id, sets: 2, reps: 12 }] }];
  s.settings.rotatedAt = '2026-11-01';
  s.workouts = [{ id: 'w', date: '2026-12-06T10:00:00.000Z', finished: false, entries: [] }];
  assert.equal(rotate(s, '2026-12-06'), false);
});
