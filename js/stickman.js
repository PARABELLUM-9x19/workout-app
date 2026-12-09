// 워밍업 동작 스틱맨 애니메이션 (직접 그린 SVG, 오프라인에서도 됨).
// 각도: 0=앞(오른쪽), 90=위, -90=아래. 팔다리는 {a1,a2}(각도) · {ik:[x,y],bend}(끝점) · {pts}(고정 좌표) 중 하나,
// 한 동작 안에선 키프레임마다 같은 방식으로 적어야 보간됨. rel이면 몸통 기울기만큼 같이 돎.
const L = { torso: 50, thigh: 45, shin: 42, upper: 32, fore: 28, neck: 15 };
const FLOOR = 200;
const C = { near: '#f2f4f6', far: '#6b7480', band: '#ffb547', floor: '#2c3038', bench: '#3a4049', db: '#ffb547', dbFar: '#a8803f' };
const rad = (d) => (d * Math.PI) / 180;
const dir = (a, len) => [Math.cos(rad(a)) * len, -Math.sin(rad(a)) * len];
const add = (p, v) => [p[0] + v[0], p[1] + v[1]];
const r1 = (n) => Math.round(n * 10) / 10;

function ik(root, target, l1, l2, bend) {
  const dx = target[0] - root[0], dy = target[1] - root[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.001);
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const base = Math.atan2(dy, dx) + bend * a;
  const mid = [root[0] + Math.cos(base) * l1, root[1] + Math.sin(base) * l1];
  const b2 = Math.atan2(target[1] - mid[1], target[0] - mid[0]);
  return [mid, [mid[0] + Math.cos(b2) * l2, mid[1] + Math.sin(b2) * l2]];
}
function limb(root, s, l1, l2, tilt) {
  if (s.pts) return s.pts;
  if (s.ik) return ik(root, s.ik, l1, l2, s.bend);
  const o = s.rel ? tilt - 90 : 0, mid = add(root, dir(s.a1 + o, l1));
  return [mid, add(mid, dir(s.a2 + o, l2))];
}
function lerp(a, b, t) {
  if (typeof a === 'number') return a + (b - a) * t;
  if (Array.isArray(a)) return a.map((v, i) => lerp(v, b[i], t));
  if (a && typeof a === 'object') { const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' || typeof a[k] === 'object' ? lerp(a[k], b[k], t) : a[k]; return o; }
  return a;
}
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function poseAt(m, time) {
  const ks = m.keys, total = ks.at(-1).t, tt = time % total;
  let i = 0;
  while (i < ks.length - 2 && tt >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[i + 1], f = (tt - a.t) / (b.t - a.t || 1);
  return { pose: lerp(a.pose, b.pose, m.linear ? f : ease(f)), label: a.label ?? ks.slice(0, i).reverse().find((k) => k.label)?.label ?? '' };
}

const seg = (p, q, color, w = 7) => `<line x1="${r1(p[0])}" y1="${r1(p[1])}" x2="${r1(q[0])}" y2="${r1(q[1])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
function draw(m, pose) {
  const hip = pose.hip, sh = add(hip, dir(pose.torso, L.torso + (pose.shrug || 0)));
  const head = add(sh, dir(pose.torso + (pose.head || 0), L.neck));
  const legN = limb(hip, pose.legN, L.thigh, L.shin, pose.torso), legF = limb(hip, pose.legF, L.thigh, L.shin, pose.torso);
  const armN = limb(sh, pose.armN, L.upper, L.fore, pose.torso), armF = limb(sh, pose.armF, L.upper, L.fore, pose.torso);
  const far = m.front ? C.near : C.far;
  let s = seg([0, FLOOR], [300, FLOOR], C.floor, 2);
  // 벤치: 상판 선분들 + 낮은 쪽 끝에서 바닥까지 다리 (그림 뒤에)
  // [p, q, 다리 없음?, 굵기]
  for (const [p, q, bare, w = 10] of m.bench || []) s += seg(p, q, C.bench, w) + (bare ? '' : seg([p[0] + 6, p[1] + 5], [p[0] + 6, FLOOR], C.bench, 4) + seg([q[0] - 6, q[1] + 5], [q[0] - 6, FLOOR], C.bench, 4));
  if (m.db === 'both') s += bell(armF[1], C.dbFar);
  s += seg(hip, legF[0], far) + seg(legF[0], legF[1], far) + seg(sh, armF[0], far) + seg(armF[0], armF[1], far);
  // 몸통: arch가 있으면 등을 둥글게(+) 또는 오목하게(-)
  const mid = add([(hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2], dir(pose.torso + 90, pose.arch || 0));
  s += `<path d="M${r1(hip[0])} ${r1(hip[1])} Q${r1(mid[0])} ${r1(mid[1])} ${r1(sh[0])} ${r1(sh[1])}" stroke="${C.near}" stroke-width="9" stroke-linecap="round" fill="none"/>`;
  s += `<circle cx="${r1(head[0])}" cy="${r1(head[1])}" r="11" fill="${C.near}"/>`;
  s += seg(hip, legN[0], C.near) + seg(legN[0], legN[1], C.near) + seg(sh, armN[0], C.near) + seg(armN[0], armN[1], C.near);
  if (m.feet) s += foot(legF[1], m.feet, C.far) + foot(legN[1], m.feet, C.near);
  if (m.db === 'both' || m.db === 'near') s += bell(armN[1], C.db);
  if (m.db === 'hip') s += bell(add(hip, [0, -9]), C.db);
  if (m.roller) s += `<circle cx="${r1(armN[1][0])}" cy="${r1(FLOOR - 9)}" r="9" fill="none" stroke="${C.db}" stroke-width="4"/>`;
  if (m.band === 'hands') s += seg(armN[1], armF[1], C.band, 4);
  if (m.band === 'knees') s += seg(legN[0], legF[0], C.band, 4);
  return s;
}

// 덤벨(옆에서 보면 원판 끝면), 발(발끝은 바닥에 붙이고 발목 높이로 뒤꿈치 들림 표현, dir 1=오른쪽)
const bell = (p, c) => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="8" fill="${c}"/><circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="2.5" fill="#0a0b0d"/>`;
const foot = (ank, d, c) => seg(ank, [ank[0] + 13 * d, Math.max(ank[1], FLOOR - 3)], c, 6);

// ── 동작별 키프레임 (t는 초) ──
const straight = (a) => ({ a1: a, a2: a });
const standLegs = { legN: straight(-89), legF: straight(-91) };
const stand = (o) => ({ hip: [150, 109], torso: 90, ...standLegs, ...o });
const hands = { armN: straight(-88), armF: straight(-92) };
// 정면 보기: 어깨 한 점에서 양팔
const fLegs = { legN: { pts: [[158, 152], [162, 196]] }, legF: { pts: [[142, 152], [138, 196]] } };
const fArms = (x, y, dy = 0) => ({ armN: { pts: [[150 + x * 0.55, y + dy], [150 + x, y + dy]] }, armF: { pts: [[150 - x * 0.55, y + dy], [150 - x, y + dy]] } });
const front = (o) => ({ hip: [150, 109], torso: 90, ...fLegs, ...o });

const ANIM = {
  march: { keys: [
    { t: 0, label: '무릎을 허리 높이까지', pose: stand({ legN: { a1: 0, a2: -95 }, legF: straight(-91), armN: { a1: -130, a2: -110 }, armF: { a1: -40, a2: 10 } }) },
    { t: 0.45, pose: stand({ legN: straight(-89), legF: straight(-91), ...hands }) },
    { t: 0.9, label: '반대쪽 번갈아, 팔도 같이', pose: stand({ legN: straight(-89), legF: { a1: 0, a2: -95 }, armN: { a1: -40, a2: 10 }, armF: { a1: -130, a2: -110 } }) },
    { t: 1.35, pose: stand({ legN: straight(-89), legF: straight(-91), ...hands }) },
    { t: 1.8, pose: stand({ legN: { a1: 0, a2: -95 }, legF: straight(-91), armN: { a1: -130, a2: -110 }, armF: { a1: -40, a2: 10 } }) },
  ] },
  armCircle: { linear: true, keys: [-90, 0, 90, 180, 270].map((a, i) => ({ t: i * 0.6, label: i ? undefined : '팔 쭉 펴고 크게 원 그리기', pose: stand({ armN: straight(a), armF: straight(a - 4) }) })) },
  armHug: { front: true, keys: [
    { t: 0, label: '팔 활짝 벌리기', pose: front(fArms(58, 58, -2)) },
    { t: 0.8, label: '가슴 앞에서 껴안듯 교차', pose: front({ armN: { pts: [[142, 62], [118, 70]] }, armF: { pts: [[158, 66], [182, 74]] } }) },
    { t: 1.6, pose: front(fArms(58, 58, -2)) },
    { t: 2.4, pose: front({ armN: { pts: [[158, 62], [182, 70]] }, armF: { pts: [[142, 66], [118, 74]] } }) },
    { t: 3.2, pose: front(fArms(58, 58, -2)) },
  ] },
  armSwing: { keys: [
    { t: 0, label: '한 팔 앞으로 한 팔 뒤로', pose: stand({ armN: straight(10), armF: straight(-170) }) },
    { t: 0.8, label: '번갈아 크게', pose: stand({ armN: straight(-170), armF: straight(10) }) },
    { t: 1.6, pose: stand({ armN: straight(10), armF: straight(-170) }) },
  ] },
  sideLegSwing: { front: true, keys: [
    { t: 0, label: '다리를 옆으로 크게', pose: front({ legN: { pts: [[158, 152], [214, 178]] }, ...fArms(40, 90) }) },
    { t: 0.9, label: '몸 앞으로 가로질러', pose: front({ legN: { pts: [[158, 152], [112, 176]] }, ...fArms(40, 90) }) },
    { t: 1.8, pose: front({ legN: { pts: [[158, 152], [214, 178]] }, ...fArms(40, 90) }) },
  ] },
  wideSquat: (() => {
    const p = (y, k) => ({ hip: [150, y], torso: 90, legN: { pts: [[150 + k, y + 34], [150 + k + 14, 196]] }, legF: { pts: [[150 - k, y + 34], [150 - k - 14, 196]] }, ...fArms(14, y - 40) });
    return { front: true, keys: [
      { t: 0, label: '발 넓게, 천천히 앉기', pose: p(112, 22) },
      { t: 1.6, label: '무릎은 발끝 방향으로', pose: p(140, 40) },
      { t: 2.2, pose: p(140, 40) },
      { t: 3.4, label: '밀고 일어나기', pose: p(112, 22) },
    ] };
  })(),
  bandDislocate: { band: 'hands', keys: [
    { t: 0, label: '팔 편 채로 머리 위로', pose: stand({ armN: straight(-60), armF: straight(-56) }) },
    { t: 1.2, label: '엉덩이 뒤까지 넘기기', pose: stand({ armN: straight(90), armF: straight(94) }) },
    { t: 2.4, label: '다시 앞으로 돌아오기', pose: stand({ armN: straight(235), armF: straight(239) }) },
    { t: 3.6, pose: stand({ armN: straight(90), armF: straight(94) }) },
    { t: 4.8, pose: stand({ armN: straight(-60), armF: straight(-56) }) },
  ] },
  chestOpen: { front: true, keys: [
    { t: 0, label: '팔 앞으로 모으기', pose: front(fArms(8, 66)) },
    { t: 0.9, label: '옆으로 크게 벌려 가슴 펴기', pose: front(fArms(58, 58, -2)) },
    { t: 1.3, pose: front(fArms(58, 58, -2)) },
    { t: 2.2, pose: front(fArms(8, 66)) },
  ] },
  pullApart: { front: true, band: 'hands', keys: [
    { t: 0, label: '가슴 앞에서 밴드 잡기', pose: front(fArms(14, 64)) },
    { t: 1.0, label: '양옆으로 당겨 날개뼈 모으기', pose: front(fArms(56, 60)) },
    { t: 1.5, label: '천천히 돌아오기', pose: front(fArms(56, 60)) },
    { t: 3.0, pose: front(fArms(14, 64)) },
  ] },
  catCow: (() => {
    const q = (arch, head) => ({ hip: [112, 155], torso: 15, arch, head, legN: { a1: -90, a2: 180 }, legF: { a1: -92, a2: 182 }, armN: { ik: [163, 197], bend: 1 }, armF: { ik: [158, 197], bend: 1 } });
    return { keys: [
      { t: 0, label: '숨 내쉬며 등 둥글게 (고양이)', pose: q(0, 0) },
      { t: 1.2, pose: q(14, -55) },
      { t: 1.8, label: '들이쉬며 가슴 내밀고 허리 펴기 (소)', pose: q(14, -55) },
      { t: 3.0, pose: q(-10, 35) },
      { t: 3.6, pose: q(-10, 35) },
      { t: 4.4, pose: q(0, 0) },
    ] };
  })(),
  legSwing: { keys: [
    { t: 0, label: '다리 쭉 편 채로 앞으로', pose: stand({ legN: straight(-30), legF: straight(-91), armN: straight(0), armF: straight(-100) }) },
    { t: 0.9, label: '뒤로 크게', pose: stand({ legN: straight(-140), legF: straight(-91), armN: straight(0), armF: straight(-100) }) },
    { t: 1.8, pose: stand({ legN: straight(-30), legF: straight(-91), armN: straight(0), armF: straight(-100) }) },
  ] },
  squat: (() => {
    const legs = { legN: { ik: [152, 196], bend: -1 }, legF: { ik: [146, 196], bend: -1 } };
    const up = { hip: [150, 109], torso: 90, ...legs, ...hands };
    const down = { hip: [112, 152], torso: 50, ...legs, armN: straight(5), armF: straight(2) };
    return { keys: [
      { t: 0, label: '3초 천천히 앉기', pose: up },
      { t: 2.6, label: '바닥에서 무릎 바깥으로', pose: down },
      { t: 3.2, label: '밀고 일어나기', pose: down },
      { t: 4.2, pose: up },
      { t: 4.6, pose: up },
    ] };
  })(),
  goodMorning: (() => {
    const legs = { legN: { ik: [152, 196], bend: -1 }, legF: { ik: [146, 196], bend: -1 } };
    const head = { armN: { a1: 150, a2: 20, rel: true }, armF: { a1: 146, a2: 16, rel: true } };
    const up = { hip: [150, 109], torso: 90, ...legs, ...head };
    const down = { hip: [126, 113], torso: 12, ...legs, ...head };
    return { keys: [
      { t: 0, label: '엉덩이 뒤로 빼며 숙이기, 등은 곧게', pose: up },
      { t: 1.6, pose: down },
      { t: 2.0, label: '엉덩이 앞으로 밀며 펴기', pose: down },
      { t: 3.2, pose: up },
      { t: 3.5, pose: up },
    ] };
  })(),
  bandHip: (() => {
    const p = (k) => ({ hip: [150, 132], torso: 90, legN: { pts: [[150 + k, 166], [162, 196]] }, legF: { pts: [[150 - k, 166], [138, 196]] }, ...fArms(10, 92) });
    return { front: true, band: 'knees', keys: [
      { t: 0, label: '반쯤 앉아 무릎 바깥으로 밀기', pose: p(13) },
      { t: 0.8, pose: p(28) },
      { t: 1.2, label: '천천히 모으기', pose: p(28) },
      { t: 2.0, pose: p(13) },
    ] };
  })(),
  wgs: (() => {
    const p = (fa) => ({ hip: [132, 150], torso: 38, legN: { ik: [205, 196], bend: 1 }, legF: { ik: [58, 196], bend: -1 }, armN: straight(-82), armF: fa });
    return { keys: [
      { t: 0, label: '런지 자세, 앞발 안쪽에 손 짚기', pose: p(straight(-80)) },
      { t: 0.6, label: '반대 팔을 하늘로 돌려 열기', pose: p(straight(-80)) },
      { t: 1.6, pose: p(straight(90)) },
      { t: 2.4, label: '천천히 내리기, 다음엔 반대쪽', pose: p(straight(90)) },
      { t: 3.4, pose: p(straight(-80)) },
    ] };
  })(),
};

// 본 운동 종목 그림(js/exanim.js)도 같은 엔진으로 그림
// 첫 장면 자세에서 얼마나 갔나 (0 = 첫 자세, 1 = 반대 자세). 그림 2장 겹쳐 보여줄 때 씀
export function phaseOf(m, time) {
  const ks = m.keys, total = ks.at(-1).t, tt = time % total, v = (k) => (k.pose === ks[0].pose ? 0 : 1);
  let i = 0;
  while (i < ks.length - 2 && tt >= ks[i + 1].t) i++;
  const f = (tt - ks[i].t) / (ks[i + 1].t - ks[i].t || 1);
  return v(ks[i]) + (v(ks[i + 1]) - v(ks[i])) * (m.linear ? f : ease(f));
}
export const frameOf = (m, t) => { const r = poseAt(m, t); return { svg: draw(m, r.pose), label: r.label }; };
export const svgOf = (inner, vb = '0 0 300 215') => `<svg viewBox="${vb}" class="stick" role="img" aria-hidden="true">${inner}</svg>`;

export const hasAnim = (id) => !!ANIM[id];
// t초 시점의 그림과 지금 단계 설명
export function moveFrame(id, t) {
  const m = ANIM[id];
  if (!m) return null;
  const r = poseAt(m, t);
  return { svg: draw(m, r.pose), label: r.label };
}
export const moveSvg = (id, t = 0) => `<svg viewBox="0 0 300 215" class="stick" role="img" aria-hidden="true">${moveFrame(id, t)?.svg ?? ''}</svg>`;

export { straight, stand, hands, front, fArms, fLegs };
