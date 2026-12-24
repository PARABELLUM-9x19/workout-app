// 슈퍼세트 자동 구성 (순수 함수): 안 겹치는 종목(밀기↔당기기, 이두↔삼두)을 짝지어 번갈아 하면 휴식을 한 번만 씀.
const PUSH = new Set(['push_h', 'push_v']), PULL = new Set(['pull_h', 'pull_v']);
const opposite = (a, b) => (PUSH.has(a) && PULL.has(b)) || (PULL.has(a) && PUSH.has(b)) || (a === 'bi' && b === 'tri') || (a === 'tri' && b === 'bi');

// 1차: 정석 짝(밀기↔당기기, 이두↔삼두). 2차: 정석으로 못 붙은 것끼리 부위가 안 겹치면 (상체 밀기·당기기·하체·코어 중 서로 다른 것) 붙임
// → 3분할(밀기/당기기/하체)이나 짝 없는 날도 시간이 줄어듦. 데드류(hinge)는 당기기와 악력·허리가 겹쳐서 제외, 코어끼리도 제외.
const ZONE = { push_h: 'u1', push_v: 'u1', tri: 'u1', side: 'u1', pull_h: 'u2', pull_v: 'u2', bi: 'u2', rear: 'u2', squat: 'l', lunge: 'l', glute: 'l', calf: 'l', hinge: 'l', core: 'c' };
const apart = (a, b) => ZONE[a] && ZONE[b] && ZONE[a] !== ZONE[b] && !((a === 'hinge' && ZONE[b] === 'u2') || (b === 'hinge' && ZONE[a] === 'u2'));

// 3차(같은 날 부위가 한쪽으로 몰린 3분할용): 서로 힘을 거의 안 뺏는 고립 종목 (종아리↔다른 하체, 측면 어깨↔가슴·삼두, 후면 어깨↔이두)
const light = (a, b) => (a === 'calf' && ZONE[b] === 'l' && b !== 'calf') || (b === 'calf' && ZONE[a] === 'l' && a !== 'calf') || (a === 'side' && (b === 'push_h' || b === 'tri')) || (b === 'side' && (a === 'push_h' || a === 'tri')) || (a === 'rear' && b === 'bi') || (a === 'bi' && b === 'rear');

// list: [{ exerciseId, ... }], patOf(item) → 패턴, setsOf(item) → 세트 수.
// 세트 수 차이 1 이하인 짝을 바로 붙이고 뒤쪽을 ss:true로 표시. 짝 안 되는 종목 순서는 그대로.
// fits(a, b): 추가 조건 (덤벨 둘이면 무게가 같아야 원판 안 바꾸고 바로 넘어감)
export function pairUp(list, patOf, setsOf, fits = () => true) {
  const mate = new Map(), taken = new Set();
  for (const ok of [opposite, apart, light]) {
    list.forEach((a, i) => {
      if (taken.has(i)) return;
      const j = list.findIndex((b, k) => k > i && !taken.has(k) && ok(patOf(a), patOf(b)) && Math.abs(setsOf(a) - setsOf(b)) <= 1 && fits(a, b));
      if (j >= 0) { mate.set(i, j); taken.add(i); taken.add(j); }
    });
  }
  const second = new Set(mate.values()), out = [];
  list.forEach((a, i) => {
    if (second.has(i)) return;
    out.push({ ...a, ss: false });
    if (mate.has(i)) out.push({ ...list[mate.get(i)], ss: true });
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
