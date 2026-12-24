// 3분할 순환(밀기→당기기→하체): 쉬어도 며칠 정하지 않고 다음 차례부터 이어감.
// 전환은 1번만: 홈트 전신 루틴을 지우고 3분할로 새로 짬. 운동 기록·무게 이력·헬스장 루틴은 그대로
import { generateRoutines } from './generator.js';
import { uid } from './db.js';

export const PPL = ['밀기', '당기기', '하체'];

export function switchToPpl(state) {
  const st = state.settings;
  if (st.pplV || !state.routines.length || state.workouts.some((w) => !w.finished)) return false;
  const { routines } = generateRoutines(state.exercises, { ...st, split: 'ppl', pastHist: state.pastHist });
  const made = routines.filter((r) => r.items.length).map((r) => ({ id: uid(), name: r.name, items: r.items }));
  if (made.length !== PPL.length) return false;
  state.routines = [...state.routines.filter((r) => r.gym), ...made];
  st.split = 'ppl';
  st.pplV = 1;
  return true;
}

// 마지막으로 제대로 한 3분할 루틴 다음 차례 (한 적 없으면 밀기)
export function nextPpl(state, mine) {
  const byName = PPL.map((n) => mine.find((r) => r.name === n));
  if (byName.some((r) => !r)) return null;
  const last = state.workouts.filter((w) => w.finished && w.entries.some((e) => e.sets?.length))
    .sort((a, b) => b.date.localeCompare(a.date)).find((w) => byName.some((r) => r.id === w.routineId));
  const i = last ? byName.findIndex((r) => r.id === last.routineId) : -1;
  return byName[(i + 1) % PPL.length];
}
