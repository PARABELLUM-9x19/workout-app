// 로컬 우선 저장: 브라우저 localStorage에 JSON 하나로 보관.
import { DEFAULT_EXERCISES, DEFAULT_SETTINGS, hyperReps } from './config.js';
import { check } from './single.js';
import { POPULAR } from './popular-recipes.js';
import { syncLinks } from './ingredients.js';

export const KEY = 'workout-app/v1';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const makeExercise = ([name, part, needs, kind, pattern, harder]) => ({
  id: uid(), name, part, needs: needs ? needs.split('+') : [], kind, pattern, harder: harder ?? null, note: '',
});

export function emptyState() {
  return {
    version: 6,
    exercises: DEFAULT_EXERCISES.map(makeExercise),
    routines: [], // { id, name, items: [{ exerciseId, sets, reps }] }  (시간형은 reps가 초)
    workouts: [], // { id, date, end, routineId, finished, note, entries: [{ exerciseId, target, sets: [{ w, r, type, rpe, pr }] }] }
    body: [], // { id, date, weight, fat }
    meals: [], // { id, date: 'YYYY-MM-DD', slot, name, serving, kcal, p, c, f, qty }
    water: [], // { id, date: 'YYYY-MM-DD', ml, at }
    vitamin: [], // { id, date } 비타민 먹은 날
    foods: [], // 내가 등록한 메뉴 { id, name, serving, kcal, p, c, f }
    aiReqs: [], // AI 요청 { id, type: photo|recipe, createdAt, status: sent|done|error, ..., result }
    recipes: [], // 레시피북 { ..., uses, mine?: 내 버전 재료 [{name, qty, unit}] }
    myIngr: [], // 라벨 값으로 넣은 내 재료 { id, name, unit, per1: { kcal, p, c, f, w } } (그 단위 1당)
    settings: { ...DEFAULT_SETTINGS },
    lastBackup: null,
  };
}

// 예전 버전 데이터를 현재 구조로 올림. 백업 불러오기에도 씀.
export function migrate(s) {
  const from = s.version;
  // 체스트 서포티드 로우 → 인클라인 원암 덤벨로우 (2026-12-10): 이름만 바꿈, id 그대로라 기록·루틴 유지
  for (const e of s.exercises ?? []) if (e.name === '체스트 서포티드 로우') e.name = '인클라인 원암 덤벨로우';
  if (s.version === 1) {
    const known = Object.fromEntries(DEFAULT_EXERCISES.map((t) => [t[0], t]));
    s.exercises = s.exercises.map(({ cat, ...x }) => {
      const t = known[x.name];
      return t ? { ...makeExercise(t), id: x.id } : { ...x, part: cat || '기타', needs: [], kind: 'w', pattern: null, harder: null, note: '', custom: true };
    });
    // 새 기본 종목 중 없는 것 추가
    const have = new Set(s.exercises.map((x) => x.name));
    s.exercises.push(...DEFAULT_EXERCISES.filter((t) => !have.has(t[0])).map(makeExercise));
    s.routines = s.routines.map(({ exerciseIds, ...r }) => ({ ...r, items: exerciseIds.map((exerciseId) => ({ exerciseId, sets: 3, reps: 10 })) }));
    s.workouts.forEach((w) => { w.note ??= ''; w.entries.forEach((e) => e.sets.forEach((x) => (x.type ??= 'n'))); });
    s.body = [];
    s.version = 2;
    s.settings = { ...s.settings, onboarded: true };
  }
  if (s.version === 2) {
    // 새로 생긴 기본 종목 추가 (벤치, 복근 롤러 등)
    const have = new Set(s.exercises.map((x) => x.name));
    s.exercises.push(...DEFAULT_EXERCISES.filter((t) => !have.has(t[0])).map(makeExercise));
    const bench = s.exercises.find((x) => x.name === '덤벨 벤치프레스' && !x.custom);
    if (bench) bench.needs = ['덤벨', '벤치'];
    s.version = 3;
  }
  if (s.version === 3) {
    // 사용자 확인: 0.5kg 원판 없음, 잠금 장치는 항상 끼움
    const db = s.settings?.db;
    if (db) { db.plates = db.plates.filter((p) => p.w !== 0.5); db.lock ??= 2.5; }
    s.version = 4;
  }
  if (s.version === 4) {
    // 기본 휴식 60초 → 120초 (루틴 원칙 2~3분). 직접 바꾼 값은 그대로
    if (s.settings?.rest === 60) s.settings.rest = 120;
    s.version = 5;
  }
  if (s.version === 5) {
    // 식단 기록 추가
    s.meals ??= []; s.foods ??= [];
    s.aiReqs ??= []; s.recipes ??= [];
    s.version = 6;
  }
  seedPopular(s);
  s.myIngr ??= [];
  s.vitamin ??= []; // 비타민 체크 (버전 안 올림)
  s.water ??= []; // 물 기록 (버전 안 올림: 예전 앱도 백업을 읽을 수 있게)
  s.settings = { ...DEFAULT_SETTINGS, ...s.settings };
  // 벌크업 횟수 저반복·고반복 구분(2026-12-07): 예전 기본값(복합 10, 고립 12) 그대로인 항목만 바꿈. 직접 바꾼 횟수는 둠
  if (!s.settings.repsV && from >= 6 && s.settings.goal === '근비대') {
    const ex = Object.fromEntries(s.exercises.map((e) => [e.id, e]));
    const ISO = new Set(['side', 'rear', 'bi', 'tri', 'calf', 'core']);
    for (const r of s.routines) for (const it of r.items ?? []) {
      const e = ex[it.exerciseId];
      if (e?.kind === 'w' && it.reps === (ISO.has(e.pattern) ? 12 : 10)) it.reps = hyperReps(e);
    }
    s.settings.repsV = 2;
  }
  // 문틀 철봉 설치(2026-12-17): 기존 사용자 장비에 풀업바 한 번만 추가. 이후 끄면 그대로 둠
  if (!s.settings.barV) {
    if (!s.settings.equipment.includes('풀업바')) s.settings.equipment = [...s.settings.equipment, '풀업바'];
    if (s.settings.gymHome && !s.settings.gymHome.includes('풀업바')) s.settings.gymHome = [...s.settings.gymHome, '풀업바'];
    s.settings.barV = 1;
  }
  // 횟수 고반복 15→20 (2026-12-18): 측면·후면 어깨·종아리 기본 15였던 것만 20으로
  if (s.settings.repsV === 2 && s.settings.goal === '근비대') {
    const ex = Object.fromEntries(s.exercises.map((e) => [e.id, e]));
    for (const r of s.routines) for (const it of r.items ?? []) if (ex[it.exerciseId]?.kind === 'w' && it.reps === 15 && hyperReps(ex[it.exerciseId]) === 20) it.reps = 20;
    s.settings.repsV = 3;
  }
  // 철봉 단계 반영 (2026-12-18): 덤벨 풀오버 → 네거티브 풀업, 디클라인 싯업 → 행잉 니 레이즈. 기록·무게 이력은 그대로, 루틴 종목만 바꿈
  if (!s.settings.barRoutineV && s.settings.equipment.includes('풀업바')) {
    s.settings.barRoutineV = 1;
    const by = Object.fromEntries(s.exercises.map((e) => [e.name, e]));
    const swaps = [];
    for (const [a, b] of [['덤벨 풀오버', '네거티브 풀업'], ['디클라인 싯업', '행잉 니 레이즈']]) {
      if (!by[a] || !s.routines.some((r) => r.items?.some((it) => it.exerciseId === by[a].id))) continue;
      if (!by[b]) { const t = DEFAULT_EXERCISES.find((x) => x[0] === b); by[b] = makeExercise(t); s.exercises.push(by[b]); }
      for (const r of s.routines) for (const it of r.items ?? []) if (it.exerciseId === by[a].id) {
        it.exerciseId = by[b].id; it.reps = b === '네거티브 풀업' ? 5 : 10;
        if (!swaps.some((x) => x[0] === a)) swaps.push([a, b]);
      }
    }
    if (swaps.length) s.settings.barNote = { date: new Date().toISOString().slice(0, 10), swaps };
  }
  return s;
}

