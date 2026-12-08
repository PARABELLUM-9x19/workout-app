// 본 운동 종목 동작 애니메이션: 워밍업과 같은 스틱맨 엔진(js/stickman.js), 종목 이름으로 찾음.
// 옆모습이 기본, 옆으로 벌리는 동작(레터럴·플라이·숄더프레스)은 앞(위)에서 본 모습.
import { frameOf, phaseOf, svgOf, straight, stand, front, fArms } from './stickman.js';

const P = (x, y) => [x, y];
const rad = (d) => (d * Math.PI) / 180;
const from = (p, a, len) => [p[0] + Math.cos(rad(a)) * len, p[1] - Math.sin(rad(a)) * len];
// 내려가기(down) ↔ 올라오기(up) 한 회: up에서 시작, 내려가는 데 2초, 버티기 0.3초, 올라오기 1초
function rep(up, down, [l1, l2], { lo = 2, hold = 0.3, hi = 1, rest = 0.4, startDown = false } = {}) {
  const [a, b] = startDown ? [down, up] : [up, down];
  return [
    { t: 0, label: l1, pose: a },
    { t: lo, label: l2, pose: b },
    { t: lo + hold, pose: b },
    { t: lo + hold + hi, pose: a },
    { t: lo + hold + hi + rest, pose: a },
  ];
}
const hold = (pose, label) => [{ t: 0, label, pose }, { t: 2, pose: { ...pose, hip: [pose.hip[0], pose.hip[1] + 1] } }, { t: 4, pose }];

const feet = { legN: { ik: P(156, 196), bend: -1 }, legF: { ik: P(146, 196), bend: -1 } };
const hang = { armN: straight(-90), armF: straight(-92) };

// ── 서서 하는 것 ──
const curl = { db: 'both', keys: rep(stand({ armN: { a1: -84, a2: -84 }, armF: { a1: -88, a2: -88 } }), stand({ armN: { a1: -84, a2: 78 }, armF: { a1: -88, a2: 74 } }), ['팔꿈치는 옆구리에 붙인 채 들기', '2초 천천히 내리기'], { lo: 1, hi: 2, startDown: false }) };
const hammer = { ...curl, keys: rep(curl.keys[0].pose, curl.keys[1].pose, ['엄지가 위로 오게 쥐고 들기', '2초 천천히 내리기'], { lo: 1, hi: 2 }) };
const ohExt = { db: 'near', vb: '0 -24 300 239', keys: rep(stand({ armN: { a1: 98, a2: 95 }, armF: { a1: 102, a2: 99 } }), stand({ armN: { a1: 98, a2: 250 }, armF: { a1: 102, a2: 254 } }), ['팔꿈치 고정, 머리 뒤로 내리기', '팔꿈치만 펴서 올리기']) };
const shrug = { db: 'both', keys: rep(stand({ ...hang }), stand({ ...hang, shrug: 7 }), ['팔 편 채로 어깨만 귀 쪽으로', '1초 버티고 천천히 내리기'], { lo: 0.8, hold: 0.6, hi: 1.4 }) };
const calf = (one) => ({ db: one ? 'near' : 'both', feet: 1, keys: rep(stand({ ...hang, legN: straight(-89), legF: one ? { a1: -100, a2: -150 } : straight(-91) }), stand({ ...hang, hip: P(150, 99), legN: straight(-89), legF: one ? { a1: -100, a2: -150 } : straight(-91) }), [one ? '한 발로 서서 뒤꿈치 최대한 높이' : '뒤꿈치 최대한 높이', '1초 버티고 끝까지 내리기'], { lo: 0.8, hold: 0.8, hi: 1.6 }) });

