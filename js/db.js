// 로컬 우선 저장: 브라우저 localStorage에 JSON 하나로 보관.
import { DEFAULT_EXERCISES } from './config.js';

const KEY = 'workout-app/v1';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function emptyState() {
  return {
    version: 1,
    exercises: DEFAULT_EXERCISES.map(([name, cat]) => ({ id: uid(), name, cat })),
    routines: [],
    workouts: [], // { id, date, routineId, finished, entries: [{ exerciseId, sets: [{ w, r }] }] }
    lastBackup: null,
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { console.error('저장 데이터 읽기 실패', e); }
  return emptyState();
}

export function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}
