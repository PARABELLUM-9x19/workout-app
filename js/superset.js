// 슈퍼세트 자동 구성 (순수 함수): 안 겹치는 종목(밀기↔당기기, 이두↔삼두)을 짝지어 번갈아 하면 휴식을 한 번만 씀.
const PUSH = new Set(['push_h', 'push_v']), PULL = new Set(['pull_h', 'pull_v']);
const opposite = (a, b) => (PUSH.has(a) && PULL.has(b)) || (PULL.has(a) && PUSH.has(b)) || (a === 'bi' && b === 'tri') || (a === 'tri' && b === 'bi');

// list: [{ exerciseId, ... }], patOf(item) → 패턴, setsOf(item) → 세트 수.
// 세트 수 차이 1 이하인 짝을 바로 붙이고 뒤쪽을 ss:true로 표시. 짝 안 되는 종목 순서는 그대로.
export function pairUp(list, patOf, setsOf) {
  const used = new Set(), out = [];
  list.forEach((a, i) => {
    if (used.has(i)) return;
    used.add(i); out.push({ ...a, ss: false });
    const j = list.findIndex((b, k) => k > i && !used.has(k) && opposite(patOf(a), patOf(b)) && Math.abs(setsOf(a) - setsOf(b)) <= 1);
    if (j >= 0) { used.add(j); out.push({ ...list[j], ss: true }); }
  });
  return out;
}

// 컨디션(좋음/보통/피곤)에 따라 오늘 쓸 시간을 가감
export const COND_FACTOR = { 좋음: 1.15, 피곤: 0.8 };
export const condMinutes = (m, cond) => (m <= 5 ? m : Math.round(m * (COND_FACTOR[cond] ?? 1)));