const squat = (goblet) => {
  const arms = goblet ? { armN: { a1: -55, a2: 85, rel: true }, armF: { a1: -60, a2: 80, rel: true } } : { armN: straight(-88), armF: straight(-92) };
  const downArms = goblet ? arms : { armN: straight(5), armF: straight(2) };
  return { db: goblet ? 'near' : undefined, keys: rep({ hip: P(150, 109), torso: 90, ...feet, ...arms }, { hip: P(116, 150), torso: goblet ? 66 : 50, ...feet, ...downArms }, [goblet ? '덤벨 가슴에 붙이고 엉덩이 뒤로 앉기' : '엉덩이 뒤로 빼며 앉기', '발바닥 전체로 밀고 일어나기']) };
};
const wallSit = { bench: [[P(96, 20), P(96, 200), true, 6]], keys: hold({ hip: P(108, 152), torso: 90, legN: { ik: P(156, 196), bend: -1 }, legF: { ik: P(150, 196), bend: -1 }, armN: straight(-80), armF: straight(-84) }, '벽에 등 붙이고 허벅지 바닥과 평행') };
const rdl = { db: 'both', keys: rep({ hip: P(150, 109), torso: 90, ...feet, ...hang }, { hip: P(126, 113), torso: 18, ...feet, ...hang }, ['엉덩이 뒤로 빼며 덤벨 다리 따라 내리기', '엉덩이 앞으로 밀며 일어나기']) };

// 스플릿 자세: 앞발·뒷발 고정, 엉덩이만 위아래
const split = (db, back = P(92, 196), bench) => ({ db: db ? 'both' : undefined, bench, keys: rep(
  { hip: P(142, back[1] < 190 ? 116 : 110), torso: 88, legN: { ik: P(190, 196), bend: -1 }, legF: { ik: back, bend: -1 }, ...(db ? hang : { armN: straight(-75), armF: straight(-80) }) },
  { hip: P(142, 152), torso: 86, legN: { ik: P(190, 196), bend: -1 }, legF: { ik: back, bend: -1 }, ...(db ? hang : { armN: straight(-75), armF: straight(-80) }) },
  ['상체 세우고 뒷무릎을 바닥 쪽으로', '앞발 뒤꿈치로 밀고 올라오기']) });
const bulgarian = (db) => split(db, P(66, 162), [[P(34, 170), P(96, 170)]]);
const stepUp = { db: 'both', bench: [[P(140, 175), P(228, 175)]], keys: rep(
  { hip: P(178, 86), torso: 88, legN: { ik: P(182, 170), bend: -1 }, legF: { ik: P(162, 150), bend: 1 }, ...hang },
  { hip: P(130, 112), torso: 84, legN: { ik: P(182, 170), bend: -1 }, legF: { ik: P(122, 196), bend: -1 }, ...hang },
  ['벤치 위 발로만 밀고 올라서기', '천천히 내려오기'], { startDown: true, lo: 1.2, hi: 1.8 }) };

// ── 숙여서 하는 것 ──
const bentArms = (row, oneArm) => ({ armN: row ? { ik: P(142, 120), bend: 1 } : { ik: P(172, 152), bend: 1 }, armF: oneArm ? { ik: P(160, 150), bend: 1 } : row ? { ik: P(138, 122), bend: 1 } : { ik: P(168, 152), bend: 1 } });
const bentRow = (oneArm) => ({ db: oneArm ? 'near' : 'both', keys: rep({ hip: P(128, 112), torso: 32, ...feet, ...bentArms(false, oneArm) }, { hip: P(128, 112), torso: 32, ...feet, ...bentArms(true, oneArm) }, ['등 곧게 숙이고 팔꿈치를 엉덩이 쪽으로 당기기', '날개뼈 펴며 천천히 내리기'], { lo: 1, hi: 2, startDown: false }) });
const benchRow = { db: 'near', bench: [[P(64, 158), P(196, 158)]], keys: rep(
  { hip: P(108, 128), torso: 8, legN: { ik: P(122, 196), bend: -1 }, legF: { pts: [P(112, 150), P(70, 150)] }, armN: { ik: P(164, 186), bend: 1 }, armF: { ik: P(166, 151), bend: 1 } },
  { hip: P(108, 128), torso: 8, legN: { ik: P(122, 196), bend: -1 }, legF: { pts: [P(112, 150), P(70, 150)] }, armN: { ik: P(132, 130), bend: 1 }, armF: { ik: P(166, 151), bend: 1 } },
  ['한 손·한 무릎 벤치에, 팔꿈치를 엉덩이 쪽으로', '어깨까지 쭉 펴며 내리기'], { lo: 1, hi: 2 }) };