// 기본 내장 인기 레시피를 레시피북에 한 번씩만 넣음 (id별로 기록 → 지워도 다시 안 생김, 같은 제목이 이미 있으면 건너뜀, 내 레시피는 안 건드림)
export function seedPopular(s) {
  s.recipes ??= [];
  const done = new Set(s.settings?.popSeeded ?? []);
  const fresh = POPULAR.filter((r) => !done.has(r.id));
  if (!fresh.length) return;
  for (const r of fresh) if (!s.recipes.some((x) => x.title === r.title)) s.recipes.push(structuredClone(r));
  s.settings = { ...s.settings, popSeeded: [...done, ...fresh.map((r) => r.id)] };
}

export function load() {
  localStorage.removeItem('hordeJobs'); // 지운 AI Horde 아이콘 기능이 남긴 작업 목록
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { console.error('저장 데이터 읽기 실패', e); }
  return emptyState();
}

export function save(state) {
  if (!check()) return; // 다른 창이 주인이면 저장 안 함 (single.js)
  syncLinks(state); // 직접 한 레시피 연결·대분류를 제품 이름으로 기억하고 새로 산 칸에 붙임
  state.savedAt = new Date().toISOString();
  localStorage.setItem(KEY, JSON.stringify(state));
}

// 내 장비로 할 수 있는 종목인지 (맨몸은 항상 가능)
export const canDo = (ex, equipment) => (ex.needs ?? []).every((n) => equipment.includes(n) || (n === '의자' && equipment.includes('벤치')));
export const equipLabel = (ex) => (ex.needs?.length ? ex.needs.join('+') : '맨몸');

// 같은 동작 패턴(없으면 같은 부위)이고 내 장비로 되는 다른 종목. 부위까지 같은 것·기록 방식이 같은 것 먼저
export function alternatives(ex, all, equipment, n = 4, skip = []) {
  if (!ex) return [];
  const same = (x) => (ex.pattern ? x.pattern === ex.pattern : x.part === ex.part);
  return all.filter((x) => x.id !== ex.id && !skip.includes(x.id) && same(x) && canDo(x, equipment))
    .sort((a, b) => (b.part === ex.part) - (a.part === ex.part) || (b.kind === ex.kind) - (a.kind === ex.kind))
    .slice(0, n);
}

// 헬스장 모드: 가는 날 헬스장 장비를 켬. 홈트 장비는 gymHome에 보관했다가 끄면 그대로 복귀
export const GYM_EQUIP = ['헬스장', '벤치', '풀업바', '매트'];
export function setGym(st, on) {
  if (on && !st.gymHome) {
    st.gymHome = [...st.equipment];
    st.equipment = [...new Set([...st.equipment, ...GYM_EQUIP])];
  } else if (!on && st.gymHome) {
    st.equipment = st.gymHome;
    delete st.gymHome;
  }
}
