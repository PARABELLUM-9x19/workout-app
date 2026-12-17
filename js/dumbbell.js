// 원판 끼우는 조절 덤벨 계산. 원판은 양쪽에 똑같이 끼운다고 보고 한쪽 기준으로 알려줌.
import { SINGLE_DUMBBELL } from './config.js';

// 이 종목에 덤벨 몇 개 쓰는지 (1 = 한 개, 2 = 양손 한 쌍)
export const dbCount = (ex) => ex?.dbCount ?? (SINGLE_DUMBBELL.has(ex?.name) ? 1 : 2);

const r2 = (x) => Math.round(x * 100) / 100;

// 만들 수 있는 모든 무게와, 그 무게를 가장 적은 장수로 만드는 한쪽 구성
export function dumbbellOptions(db) {
  const sizes = db.plates.filter((p) => p.w > 0 && p.n >= 2).map((p) => ({ w: p.w, max: Math.floor(p.n / 2) }));
  const best = new Map();
  const walk = (i, side, sum, count) => {
    if (i === sizes.length) {
      const w = r2(db.handle + (db.lock ?? 0) + 2 * sum);
      const cur = best.get(w);
      if (!cur || count < cur.count) best.set(w, { w, side: side.filter((x) => x.n), count });
      return;
    }
    for (let n = 0; n <= sizes[i].max; n++) walk(i + 1, [...side, { w: sizes[i].w, n }], sum + n * sizes[i].w, count + n);
  };
  walk(0, [], 0, 0);
  if (db.lock && !best.has(db.handle)) best.set(db.handle, { w: db.handle, side: [], count: 0, bare: true }); // 손잡이 추(잠금)를 뺀 가장 가벼운 구성
  return [...best.values()].sort((a, b) => a.w - b.w);
}

export const nearest = (opts, w) => opts.reduce((a, b) => (Math.abs(b.w - w) < Math.abs(a.w - w) ? b : a));

// 지금 무게에서 한 단계 위/아래 (없으면 그대로)
export function stepWeight(opts, w, dir) {
  const i = opts.indexOf(nearest(opts, w));
  return opts[Math.max(0, Math.min(opts.length - 1, i + dir))].w;
}

export const sideText = (opt) => (opt.bare ? '잠금 추 빼고 손잡이만' : opt.side.length ? opt.side.map((p) => `${p.w}kg ${p.n}장`).join(' + ') : opt.w === 8 ? '원판 없이 (손잡이+잠금만). 고정 8kg 덤벨도 가능' : '원판 없이 (손잡이+잠금만)');

// 앞 운동 무게에서 바꿀 때 한쪽에 뭘 빼고 끼울지
export function changeText(from, to) {
  if (from.w === to.w) return '그대로';
  const sizes = [...new Set([...from.side, ...to.side].map((p) => p.w))].sort((a, b) => b - a);
  const n = (o, w) => o.side.find((p) => p.w === w)?.n ?? 0;
  const parts = sizes.map((w) => [w, n(to, w) - n(from, w)]).filter(([, d]) => d);
  return parts.map(([w, d]) => `${w}kg ${Math.abs(d)}장 ${d > 0 ? '추가' : '빼기'}`).join(', ');
}

// 원판 끼운 모양 그림 (SVG). 안쪽부터 무거운 원판, 무게별 색·크기 다름.
const PLATE_STYLE = { 2: ['#3182F6', 9, 54], 1: ['#22C55E', 7, 44], 0.5: ['#F59E0B', 5, 36] };
const plateStyle = (w) => PLATE_STYLE[w] ?? ['#A78BFA', 6, 40];

export function dumbbellSvg(opt, h = 64, count = 1) {
  const plates = opt.side.flatMap((p) => Array(p.n).fill(p.w)).sort((a, b) => b - a);
  const gap = 1.5, grip = 56, lock = 6;
  const sideW = plates.reduce((s, w) => s + plateStyle(w)[1] + gap, 0) + lock + 6;
  const W = grip + sideW * 2, cy = h / 2;
  const rects = [];
  for (const dir of [-1, 1]) {
    let x = W / 2 + dir * (grip / 2);
    for (const w of plates) {
      const [c, t, ph] = plateStyle(w);
      const px = dir > 0 ? x : x - t;
      rects.push(`<rect x="${px}" y="${cy - ph / 2}" width="${t}" height="${ph}" rx="2" fill="${c}"/>`);
      x += dir * (t + gap);
    }
    rects.push(`<rect x="${dir > 0 ? x : x - lock}" y="${cy - 9}" width="${lock}" height="18" rx="2" fill="#6B7280"/>`);
  }
  const one = `<rect x="${W / 2 - grip / 2 - 4}" y="${cy - 4}" width="${grip + 8}" height="8" rx="4" fill="#9CA3AF"/>
    <rect x="${W / 2 - grip / 2 + 8}" y="${cy - 6}" width="${grip - 16}" height="12" rx="6" fill="#4B5563"/>
    ${rects.join('')}`;
  const H = h * count;
  const body = count === 2 ? `<g>${one}</g><g transform="translate(0 ${h})">${one}</g>` : one;
  return `<svg class="db" viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="덤벨 ${count === 2 ? '두 개' : '한 개'}, 한쪽 ${sideText(opt)}">${body}</svg>`;
}

export const plateLegend = (db) => `<div class="legend">${db.plates.filter((p) => p.n).map((p) => `<span><i style="background:${plateStyle(p.w)[0]}"></i>${p.w}kg</span>`).join('')}<span><i style="background:#6B7280"></i>잠금</span></div>`;