const chestRow = { db: 'both', bench: [[P(112, 164), P(166, 118), true], [P(104, 170), P(150, 170)]], keys: rep(
  { hip: P(112, 146), torso: 40, legN: { ik: P(82, 196), bend: 1 }, legF: { ik: P(76, 196), bend: 1 }, armN: { ik: P(160, 172), bend: 1 }, armF: { ik: P(156, 172), bend: 1 } },
  { hip: P(112, 146), torso: 40, legN: { ik: P(82, 196), bend: 1 }, legF: { ik: P(76, 196), bend: 1 }, armN: { ik: P(124, 126), bend: 1 }, armF: { ik: P(120, 128), bend: 1 } },
  ['가슴을 벤치에 대고 팔꿈치 뒤로 당기기', '천천히 쭉 펴기'], { lo: 1, hi: 2 }) };
const kickback = { db: 'both', keys: rep({ hip: P(128, 112), torso: 28, ...feet, armN: { a1: 200, a2: -90 }, armF: { a1: 204, a2: -92 } }, { hip: P(128, 112), torso: 28, ...feet, armN: { a1: 200, a2: 200 }, armF: { a1: 204, a2: 204 } }, ['팔꿈치는 몸통 옆에 고정', '뒤로 쭉 펴서 1초 짜기'], { lo: 0.9, hold: 0.5, hi: 1.6 }) };

// ── 앞에서 본 모습 ──
const lat = { front: true, db: 'both', keys: rep(front({ armN: { a1: -78, a2: -84 }, armF: { a1: -102, a2: -96 } }), front({ armN: { a1: 2, a2: -8 }, armF: { a1: -182, a2: -172 } }), ['앞에서 본 모습: 팔꿈치 살짝 굽혀 옆으로', '어깨 높이까지, 천천히 내리기'], { lo: 1, hi: 2 }) };
const rearFly = { front: true, db: 'both', keys: rep(front({ armN: { a1: -80, a2: -100 }, armF: { a1: -100, a2: -80 } }), front({ armN: { a1: -12, a2: -22 }, armF: { a1: -168, a2: -158 } }), ['앞에서 본 모습: 상체 숙이고 팔 옆으로 벌리기', '날개뼈 모으고 천천히 내리기'], { lo: 1, hi: 2 }) };
const fly = (bench) => ({ front: true, db: 'both', bench: bench ? [[P(150, 32), P(150, 160), true, 36]] : undefined, keys: rep(front(fArms(8, 70)), front(fArms(60, 66)), ['위에서 본 모습: 팔꿈치 살짝 굽혀 옆으로 벌리기', '가슴 늘어난 느낌 → 끌어안듯 모으기'], { startDown: true, lo: 1.4, hi: 2 }) });
const sLeg = { legN: { pts: [P(160, 168), P(164, 196)] }, legF: { pts: [P(140, 168), P(136, 196)] } };
const ohp = (seated) => {
  const y = seated ? 41 : 0, base = seated ? { hip: P(150, 150), torso: 90, ...sLeg } : front({});
  return { front: true, db: 'both', vb: seated ? undefined : '0 -24 300 239', bench: seated ? [[P(108, 162), P(192, 162)]] : undefined, keys: rep(
    { ...base, armN: { pts: [P(160, 33 + y), P(157, 6 + y)] }, armF: { pts: [P(140, 33 + y), P(143, 6 + y)] } },
    { ...base, armN: { pts: [P(178, 64 + y), P(180, 36 + y)] }, armF: { pts: [P(122, 64 + y), P(120, 36 + y)] } },
    ['앞에서 본 모습: 귀 옆까지 내리기', '머리 위로 밀어 올리기']) };
};
const arnold = { ...ohp(false), keys: rep(
  front({ armN: { pts: [P(160, 33), P(157, 6)] }, armF: { pts: [P(140, 33), P(143, 6)] } }),
  front({ armN: { pts: [P(160, 88), P(158, 58)] }, armF: { pts: [P(140, 88), P(142, 58)] } }),
  ['손바닥 내 쪽으로, 팔꿈치 앞으로 모아 내리기', '팔꿈치 벌리고 손목 돌리며 밀어 올리기']) };
