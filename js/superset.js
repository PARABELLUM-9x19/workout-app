// 슈퍼세트 자동 구성 (순수 함수): 안 겹치는 종목(밀기↔당기기, 이두↔삼두)을 짝지어 번갈아 하면 휴식을 한 번만 씀.
const PUSH = new Set(['push_h', 'push_v']), PULL = new Set(['pull_h', 'pull_v']);
const opposite = (a, b) => (PUSH.has(a) && PULL.has(b)) || (PULL.has(a) && PUSH.has(b)) || (a === 'bi' && b === 'tri') || (a === 'tri' && b === 'bi');

// list: [{ exerciseId, ... }], patOf(item) → 패턴, setsOf(item) → 세트 수.
// 세트 수 차이 1 이하인 짝을 바로 붙이고 뒤쪽을 ss:true로 표시. 짝 안 되는 종목 순서는 그대로.
// fits(a, b): 추가 조건 (덤벨 둘이면 무게가 같아야 원판 안 바꾸고 바로 넘어감)
export function pairUp(list, patOf, setsOf, fits = () => true) {
  const used = new Set(), out = [];
  list.forEach((a, i) => {
    if (used.has(i)) return;
    used.add(i); out.push({ ...a, ss: false });
    const j = list.findIndex((b, k) => k > i && !used.has(k) && opposite(patOf(a), patOf(b)) && Math.abs(setsOf(a) - setsOf(b)) <= 1 && fits(a, b));
    if (j >= 0) { used.add(j); out.push({ ...list[j], ss: true }); }
  });
  return out;
}

// 슈퍼세트 한 세트 기록 뒤 어디로 갈지: { next: 종목 번호 또는 -1, rest: 쉬고 가는지 }
// 본세트: 묶음 안에 덜 한(안 끝난) 종목이 있으면 쉬지 않고 그 종목, 한 바퀴 다 돌았으면 쉬고 묶음 첫 종목으로.
// 웜업: 짝도 웜업이 남았으면 쉬지 않고 짝 웜업, 아니면 짧게 쉬고 묶음 첫 종목 (A웜업 B웜업 휴식 A1 B1 휴식 A2 B2…).
// warmLeft(j): j번 종목이 아직 웜업 세트를 앞두고 있는지
export function afterSet(entries, i, type, warmLeft = () => false) {
  const e = entries[i];
  if (!e?.group) return { next: -1, rest: true };
  const work = (x) => x.sets.filter((y) => y.type !== 'w').length;
  const open = (x) => !(x.target && work(x) >= x.target.sets);
  const ms = entries.map((x, j) => j).filter((j) => entries[j].group === e.group && open(entries[j]));
  const start = () => { const lo = Math.min(...ms.map((j) => work(entries[j]))); return ms.find((j) => work(entries[j]) === lo) ?? -1; };
  if (type === 'w') {
    const w = ms.find((j) => j > i && warmLeft(j)) ?? ms.find((j) => j !== i && warmLeft(j));
    return w != null ? { next: w, rest: false } : { next: ms.length ? start() : -1, rest: true };
  }
  const n = work(e);
  const behind = ms.find((j) => j > i && work(entries[j]) < n) ?? ms.find((j) => j !== i && work(entries[j]) < n);
  if (behind != null) return { next: behind, rest: false };
  return { next: ms.length ? start() : -1, rest: true };
}

// 컨디션(좋음/보통/피곤)에 따라 오늘 쓸 시간을 가감
export const COND_FACTOR = { 좋음: 1.15, 피곤: 0.8 };
export const condMinutes = (m, cond) => (m <= 5 ? m : Math.round(m * (COND_FACTOR[cond] ?? 1)));
