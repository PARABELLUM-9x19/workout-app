import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekHeat, MUSCLE_POLY } from '../js/stats.js';
import { alternatives, makeExercise } from '../js/db.js';
import { DEFAULT_EXERCISES, MUSCLES } from '../js/config.js';
import { presetEquipment, generateRoutines } from '../js/generator.js';
import { mergeStates } from '../js/merge.js';

const exs = DEFAULT_EXERCISES.map(makeExercise);
const by = (n) => exs.find((e) => e.name === n);
const wo = (date, entries) => ({ id: date, date, end: date, finished: true, entries });
const mk = (workouts) => ({ exercises: exs, workouts, settings: {} });
const now = new Date('2026-12-09T12:00:00'); // 수요일 (월요일 시작 주)

test('weekHeat: 주동 1, 보조 0.5, 이번 주(월~)만 셈', () => {
  const bench = by('덤벨 벤치프레스');
  const s = mk([
    wo('2026-12-07T10:00:00', [{ exerciseId: bench.id, sets: [{ w: 10, r: 8, type: 'w' }, { w: 20, r: 8, type: 'n' }, { w: 20, r: 8, type: 'n' }] }]), // 월: 웜업 빼고 2세트
    wo('2026-12-06T10:00:00', [{ exerciseId: bench.id, sets: [{ w: 20, r: 8, type: 'n' }] }]), // 지난주 일요일: 제외
  ]);
  const h = weekHeat(s, now);
  assert.equal(h.sets.가슴, 2);
  assert.equal(h.sets.삼두, 1);
  assert.equal(h.sets.전면어깨, 1);
  assert.equal(h.sets.등, 0);
  assert.equal(h.level.가슴, 2 / 10);
  assert.equal(h.poly.chest, 0.2);
  assert.equal(h.poly.quadriceps, 0);
  assert.equal(h.total, 4);
});

test('weekHeat: 권장 세트 넘으면 농도 1, 같은 다각형은 큰 값, 기록 없어도 안 터짐', () => {
  const lat = by('사이드 레터럴 레이즈'), press = by('덤벨 숄더프레스');
  const sets = (n) => Array.from({ length: n }, () => ({ w: 5, r: 12, type: 'n' }));
  const h = weekHeat(mk([wo('2026-12-08T10:00:00', [{ exerciseId: lat.id, sets: sets(12) }, { exerciseId: press.id, sets: sets(2) }])]), now);
  assert.equal(h.level.측면어깨, 1);
  assert.equal(h.poly.front_deltoids, 1); // 측면(1) vs 전면(0.1)
  assert.equal(h.poly.back_deltoids, 1);
  assert.equal(weekHeat(mk([]), now).total, 0);
  assert.ok(MUSCLES.every((m) => MUSCLE_POLY[m]?.length));
});

test('alternatives: 같은 패턴, 내 장비로 가능한 것만, 자기 자신·제외 목록 빼고', () => {
  const ex = by('덤벨컬');
  const a = alternatives(ex, exs, ['덤벨'], 4);
  assert.ok(a.length > 0 && a.length <= 4);
  assert.ok(a.every((x) => x.pattern === 'bi' && x.id !== ex.id && x.needs.every((n) => n === '덤벨')));
  assert.ok(!alternatives(ex, exs, ['덤벨'], 4, [by('해머컬').id]).some((x) => x.name === '해머컬'));
  assert.deepEqual(alternatives(null, exs, []), []);
});

test('빠른 루틴: 장비·목표·시간 칩 값으로 기존 generator가 루틴을 만듦', () => {
  assert.deepEqual(presetEquipment('맨몸'), ['매트']);
  assert.ok(presetEquipment('덤벨', ['벤치', '덤벨']).includes('벤치'));
  for (const eq of ['맨몸', '덤벨', '밴드']) for (const goal of ['근비대', '근력', '체력']) {
    const r = generateRoutines(exs, { equipment: presetEquipment(eq), goal, days: 3, minutes: 30, split: 'full' });
    assert.ok(r.routines.some((x) => x.items.length), `${eq} ${goal}`);
  }
});

test('동기화 합치기: 즐겨찾기는 양쪽 합치고 한쪽이 뺀 건 뺌', () => {
  const st = (favs, extra = {}) => ({ exercises: [], routines: [], workouts: [], body: [], settings: { favs }, savedAt: '2026-12-01', ...extra });
  const out = mergeStates(st(['a', 'b']), st(['a', 'b', 'c']), st(['a', 'd']));
  assert.deepEqual(out.settings.favs.sort(), ['a', 'c', 'd']); // b는 저장소가 뺌
  assert.deepEqual(mergeStates(undefined, st(['x']), st(undefined, { settings: {} })).settings.favs, ['x']);
});