const twist = { front: true, db: 'near', keys: (() => {
  const p = (x, tilt) => ({ hip: P(150, 180), torso: 90 + tilt, legN: { pts: [P(166, 150), P(178, 192)] }, legF: { pts: [P(134, 150), P(122, 192)] }, armN: { pts: [P(150 + x * 0.4 + 8, 145), P(150 + x, 154)] }, armF: { pts: [P(150 + x * 0.4 - 8, 145), P(150 + x, 154)] } });
  const a = p(-38, 8);
  return [{ t: 0, label: '앞에서 본 모습: 상체 뒤로 기대고 덤벨 좌우로', pose: a }, { t: 1, pose: p(38, -8) }, { t: 2, pose: a }];
})() };

// ── 누워서 하는 것 (머리는 오른쪽) ──
const bench = [[P(58, 166), P(204, 166)]];
const lieLegs = { legN: { ik: P(64, 196), bend: 1 }, legF: { ik: P(58, 196), bend: 1 } };
const press = (floor) => {
  const y = floor ? 190 : 156, b = { hip: P(110, y), torso: 0, head: 0, ...(floor ? { legN: { ik: P(66, 196), bend: 1 }, legF: { ik: P(60, 196), bend: 1 } } : lieLegs) };
  return { db: 'both', bench: floor ? undefined : bench, keys: rep(
    { ...b, armN: { a1: 92, a2: 90 }, armF: { a1: 96, a2: 94 } },
    { ...b, armN: { a1: floor ? 184 : 202, a2: 76 }, armF: { a1: floor ? 188 : 206, a2: 80 } },
    [floor ? '팔꿈치가 바닥에 닿을 때까지' : '가슴 옆까지 2초 내리기', '가슴 위로 밀어 올리기']) };
};
const inclineBench = [[P(132, 164), P(84, 124), true], [P(108, 168), P(176, 168)]];
const inclineBase = { hip: P(140, 154), torso: 140, legN: { ik: P(198, 196), bend: 1 }, legF: { ik: P(192, 196), bend: 1 } };
const inclinePress = { db: 'both', bench: inclineBench, keys: rep(
  { ...inclineBase, armN: { a1: 92, a2: 90 }, armF: { a1: 96, a2: 94 } },
  { ...inclineBase, armN: { a1: 226, a2: 84 }, armF: { a1: 230, a2: 88 } },
  ['어깨 앞까지 2초 내리기', '위로 밀어 올리기']) };
const inclineCurl = { db: 'both', bench: inclineBench, keys: rep(
  { ...inclineBase, armN: { a1: -92, a2: -92 }, armF: { a1: -96, a2: -96 } },
  { ...inclineBase, armN: { a1: -92, a2: 62 }, armF: { a1: -96, a2: 58 } },
  ['팔 뒤로 늘어뜨린 채 들기', '끝까지 천천히 내리기'], { lo: 1, hi: 2 }) };
const skull = { db: 'both', bench, keys: rep(
  { hip: P(110, 156), torso: 0, ...lieLegs, armN: { a1: 98, a2: 98 }, armF: { a1: 102, a2: 102 } },
  { hip: P(110, 156), torso: 0, ...lieLegs, armN: { a1: 98, a2: -8 }, armF: { a1: 102, a2: -4 } },
  ['팔꿈치 고정, 머리 옆으로 내리기', '팔꿈치만 펴서 올리기']) };
