// 3분할 순환(밀기→당기기→하체): 쉬어도 며칠 정하지 않고 다음 차례부터 이어감.
// 전환은 1번만: 홈트 전신 루틴을 지우고 3분할로 새로 짬. 운동 기록·무게 이력·헬스장 루틴은 그대로
import { generateRoutines } from './generator.js';
import { uid, canDo } from './db.js';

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

// 기기 두 곳에서 각자 3분할로 바꾼 뒤 동기화하면 밀기·당기기·하체가 2벌이 됨 → 이름별 하나만 남김.
// 어느 기기에서 돌려도 같은 게 남게 id가 가장 작은 것. 지운 쪽으로 한 운동 기록은 남긴 루틴에 연결. 바꿨으면 true
export function dedupePpl(state) {
  const to = new Map();
  for (const name of PPL) {
    const [keep, ...rest] = (state.routines ?? []).filter((r) => !r.gym && r.name === name).sort((a, b) => a.id.localeCompare(b.id));
    for (const r of rest) to.set(r.id, keep.id);
  }
  if (!to.size || !state.settings.pplV) return false;
  state.routines = state.routines.filter((r) => !to.has(r.id));
  for (const w of state.workouts ?? []) if (to.has(w.routineId)) w.routineId = to.get(w.routineId);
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

// 다음날 루틴 짤 때 자동으로 종목 돌리기(사용자는 안 고름): 같은 동작(pattern)·같은 방식 종목 중 가장 오래 안 한 걸로 바꿈.
// 첫 종목(주력 복합)은 무게 비교 때문에 고정. 철봉 다음 단계(친업·풀업 등)는 자동으로 안 넣음. 바뀐 개수 반환
export function varyRoutine(state, routine, bad = new Set(['친업', '풀업', '행잉 레그레이즈'])) {
  if (state.settings.split !== 'ppl' || routine.gym) return 0;
  const last = {};
  for (const w of state.workouts) if (w.finished) for (const e of w.entries) if (e.sets?.length && !(last[e.exerciseId] >= w.date)) last[e.exerciseId] = w.date;
  const byId = Object.fromEntries(state.exercises.map((e) => [e.id, e]));
  const inUse = new Set(routine.items.map((i) => i.exerciseId));
  let n = 0;
  for (const it of routine.items.slice(1)) {
    const cur = byId[it.exerciseId];
    if (!cur?.pattern) continue;
    const pick = state.exercises
      .filter((x) => x.pattern === cur.pattern && x.kind === cur.kind && !inUse.has(x.id) && !bad.has(x.name) && canDo(x, state.settings.equipment))
      .sort((a, b) => (last[a.id] ?? '').localeCompare(last[b.id] ?? ''))[0];
    if (!pick || (last[pick.id] ?? '') >= (last[cur.id] ?? '')) continue;
    inUse.delete(it.exerciseId); inUse.add(pick.id);
    it.exerciseId = pick.id; n++;
  }
  return n;
}
