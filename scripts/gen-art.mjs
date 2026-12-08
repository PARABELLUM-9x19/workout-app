// 선화 없는 종목의 근육 선화를 직접 그려 img/ex/g??-r|t.svg 와 js/exgen.js(종목→그림, 근육 위치)로 내보냄.
// 스틱맨 동작(js/exanim.js)의 첫 자세(r)·반대 자세(t)에서 관절 좌표를 받아 굵기가 있는 팔다리·몸통 윤곽과 근육선을 그린다.
// Everkinetic 그림을 베끼지 않은 오리지널. 실행: node scripts/gen-art.mjs
import { writeFileSync } from 'node:fs';
import { jointsOf } from '../js/stickman.js';
import { exModel } from '../js/exanim.js';

const FLOOR = 200, INK = '#333', SW = 2.4, WS = 1.7; // WS: 몸 굵기 배율
const r1 = (n) => Math.round(n * 10) / 10;
const rad = (d) => (d * Math.PI) / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], addv = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]), unit = (a) => mul(a, 1 / (len(a) || 1)), lerp = (a, b, t) => addv(mul(a, 1 - t), mul(b, t));

// [s, 반폭] 지점들을 부드럽게 이은 값
function prof(knots, s) {
  for (let i = 0; i < knots.length - 1; i++) {
    const [s0, w0] = knots[i], [s1, w1] = knots[i + 1];
    if (s <= s1) { const t = (s - s0) / (s1 - s0 || 1), e = (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2; return (w0 + (w1 - w0) * e) * WS; }
  }
  return knots.at(-1)[1] * WS;
}
const LEG = [[0, 6.6], [0.14, 7.2], [0.3, 6.6], [0.46, 4.6], [0.54, 4.8], [0.66, 5.2], [0.8, 3.8], [1, 2.4]];
const ARM = [[0, 4.2], [0.14, 4.9], [0.32, 4.2], [0.46, 3.4], [0.56, 3.9], [0.75, 3.4], [1, 2.3]];
const TF = [[0, 6.5], [0.3, 6.8], [0.6, 8.8], [0.88, 9.4], [1, 6]], TB = [[0, 8.8], [0.25, 8.2], [0.55, 8.2], [0.88, 8], [1, 5.5]];

// 한 점 가는 길(관절 꺾임 포함)을 따라 양옆으로 번 선. side: 앞쪽 부호(+1이면 (T.y,-T.x) 쪽)
function ribbon(path, wf, wb, side = 1, N = 12) {
  const segs = [], total = path.slice(1).reduce((a, p, i) => a + len(sub(p, path[i])), 0);
  let acc = 0;
  for (let i = 0; i < path.length - 1; i++) { const l = len(sub(path[i + 1], path[i])); segs.push({ a: path[i], b: path[i + 1], l, s0: acc / total, s1: (acc + l) / total }); acc += l; }
  const pts = [];
  segs.forEach((g, i) => { for (let k = i ? 1 : 0; k <= N; k++) { const t = k / N; pts.push({ p: lerp(g.a, g.b, t), s: g.s0 + (g.s1 - g.s0) * t, i, joint: k === 0 && i > 0 }); } });
  const tan = (e) => {
    const g = segs[e.i], d = unit(sub(g.b, g.a));
    if (e.joint) { const d0 = unit(sub(segs[e.i - 1].b, segs[e.i - 1].a)), m = unit(addv(d0, d)); return { t: m, k: Math.min(1.7, 1 / Math.max(0.5, m[0] * d[0] + m[1] * d[1])) }; }
    return { t: d, k: 1 };
  };
  const rows = pts.map((e) => { const { t, k } = tan(e), n = [t[1] * side, -t[0] * side]; return { ...e, t, n, wf: prof(wf, e.s) * k, wb: prof(wb, e.s) * k }; });
  const at = (s, off) => { // 지름 위 s 지점, off -1(뒤)~1(앞)
    const r = rows.reduce((b, x) => (Math.abs(x.s - s) < Math.abs(b.s - s) ? x : b));
    return addv(r.p, mul(r.n, off >= 0 ? off * r.wf : off * r.wb));
  };
  const front = rows.map((r) => addv(r.p, mul(r.n, r.wf))), back = rows.map((r) => addv(r.p, mul(r.n, -r.wb)));
  return { rows, front, back, at, path };
}
const cap = (rows, end, steps = 5) => { // 끝 둥근 마개
  const r = end === 'end' ? rows.at(-1) : rows[0], sg = end === 'end' ? 1 : -1, out = [];
  for (let k = 1; k < steps; k++) { const a = (Math.PI * k) / steps; out.push(addv(r.p, addv(mul(r.n, Math.cos(a) * r.wf * (sg > 0 ? 1 : -1) * (sg > 0 ? 1 : 1)), mul(r.t, sg * Math.sin(a) * Math.max(r.wf, r.wb) * 0.9)))); }
  return out;
};

class Pic {
  constructor() { this.s = ''; this.pts = []; }
  P(p) { this.pts.push(p); return `${r1(p[0])} ${r1(p[1])}`; }
  poly(points, { fill = '#fff', stroke = true, close = true, w = SW } = {}) {
    const d = `M${points.map((p) => this.P(p)).join('L')}${close ? 'Z' : ''}`;
    this.s += `<path d="${d}" fill="${close ? fill : 'none'}" stroke="${stroke ? INK : 'none'}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  curve(points, w = 1.35) { // 근육선: 부드럽게
    if (points.length < 2) return;
    let d = `M${this.P(points[0])}`;
    for (let i = 1; i < points.length - 1; i++) { const m = lerp(points[i], points[i + 1], 0.5); d += `Q${this.P(points[i])} ${this.P(m)}`; }
    d += `L${this.P(points.at(-1))}`;
    this.s += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w * 1.05}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  circle(c, r, fill = '#fff') { this.P([c[0] - r, c[1] - r]); this.P([c[0] + r, c[1] + r]); this.s += `<circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${SW}"/>`; }
  ell(c, rx, ry, deg, fill = '#fff') { this.P([c[0] - rx, c[1] - rx]); this.P([c[0] + rx, c[1] + rx]); this.s += `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${rx}" ry="${ry}" transform="rotate(${r1(deg)} ${r1(c[0])} ${r1(c[1])})" fill="${fill}" stroke="${INK}" stroke-width="${SW}"/>`; }
}

// 팔·다리 하나 (그림 + 근육선). 반환: ribbon
function limbDraw(pic, root, mid, end, kind, side = 1) {
  const R = ribbon([root, mid, end], kind === 'leg' ? LEG : ARM, kind === 'leg' ? LEG : ARM, side);
  const body = [...R.front, ...cap(R.rows, 'end'), ...R.back.slice().reverse()];
  pic.poly(body, { stroke: false });
  pic.poly([...R.front, ...cap(R.rows, 'end'), ...R.back.slice().reverse()], { fill: 'none', close: false });
  const line = (a, b, off, k = 8) => pic.curve(Array.from({ length: k + 1 }, (_, i) => R.at(a + ((b - a) * i) / k, typeof off === 'function' ? off(i / k) : off)));
  if (kind === 'leg') {
    line(0.3, 0.3, (t) => -1 + t * 2 + 0.25 * Math.sin(Math.PI * t) * 0, 4); // 반바지 단
    line(0.1, 0.46, (t) => 0.5 - 0.25 * t); // 대퇴사두 결
    line(0.58, 0.84, (t) => -0.45 + 0.3 * t); // 종아리
    line(0.6, 0.92, (t) => 0.5 - 0.1 * t);
    pic.curve([R.at(0.48, 0.55), R.at(0.5, 0.1), R.at(0.52, 0.55)]); // 무릎
  } else {
    line(0.04, 0.44, (t) => 0.3 + 0.15 * Math.sin(Math.PI * t)); // 이두·삼두
    line(0.1, 0.4, (t) => -0.45 + 0.2 * t);
    line(0.52, 0.9, (t) => 0.2 - 0.3 * t); // 전완
    pic.curve([R.at(0.02, 0.85), R.at(0.09, 0.5), R.at(0.2, 0.7)], 1); // 어깨 근육 덮개
  }
  return R;
}

function torsoDraw(pic, hip, sh, front, ph) {
  if (front) { // 정면: 사다리꼴 몸통
    const T = unit(sub(sh, hip)), N = [T[1], -T[0]], L = len(sub(sh, hip));
    const hw = (s) => prof([[0, 7.5], [0.35, 8.8], [0.7, 13], [1, 15.5]], s) * (ph.tw ?? 1) / WS;
    const left = [], right = [];
    for (let i = 0; i <= 10; i++) { const s = i / 10, p = lerp(hip, sh, s); left.push(addv(p, mul(N, hw(s)))); right.push(addv(p, mul(N, -hw(s)))); }
    pic.poly([...left, ...right.reverse()]);
    const c = (s, o) => addv(lerp(hip, sh, s), mul(N, o));
    pic.curve([c(0.12, 0), c(0.5, 0.3), c(0.82, 0)], 1); // 가운데 선
    for (const s of [0.2, 0.35, 0.5]) pic.curve([c(s, -5), c(s, 0), c(s, 5)], 1.35); // 복근 칸
    pic.curve([c(0.62, -10), c(0.68, -5), c(0.64, 0), c(0.68, 5), c(0.62, 10)], 1); // 가슴
    pic.curve([c(0.9, -12), c(0.95, 0), c(0.9, 12)], 1); // 승모
    return { hw, N, T };
  }
  const R = ribbon([hip, sh], TF, TB, -1, 14);
  const outline = [...R.front, ...cap(R.rows, 'end', 6), ...R.back.slice().reverse(), ...cap(R.rows, 'start', 6).reverse()];
  pic.poly(outline);
  const line = (a, b, off, k = 6) => pic.curve(Array.from({ length: k + 1 }, (_, i) => R.at(a + ((b - a) * i) / k, typeof off === 'function' ? off(i / k) : off)));
  line(0.12, 0.58, 0.18, 5); // 복직근 선
  for (const s of [0.2, 0.33, 0.46]) pic.curve([R.at(s, 0.05), R.at(s + 0.01, 0.4), R.at(s, 0.8)], 1.35); // 복근 칸
  pic.curve([R.at(0.62, 0.95), R.at(0.7, 0.45), R.at(0.8, 0.7)], 1); // 가슴
  line(0.5, 0.88, (t) => -0.5 - 0.1 * t, 5); // 광배·등
  pic.curve([R.at(0.86, -0.9), R.at(0.94, -0.3), R.at(0.96, 0.3)], 1); // 승모
  return { R };
}

function footDraw(pic, ank, shinDir, flatFloor, dirn = 1) {
  let toe, heel;
  if (flatFloor) { toe = [ank[0] + 14 * dirn, Math.max(ank[1] + 3, FLOOR - 2)]; heel = [ank[0] - 3 * dirn, ank[1] + 3]; }
  else { const f = unit(rotateV(shinDir, 90)); toe = addv(ank, mul(f, 14)); heel = addv(ank, mul(f, -3)); }
  const up = unit(sub(addv(ank, [0, -2]), heel));
  const p = [addv(ank, mul(up, -3.5)), addv(ank, mul(unit(sub(toe, ank)), 5.5)), addv(toe, mul(up, -0.5)), toe, heel, addv(ank, mul(up, 3.5))];
  pic.poly([addv(ank, [-3.5, -3]), addv(ank, [3.5, -3]), lerp(ank, toe, 0.8), toe, lerp(heel, ank, 0.4)].map((q, i) => (i === 0 ? q : q)), { w: SW });
  void p;
}
const rotateV = (v, deg) => { const a = rad(deg), c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; };

function bell(pic, c) { pic.ell(c, 7.5, 7.5, 0); pic.ell(c, 3.2, 3.2, 0); }
function handDraw(pic, wrist, fore) { const d = unit(sub(wrist, fore)); pic.ell(addv(wrist, mul(d, 2.5)), 4.4, 3.4, (Math.atan2(d[1], d[0]) * 180) / Math.PI); }

function equip(pic, m) {
  for (const [p, q, bare, w = 10] of m.bench || []) {
    if (bare && w <= 6) { // 벽
      pic.curve([p, q], 1.6);
      for (let y = p[1] + 8; y < q[1]; y += 14) pic.curve([[p[0] - 7, y + 7], [p[0], y]], 1);
      continue;
    }
    const d = unit(sub(q, p)), n = [d[1], -d[0]], h = w / 2;
    pic.poly([addv(p, mul(n, h)), addv(q, mul(n, h)), addv(q, mul(n, -h)), addv(p, mul(n, -h))].map((x) => x));
    pic.curve([addv(p, mul(n, h - 3)), addv(q, mul(n, h - 3))], 1);
    if (!bare) for (const [a, e] of [[p, 6], [q, -6]]) { const x = a[0] + e; pic.curve([[x, a[1] + h], [x, FLOOR]], 1.8); }
  }
}

// 한 장면(자세)을 그림. 반환: {svgBody, pts, joints}
function render(m, pose) {
  const pic = new Pic(), J = jointsOf(pose), front = !!m.front;
  const dirn = 1;
  equip(pic, m);
  const sideOf = (root, mid, end) => 1;
  const sh = J.sh, hip = J.hip;
  const Np = front ? (() => { const T = unit(sub(sh, hip)); return [T[1], -T[0]]; })() : null;
  const tw = pose.tw ?? 1, legRoot = (far) => (front ? addv(hip, mul(Np, far ? -6 : 6)) : hip), armRoot = (far) => (front ? addv(sh, mul(Np, (far ? -13 : 13) * tw)) : sh);
  const L = { F: J.legF, N: J.legN }, A = { F: J.armF, N: J.armN };
  if (m.db === 'both') bell(pic, A.F[1]);
  limbDraw(pic, legRoot(true), L.F[0], L.F[1], 'leg'); footDraw(pic, L.F[1], sub(L.F[1], L.F[0]), !!m.feet || front === false && Math.abs(L.F[1][1] - FLOOR) < 14 && Math.abs(L.F[1][0] - L.F[0][0]) < 30 && !m.noflat);
  limbDraw(pic, armRoot(true), A.F[0], A.F[1], 'arm'); handDraw(pic, A.F[1], A.F[0]);
  const T = torsoDraw(pic, hip, sh, front, pose);
  limbDraw(pic, legRoot(false), L.N[0], L.N[1], 'leg'); footDraw(pic, L.N[1], sub(L.N[1], L.N[0]), !!m.feet || front === false && Math.abs(L.N[1][1] - FLOOR) < 14 && Math.abs(L.N[1][0] - L.N[0][0]) < 30 && !m.noflat);
  // 머리
  const hd = sub(J.head, sh), ang = (Math.atan2(hd[1], hd[0]) * 180) / Math.PI;
  pic.poly(ribbon([sh, lerp(sh, J.head, 0.8)], [[0, 5], [1, 4.5]], [[0, 5], [1, 4.5]], 1, 2).front.concat(ribbon([sh, lerp(sh, J.head, 0.8)], [[0, 5], [1, 4.5]], [[0, 5], [1, 4.5]], 1, 2).back.reverse()), { fill: '#fff' });
  pic.ell(J.head, 11.5, 9.3, ang);
  const hc = J.head, hu = unit(hd), hn = [hu[1], -hu[0]];
  pic.curve([addv(hc, addv(mul(hu, 1), mul(hn, -3))), addv(hc, addv(mul(hu, -1), mul(hn, -4.5))), addv(hc, addv(mul(hu, -3), mul(hn, -3.5)))], 1); // 귀
  limbDraw(pic, armRoot(false), A.N[0], A.N[1], 'arm'); handDraw(pic, A.N[1], A.N[0]);
  if (m.db === 'both' || m.db === 'near') bell(pic, A.N[1]);
  if (m.db === 'hip') bell(pic, addv(hip, [0, -9]));
  return { pic, J, T, front, Np };
}

// 근육 위치 (js/exart.js HEAT 형식)
const f1 = (n) => +n.toFixed(1);
function heatOf(J, front, Np, ox, oy) {
  const tr = (p) => [p[0] - ox, p[1] - oy];
  const E = (c, rx, ry, rot) => { const [x, y] = tr(c); return `e${f1(x)},${f1(y)},${f1(rx)},${f1(ry)},${f1(rot)}`; };
  const S = (a, b, w) => { const [x1, y1] = tr(a), [x2, y2] = tr(b); return `s${f1(x1)},${f1(y1)},${f1(x2)},${f1(y2)},${w}`; };
  const { hip, sh, head } = J, Tv = unit(sub(sh, hip)), nf = front ? [1, 0] : [-Tv[1], Tv[0]], ta = (Math.atan2(Tv[1], Tv[0]) * 180) / Math.PI;
  const on = (s, o) => addv(lerp(hip, sh, s), mul(nf, o)), legs = [J.legN, J.legF], arms = [J.armN, J.armF];
  const sides = front ? [-1, 1] : [0];
  const part = [];
  const add = (m, list) => part.push(`${m}:${list.join(' ')}`);
  add('delt', front ? sides.map((s) => E(addv(sh, mul(Np, s * 13)), 7, 7, 0)) : [E(sh, 7, 7, 0)]);
  add('trapezius', [S(addv(sh, mul(Tv, -2)), lerp(sh, head, 0.9), 5), ...(front ? [S(addv(sh, mul(Np, 5)), addv(sh, mul(Np, 12)), 4), S(addv(sh, mul(Np, -5)), addv(sh, mul(Np, -12)), 4)] : [])]);
  add('biceps', arms.map((a) => S(lerp(sh, a[0], 0.12), lerp(sh, a[0], 0.95), 6)));
  add('triceps', arms.map((a) => S(lerp(sh, a[0], 0.12), lerp(sh, a[0], 0.95), 6)));
  add('forearm', arms.map((a) => S(lerp(a[0], a[1], 0.1), lerp(a[0], a[1], 0.95), 4.5)));
  add('chest', [E(on(0.76, front ? 0 : 3), front ? 15 : 8, front ? 5 : 5.5, front ? 0 : ta)]);
  add('upper_back', [E(on(0.7, front ? 0 : -3), 12, 5, ta)]);
  add('lower_back', [E(on(0.25, front ? 0 : -3), 8, 4.5, ta)]);
  add('abs', [E(on(front ? 0.55 : 0.32, front ? 0 : 2), front ? 6 : 9, front ? 12 : 4, front ? 90 : ta)]);
  add('obliques', front ? [E(on(0.55, 9), 3.5, 11, 90), E(on(0.55, -9), 3.5, 11, 90)] : [E(on(0.34, 0), 8, 3, ta)]);
  const seg = (a, b, w) => (front ? sides : [0]).length ? [S(a, b, w)] : [];
  add('gluteal', [E(addv(hip, mul(nf, -3)), 8.5, 7, ta)]);
  add('quadriceps', legs.map((l, i) => S(lerp(hip, l[0], 0.12), lerp(hip, l[0], 0.95), 9)));
  add('hamstring', legs.map((l) => S(lerp(hip, l[0], 0.12), lerp(hip, l[0], 0.95), 8)));
  add('adductor', legs.map((l) => S(lerp(hip, l[0], 0.15), lerp(hip, l[0], 0.8), 4)));
  add('calves', legs.map((l) => S(lerp(l[0], l[1], 0.15), lerp(l[0], l[1], 0.85), 6)));
  void seg;
  return part.join('|');
}

// ── 만들 종목: [이름, 그림 번호] ──
// 러시안 트위스트는 앞에서 본 모습: 앉아 무릎 세우고, 상체를 틀어 덤벨을 한쪽 옆으로 (스틱맨보다 선화에 맞게 따로 자세를 줌)
const twistPose = (sd) => ({ hip: [150, 176], torso: 90, tw: sd === 0 ? 1 : 0.62, legN: { pts: [[160, 152], [163, 186]] }, legF: { pts: [[140, 152], [137, 186]] },
  armN: { pts: [[150 + sd * 30, 134], [150 + sd * 38, 150]] }, armF: { pts: [[150 + sd * 22, 136], [150 + sd * 34, 152]] } });
const TWIST = { front: true, db: 'near', keys: [{ pose: twistPose(-1) }, { pose: twistPose(1) }] };
const JOBS = [
  ['카프 레이즈', 'g01'], ['덤벨 카프 레이즈', 'g02'], ['싱글레그 덤벨 카프 레이즈', 'g03'],
  ['맨몸 불가리안 스플릿 스쿼트', 'g04'], ['덤벨 불가리안 스플릿 스쿼트', 'g05'],
  ['월 싯', 'g06'], ['플랭크', 'g07'], ['체스트 서포티드 로우', 'g08'], ['덤벨 러시안 트위스트', 'g09', TWIST],
];

const art = {}, heat = {};
for (const [name, id, over] of JOBS) {
  const m = over || exModel(name);
  if (!m) throw new Error(`동작 없음: ${name}`);
  const frames = [m.keys[0].pose, m.keys[1].pose].map((p) => render(m, p));
  const xs = frames.flatMap((f) => f.pic.pts.map((p) => p[0])), ys = frames.flatMap((f) => f.pic.pts.map((p) => p[1]));
  const pad = 4, x0 = Math.floor(Math.min(...xs) - pad), y0 = Math.floor(Math.min(...ys) - pad), w = Math.ceil(Math.max(...xs) + pad) - x0, h = Math.ceil(Math.max(...ys) + pad) - y0;
  ['r', 't'].forEach((k, i) => {
    writeFileSync(new URL(`../img/ex/${id}-${k}.svg`, import.meta.url), `<svg viewBox="${x0} ${y0} ${w} ${h}" xmlns="http://www.w3.org/2000/svg"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#fff"/>${frames[i].pic.s}</svg>`);
  });
  art[name] = [id, 'r'];
  heat[id] = [`${w} ${h}`, ...frames.map((f) => heatOf(f.J, f.front, f.Np, x0, y0))];
}

const out = `// 자동 생성: node scripts/gen-art.mjs (직접 그린 근육 선화 → 종목, 근육 위치). 손으로 고치지 말 것
export const GEN_ART = ${JSON.stringify(art, null, 1).replace(/\n\s*/g, ' ')};
export const GEN_HEAT = {
${Object.entries(heat).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}
};
`;
writeFileSync(new URL('../js/exgen.js', import.meta.url), out);
console.log(Object.keys(art).length, '종목');
