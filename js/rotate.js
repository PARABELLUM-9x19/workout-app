// 고립 종목 자동 교체: 4주마다 루틴의 고립 종목(측면·후면 어깨, 이두, 삼두, 종아리)을 같은 근육·같은 기록 방식의 다른 종목으로 바꿈.
// 큰 종목은 그대로 둬서 무게가 늘었는지 계속 비교됨. 기록은 종목별로 남아서 예전 종목이 다시 돌아오면 지난 기록부터 이어감
import { DEFAULT_EXERCISES, muscleLoad } from './config.js';
import { canDo, makeExercise } from './db.js';

export const ROTATE_DAYS = 28;
const PATS = new Set(['side', 'rear', 'bi', 'tri', 'calf']);
const main = (e) => Object.entries(muscleLoad(e)).find(([, f]) => f === 1)?.[0];
const dayDiff = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

// 바꿀 때가 됐으면 루틴을 고치고 true. 처음이면 오늘부터 셈 시작
export function rotate(s, today) {
  const st = s.settings;
  if (!s.routines.length) return false;
  if (!st.rotatedAt) { st.rotatedAt = today; return true; }
  if (dayDiff(st.rotatedAt, today) < ROTATE_DAYS || s.workouts.some((w) => !w.finished)) return false;
  const last = {}; // 종목별 마지막으로 한 날
  for (const w of s.workouts) for (const e of w.entries) if (!(last[e.exerciseId] >= w.date)) last[e.exerciseId] = w.date;
  const byId = Object.fromEntries(s.exercises.map((e) => [e.id, e]));
  const names = new Set(s.exercises.map((e) => e.name));
  const pool = [...s.exercises, ...DEFAULT_EXERCISES.filter((t) => !names.has(t[0])).map((t) => ({ tpl: t, name: t[0], part: t[1], needs: t[2] ? t[2].split('+') : [], kind: t[3], pattern: t[4] }))];
  const taken = new Map(); // 루틴에 들어 있는 종목 이름 → 개수
  const use = (n, d) => taken.set(n, (taken.get(n) ?? 0) + d);
  for (const r of s.routines) for (const i of r.items) use(byId[i.exerciseId]?.name, 1);
  const swaps = [];
  for (const r of s.routines) for (const it of r.items) {
    const e = byId[it.exerciseId];
    if (!e || !PATS.has(e.pattern)) continue;
    const pick = pool.filter((x) => x.pattern === e.pattern && main(x) === main(e) && x.kind === e.kind && !taken.get(x.name) && canDo(x, st.equipment))
      .sort((a, b) => (last[a.id] ?? '').localeCompare(last[b.id] ?? ''))[0]; // 안 한 지 오래된 것부터
    if (!pick) continue;
    let ex = pick;
    if (pick.tpl) { ex = makeExercise(pick.tpl); s.exercises.push(ex); byId[ex.id] = ex; pool.splice(pool.indexOf(pick), 1, ex); }
    it.exerciseId = ex.id;
    use(ex.name, 1); use(e.name, -1);
    swaps.push([e.name, ex.name]);
  }
  st.rotatedAt = today;
  st.rotateNote = { date: today, swaps };
  return true;
}