const pullover = { db: 'near', keys: rep(
  { hip: P(100, 190), torso: 0, legN: { ik: P(56, 196), bend: 1 }, legF: { ik: P(50, 196), bend: 1 }, armN: straight(88), armF: straight(92) },
  { hip: P(100, 190), torso: 0, legN: { ik: P(56, 196), bend: 1 }, legF: { ik: P(50, 196), bend: 1 }, armN: straight(10), armF: straight(14) },
  ['팔 거의 편 채로 머리 뒤로 넘기기', '가슴 위로 끌어오기'], { lo: 1.8, hi: 1.4 }) };
const thrust = (db, floor) => ({ db: db ? 'hip' : undefined, bench: floor ? undefined : [[P(40, 166), P(108, 166)]], keys: rep(
  floor ? { hip: P(134, 162), torso: 212, legN: { ik: P(178, 196), bend: -1 }, legF: { ik: P(172, 196), bend: -1 }, ...(db ? { armN: { ik: P(134, 152), bend: 1 }, armF: { ik: P(130, 152), bend: 1 } } : { armN: straight(-6), armF: straight(-8) }) }
    : { hip: P(152, 150), torso: 174, legN: { ik: P(206, 196), bend: 1 }, legF: { ik: P(200, 196), bend: 1 }, armN: { ik: P(152, 142), bend: 1 }, armF: { ik: P(148, 142), bend: 1 } },
  floor ? { hip: P(132, 186), torso: 184, legN: { ik: P(178, 196), bend: -1 }, legF: { ik: P(172, 196), bend: -1 }, ...(db ? { armN: { ik: P(132, 178), bend: 1 }, armF: { ik: P(128, 178), bend: 1 } } : { armN: straight(-6), armF: straight(-8) }) }
    : { hip: P(146, 184), torso: 152, legN: { ik: P(206, 196), bend: 1 }, legF: { ik: P(200, 196), bend: 1 }, armN: { ik: P(146, 176), bend: 1 }, armF: { ik: P(142, 176), bend: 1 } },
  [floor ? '엉덩이 내리기' : '등 위쪽은 벤치에, 엉덩이 내리기', '엉덩이 조이며 1초 들어 올리기'], { lo: 1.2, hold: 0.2, hi: 1, startDown: true }) });
const singleBridge = { ...thrust(false, true), keys: thrust(false, true).keys.map((k) => ({ ...k, pose: { ...k.pose, legF: { a1: k.pose.torso - 180, a2: k.pose.torso - 180 } } })) };
const crunch = { keys: rep(
  { hip: P(112, 190), torso: 0, head: 0, legN: { ik: P(66, 196), bend: 1 }, legF: { ik: P(60, 196), bend: 1 }, armN: { a1: -40, a2: 50, rel: true }, armF: { a1: -44, a2: 46, rel: true } },
  { hip: P(112, 190), torso: 32, head: 0, legN: { ik: P(66, 196), bend: 1 }, legF: { ik: P(60, 196), bend: 1 }, armN: { a1: -40, a2: 50, rel: true }, armF: { a1: -44, a2: 46, rel: true } },
  ['명치를 골반 쪽으로 말아 올리기', '천천히 내리기'], { startDown: true, lo: 1, hi: 1.6 }) };
const declineSitup = { bench: [[P(56, 138), P(206, 176)]], keys: rep(
  { hip: P(114, 146), torso: -14, head: 0, legN: { ik: P(64, 128), bend: -1 }, legF: { ik: P(58, 128), bend: -1 }, armN: { a1: -40, a2: 50, rel: true }, armF: { a1: -44, a2: 46, rel: true } },
  { hip: P(114, 146), torso: 72, head: 0, legN: { ik: P(64, 128), bend: -1 }, legF: { ik: P(58, 128), bend: -1 }, armN: { a1: -40, a2: 50, rel: true }, armF: { a1: -44, a2: 46, rel: true } },
  ['발 걸고 등 말아 올리기', '천천히 내려가기'], { startDown: true, lo: 1.2, hi: 1.8 }) };
