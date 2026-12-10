// 헬스장 모드 루틴: 모드 켤 때 헬스장 장비로 루틴을 따로 만들어 둠(내 홈트 루틴은 그대로).
// recommend.js가 모드에 맞는 루틴만 고름.
import { generateRoutines } from './generator.js';
import { uid } from './db.js';

export const inMode = (state, r) => !!r.gym === !!state.settings.gymHome;

// 헬스장 모드 켤 때 호출. 이전 헬스장 루틴은 새 장비 기준으로 다시 만든다. 만든 개수 반환
export function buildGymRoutines(state) {
  state.routines = state.routines.filter((r) => !r.gym);
  const st = state.settings;
  const { routines } = generateRoutines(state.exercises, { ...st, equipment: st.equipment, pastHist: state.pastHist, gym: true });
  const made = routines.filter((r) => r.items.length).map((r) => ({ id: uid(), name: `헬스장 · ${r.name}`, gym: true, items: r.items }));
  state.routines.push(...made);
  return made.length;
}

export const untouched = (wo) => wo && wo.pending && !wo.timed && !wo.orig && wo.routineId && wo.routineId !== 'mini' && wo.entries.every((e) => !e.sets.length);
