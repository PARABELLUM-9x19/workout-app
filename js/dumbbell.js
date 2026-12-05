// 원판 끼우는 조절 덤벨 계산. 원판은 양쪽에 똑같이 끼운다고 보고 한쪽 기준으로 알려줌.
const r2 = (x) => Math.round(x * 100) / 100;

// 만들 수 있는 모든 무게와, 그 무게를 가장 적은 장수로 만드는 한쪽 구성
export function dumbbellOptions(db) {
  const sizes = db.plates.filter((p) => p.w > 0 && p.n >= 2).map((p) => ({ w: p.w, max: Math.floor(p.n / 2) }));
  const best = new Map();
  const walk = (i, side, sum, count) => {
    if (i === sizes.length) {
      const w = r2(db.handle + 2 * sum);
      const cur = best.get(w);
      if (!cur || count < cur.count) best.set(w, { w, side: side.filter((x) => x.n), count });
      return;
    }
    for (let n = 0; n <= sizes[i].max; n++) walk(i + 1, [...side, { w: sizes[i].w, n }], sum + n * sizes[i].w, count + n);
  };
  walk(0, [], 0, 0);
  return [...best.values()].sort((a, b) => a.w - b.w);
}

export const nearest = (opts, w) => opts.reduce((a, b) => (Math.abs(b.w - w) < Math.abs(a.w - w) ? b : a));

// 지금 무게에서 한 단계 위/아래 (없으면 그대로)
export function stepWeight(opts, w, dir) {
  const i = opts.indexOf(nearest(opts, w));
  return opts[Math.max(0, Math.min(opts.length - 1, i + dir))].w;
}

export const sideText = (opt) => (opt.side.length ? opt.side.map((p) => `${p.w}kg ${p.n}장`).join(' + ') : '손잡이만');

// 앞 운동 무게에서 바꿀 때 한쪽에 뭘 빼고 끼울지
export function changeText(from, to) {
  if (from.w === to.w) return '그대로';
  const sizes = [...new Set([...from.side, ...to.side].map((p) => p.w))].sort((a, b) => b - a);
  const n = (o, w) => o.side.find((p) => p.w === w)?.n ?? 0;
  const parts = sizes.map((w) => [w, n(to, w) - n(from, w)]).filter(([, d]) => d);
  return parts.map(([w, d]) => `${w}kg ${Math.abs(d)}장 ${d > 0 ? '추가' : '빼기'}`).join(', ');
}