const legRaise = { keys: rep(
  { hip: P(132, 190), torso: 180, head: 0, legN: straight(4), legF: straight(2), armN: straight(-4), armF: straight(-2) },
  { hip: P(132, 190), torso: 180, head: 0, legN: straight(88), legF: straight(86), armN: straight(-4), armF: straight(-2) },
  ['허리 바닥에 붙이고 다리 들기', '바닥 닿기 직전까지 천천히'], { startDown: true, lo: 1.2, hi: 2 }) };

// ── 엎드려서 하는 것 (머리는 오른쪽) ──
const body = (base, th, legLen = 87) => { const hip = from(base, th, legLen); return { hip, torso: th, sh: from(hip, th, 50) }; };
const pushup = (variant) => {
  const knee = variant === 'knee', dec = variant === 'decline';
  const base = knee ? P(112, 194) : dec ? P(58, 162) : P(56, 194);
  const hand = P(knee ? 196 : 184, 196);
  const mk = (th) => {
    const b = body(base, th, knee ? 45 : 87);
    const legs = knee ? { legN: { pts: [base, P(74, 186)] }, legF: { pts: [P(base[0] - 4, base[1]), P(70, 186)] } } : { legN: { ik: base, bend: 1 }, legF: { ik: P(base[0] - 4, base[1]), bend: 1 } };
    return { hip: b.hip, torso: th, head: 0, ...legs, armN: { ik: hand, bend: 1 }, armF: { ik: P(hand[0] - 4, 196), bend: 1 } };
  };
  const [up, down] = knee ? [38, 12] : dec ? [12, -4] : [26, 9];
  return { bench: dec ? [[P(20, 170), P(84, 170)]] : undefined, keys: rep(mk(up), mk(down), [knee ? '무릎 대고 몸통 일자로 내려가기' : '몸 일자로, 가슴이 바닥 가까이', '바닥 밀어내며 올라오기']) };
};
const plank = { keys: hold((() => { const th = 13.5, hip = from(P(58, 194), th, 87); return { hip, torso: th, head: 0, legN: { ik: P(58, 194), bend: 1 }, legF: { ik: P(54, 194), bend: 1 }, armN: { a1: -90, a2: 0 }, armF: { a1: -92, a2: -2 } }; })(), '팔꿈치는 어깨 아래, 머리부터 발끝까지 일자로') };
const rollout = { roller: true, keys: rep(
  { hip: P(118, 150), torso: 26, head: 0, legN: { pts: [P(120, 194), P(78, 194)] }, legF: { pts: [P(116, 194), P(74, 194)] }, armN: { ik: P(170, 191), bend: 1 }, armF: { ik: P(166, 191), bend: 1 } },
  { hip: P(146, 164), torso: 8, head: 0, legN: { pts: [P(120, 194), P(78, 194)] }, legF: { pts: [P(116, 194), P(74, 194)] }, armN: { ik: P(238, 191), bend: 1 }, armF: { ik: P(234, 191), bend: 1 } },
  ['배에 힘 주고 허리 꺾이지 않게 굴려 나가기', '배로 당겨 돌아오기'], { lo: 2, hold: 0.3, hi: 1.6 }) };

