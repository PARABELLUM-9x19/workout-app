// 동기화 합치기 (3방향): 마지막으로 맞춘 상태(base)와 비교해서 이 기기·저장소 각각 바뀐 것만 반영.
// 항목(운동·체중·루틴·종목)은 id별로, 설정은 키별로. 양쪽이 같은 걸 다르게 바꿨으면 더 최근에 저장한 쪽.
// 한쪽에서 지운 건 다른 쪽이 안 건드렸으면 지워진 채로, 다른 쪽이 고쳤으면 살려둠(기록이 날아가지 않게).
import { dedupePpl } from './ppl.js';

const LISTS = ['workouts', 'body', 'routines', 'exercises', 'meals', 'foods', 'aiReqs', 'recipes', 'pantry', 'shop', 'water', 'vitamin', 'myIngr', 'ingrLinks'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function pick(b, l, r, localNewer) {
  const lc = !same(l, b), rc = !same(r, b);
  if (!rc) return l;
  if (!lc) return r;
  if (l === undefined) return r; // 이쪽은 지웠는데 저쪽은 고침 → 살림
  if (r === undefined) return l;
  // 둘 다 고쳤는데 한쪽만 손으로 고친 항목(식단 editedAt)이면 그쪽: 원래 AI 값으로 되살아나지 않게
  const le = l?.editedAt ?? '', re = r?.editedAt ?? '';
  if (le !== re) return le > re ? l : r;
  return localNewer ? l : r;
}

function mergeList(base = [], local = [], remote = [], localNewer) {
  const idx = (xs) => new Map(xs.map((x) => [x.id, x]));
  const B = idx(base), L = idx(local), R = idx(remote);
  const ids = [...new Set([...local.map((x) => x.id), ...remote.map((x) => x.id)])];
  return ids.map((id) => pick(B.get(id), L.get(id), R.get(id), localNewer)).filter(Boolean);
}

// 이름이 같은 종목이 양쪽에서 id만 다르면(각자 새로 깔린 기본 종목 등) 저장소 쪽 id로 맞춤
function alignExercises(local, remote) {
  const rid = new Map((remote.exercises ?? []).map((x) => [x.name, x.id]));
  const rids = new Set(rid.values());
  const map = new Map((local.exercises ?? []).filter((x) => !rids.has(x.id) && rid.has(x.name)).map((x) => [x.id, rid.get(x.name)]));
  if (!map.size) return local;
  const to = (id) => map.get(id) ?? id;
  const l = structuredClone(local);
  l.exercises = l.exercises.filter((x) => !map.has(x.id));
  for (const w of l.workouts ?? []) for (const e of w.entries) e.exerciseId = to(e.exerciseId);
  for (const r of l.routines ?? []) for (const i of r.items) i.exerciseId = to(i.exerciseId);
  if (l.settings?.favs) l.settings.favs = [...new Set(l.settings.favs.map(to))];
  return l;
}

export function mergeStates(base, local, remote) {
  base = base ?? {};
  local = alignExercises(local, remote);
  const localNewer = (local.savedAt || '') >= (remote.savedAt || '');
  const out = { ...remote, ...local };
  for (const k of LISTS) out[k] = mergeList(base[k], local[k], remote[k], localNewer);
  const bs = base.settings ?? {}, ls = local.settings ?? {}, rs = remote.settings ?? {};
  out.settings = {};
  for (const k of new Set([...Object.keys(ls), ...Object.keys(rs)])) {
    const v = pick(bs[k], ls[k], rs[k], localNewer);
    if (v !== undefined) out.settings[k] = v;
  }
  // 즐겨찾기 종목: 양쪽에서 담은 건 합치고, 한쪽이 뺀 건 뺌 (통째로 한쪽 값만 쓰면 다른 쪽 ★이 사라짐)
  if (ls.favs || rs.favs) {
    const b = bs.favs ?? [], l = ls.favs ?? b, r = rs.favs ?? b;
    out.settings.favs = [...new Set([...l, ...r])].filter((id) => !(b.includes(id) && (!l.includes(id) || !r.includes(id))));
  }
  out.photoDeleted = [...new Set([...(local.photoDeleted ?? []), ...(remote.photoDeleted ?? [])])];
  out.lastBackup = [local.lastBackup, remote.lastBackup].filter(Boolean).sort().at(-1) ?? null;
  dedupePpl(out);
  out.savedAt = new Date().toISOString();
  return out;
}
