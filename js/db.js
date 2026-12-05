// 로컬 우선 저장: 브라우저 localStorage에 JSON 하나로 보관.
import { DEFAULT_EXERCISES, DEFAULT_SETTINGS } from './config.js';

const KEY = 'workout-app/v1';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const makeExercise = ([name, part, needs, kind, pattern, harder]) => ({
  id: uid(), name, part, needs: needs ? needs.split('+') : [], kind, pattern, harder: harder ?? null, note: '',
});

export function emptyState() {
  return {
    version: 2,
    exercises: DEFAULT_EXERCISES.map(makeExercise),
    routines: [], // { id, name, items: [{ exerciseId, sets, reps }] }  (시간형은 reps가 초)
    workouts: [], // { id, date, end, routineId, finished, note, entries: [{ exerciseId, target, sets: [{ w, r, type, rpe, pr }] }] }
    body: [], // { id, date, weight, fat }
    settings: { ...DEFAULT_SETTINGS },
    lastBackup: null,
  };
}

// 예전 버전 데이터를 현재 구조로 올림. 백업 불러오기에도 씀.
export function migrate(s) {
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
  s.settings = { ...DEFAULT_SETTINGS, ...s.settings };
  return s;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { console.error('저장 데이터 읽기 실패', e); }
  return emptyState();
}

export function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

// 내 장비로 할 수 있는 종목인지 (맨몸은 항상 가능)
export const canDo = (ex, equipment) => (ex.needs ?? []).every((n) => equipment.includes(n));
export const equipLabel = (ex) => (ex.needs?.length ? ex.needs.join('+') : '맨몸');