const EX = {
  '덤벨컬': curl, '해머컬': hammer, '인클라인 덤벨 컬': inclineCurl,
  '오버헤드 트라이셉스 익스텐션': ohExt, '라잉 트라이셉스 익스텐션': skull, '덤벨 킥백': kickback,
  '덤벨 슈러그': shrug, '덤벨 카프 레이즈': calf(false), '카프 레이즈': { ...calf(false), db: undefined }, '싱글레그 덤벨 카프 레이즈': calf(true),
  '고블릿 스쿼트': squat(true), '맨몸 스쿼트': squat(false), '점프 스쿼트': squat(false), '월 싯': wallSit,
  '덤벨 루마니안 데드리프트': rdl,
  '덤벨 런지': split(true), '맨몸 런지': split(false), '리버스 런지': split(false),
  '덤벨 불가리안 스플릿 스쿼트': bulgarian(true), '맨몸 불가리안 스플릿 스쿼트': bulgarian(false), '덤벨 스텝업': stepUp,
  '덤벨 벤트오버 로우': bentRow(false), '원암 덤벨로우': bentRow(true), '벤치 원암 덤벨로우': benchRow, '체스트 서포티드 로우': chestRow,
  '사이드 레터럴 레이즈': lat, '인클라인 사이드 레터럴 레이즈': lat,
  '벤트오버 리어 델트 플라이': rearFly, '체스트 서포티드 리어 델트 플라이': rearFly,
  '덤벨 플라이': fly(true), '인클라인 덤벨 플라이': fly(true), '덤벨 플로어 플라이': fly(false),
  '덤벨 숄더프레스': ohp(false), '시티드 덤벨 숄더프레스': ohp(true), '아놀드 프레스': arnold,
  '덤벨 벤치프레스': press(false), '덤벨 플로어 프레스': press(true), '인클라인 덤벨 프레스': inclinePress,
  '덤벨 풀오버': pullover, '덤벨 힙 쓰러스트': thrust(true, false), '글루트 브릿지': thrust(false, true), '싱글레그 글루트 브릿지': singleBridge,
  '덤벨 러시안 트위스트': twist,
  '크런치': crunch, '디클라인 싯업': declineSitup, '레그 레이즈': legRaise, '플랭크': plank, '무릎 AB 롤아웃': rollout,
  '푸시업': pushup(), '니 푸시업': pushup('knee'), '디클라인 푸시업': pushup('decline'), '다이아몬드 푸시업': pushup(), '아처 푸시업': pushup(),
};
// 같은 그림을 쓰지만 설명이 다른 종목
const LABEL = {
  '인클라인 사이드 레터럴 레이즈': ['앞에서 본 모습: 벤치에 옆으로 기대 한 팔씩', '어깨 높이까지, 천천히 내리기'],
  '체스트 서포티드 리어 델트 플라이': ['인클라인 벤치에 가슴 대고 팔 옆으로', '날개뼈 모으고 천천히 내리기'],
  '인클라인 덤벨 플라이': ['위에서 본 모습: 인클라인 벤치에서 옆으로 벌리기', '끌어안듯 모으기'],
  '리버스 런지': ['한 발 뒤로 빼며 뒷무릎 내리기', '앞발로 밀고 돌아오기'],
  '점프 스쿼트': ['앉았다가', '폭발적으로 점프, 착지는 부드럽게'],
  '다이아몬드 푸시업': ['손 모아 삼각형, 팔꿈치 몸에 붙여 내려가기', '삼두로 밀어 올라오기'],
  '아처 푸시업': ['손 넓게, 한쪽 팔로 체중 실어 내려가기', '양쪽 번갈아'],
};
for (const [n, [a, b]] of Object.entries(LABEL)) EX[n] = { ...EX[n], keys: EX[n].keys.map((k, i) => (i === 0 ? { ...k, label: a } : i === 1 ? { ...k, label: b } : k)) };

export const exModel = (name) => EX[name];
export const hasExAnim = (name) => !!EX[name];
export const exAnimNames = () => Object.keys(EX);
export const exFrame = (name, t) => (EX[name] ? frameOf(EX[name], t) : null);
export const exSvg = (name, t = 0) => svgOf(exFrame(name, t)?.svg ?? '', EX[name]?.vb);
export const exPhase = (name, t) => (EX[name] ? phaseOf(EX[name], t) : (1 - Math.cos((t / 4) * 2 * Math.PI)) / 2);
