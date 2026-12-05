// 내보내기 / 가져오기
import { migrate } from './db.js';

export function toJSON(state) {
  return JSON.stringify(state, null, 2);
}

export function parseBackup(text) {
  const data = JSON.parse(text);
  if (![1, 2, 3, 4, 5, 6].includes(data?.version) || !['exercises', 'routines', 'workouts'].every((k) => Array.isArray(data[k]))) {
    throw new Error('이 앱의 백업 파일이 아니야');
  }
  return migrate(data);
}

export function toCSV(state) {
  const name = Object.fromEntries(state.exercises.map((e) => [e.id, e.name]));
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['date', 'exercise', 'set', 'weight', 'reps', 'type', 'rpe']];
  for (const wo of state.workouts.filter((w) => w.finished)) {
    for (const e of wo.entries) {
      e.sets.forEach((s, i) => rows.push([wo.date.slice(0, 10), name[e.exerciseId] ?? '?', i + 1, s.w, s.r, s.type ?? 'n', s.rpe]));
    }
  }
  return rows.map((r) => r.map(q).join(',')).join('\n');
}
