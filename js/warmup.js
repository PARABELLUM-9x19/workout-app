// 운동 전 워밍업: 오늘 할 종목의 동작 패턴에 맞춘 동적 스트레칭 3~5분 (정적 스트레칭은 운동 뒤로).
// 동작마다 그림(js/stickman.js의 id)·설명·주의 한 줄.
// '밴드'(고무 밴드·풀업 밴드) 동작은 장비에 밴드가 있을 때만.
const LEGS = new Set(['squat', 'lunge', 'hinge', 'glute', 'calf']);
const PUSH = new Set(['push_h', 'push_v']);
const PULL = new Set(['pull_h', 'pull_v']);
const SHOULDER = new Set(['push_v', 'side', 'rear']);

const M = {
  march: ['march', '제자리 무릎 들기', 30, '제자리에서 무릎을 허리 높이까지 번갈아 들며 팔도 같이 흔들어', '허리 굽히지 말고 상체 세운 채로'],
  armCircle: ['armCircle', '팔 돌리기', 30, '팔 쭉 펴고 작은 원에서 큰 원으로, 앞 15초 뒤 15초', '어깨 으쓱하지 말고 팔꿈치 쭉 편 채로'],
  bandDislocate: ['bandDislocate', '밴드 어깨 돌리기', 30, '밴드를 넓게 잡고 팔 편 채로 머리 위 넘겨 엉덩이 뒤까지 갔다 오기', '어깨 아프면 손 간격을 더 넓게'],
  chestOpen: ['chestOpen', '가슴 열기', 30, '팔을 옆으로 크게 벌려 가슴 펴고 앞으로 모으기를 리듬 있게 반복', '팔 벌릴 때 가슴을 앞으로 내밀기'],
  pullApart: ['pullApart', '밴드 풀어파트', 30, '팔 편 채로 가슴 앞에서 밴드를 양옆으로 당겨 날개뼈 모으고 천천히 돌아오기', '어깨 으쓱하지 말고 날개뼈로 당기기'],
  catCow: ['catCow', '고양이-소', 30, '네발 자세에서 숨 내쉬며 등 둥글게, 들이쉬며 가슴 내밀고 허리 펴기', '목만 까딱이지 말고 등 전체를 움직이기'],
  legSwing: ['legSwing', '레그 스윙', 30, '벽 잡고 다리를 앞뒤로 크게 흔들기, 한쪽 15초씩', '허리는 세우고 다리만 흔들기, 반동은 조금씩 크게'],
  squat: ['squat', '천천히 맨몸 스쿼트', 30, '3초 내려가고 바닥에서 무릎 밀어 벌린 뒤 일어나기, 8~10회', '무릎이 안으로 모이지 않게, 발끝 방향으로'],
  goodMorning: ['goodMorning', '굿모닝 힙 힌지', 30, '손을 머리 뒤에 두고 무릎 살짝 굽힌 채 엉덩이 뒤로 빼며 상체 숙였다 펴기', '등이 굽지 않게, 허벅지 뒤가 당기는 데까지만'],
  bandHip: ['bandHip', '밴드 힙 오픈', 30, '밴드를 두 번 접어 무릎 위에 걸고 반쯤 앉은 자세로 무릎을 바깥으로 밀었다 모으기', '발바닥 전체로 버티고 무릎만 바깥으로'],
  armHug: ['armHug', '팔 껴안기 스윙', 30, '팔을 옆으로 활짝 벌렸다가 가슴 앞에서 서로 껴안듯 교차, 위아래 팔 번갈아', '등을 둥글게 말지 말고 상체는 세운 채로'],
  armSwing: ['armSwing', '팔 앞뒤 스윙', 30, '팔 쭉 펴고 한 팔은 앞으로 한 팔은 뒤로, 번갈아 크게 흔들기', '허리 젖히지 말고 어깨 힘 빼고'],
  sideLegSwing: ['sideLegSwing', '레그 스윙 (옆)', 30, '벽 잡고 다리를 몸 앞에서 옆으로 크게 휘두르기, 한쪽 15초씩', '상체는 세우고 골반이 따라 돌지 않게'],
  wideSquat: ['wideSquat', '와이드 스쿼트', 30, '발을 어깨보다 넓게 벌리고 무릎을 발끝 방향으로 밀며 앉았다 일어나기, 8~10회', '무릎이 안으로 모이지 않게, 가슴은 세우고'],
  wgs: ['wgs', '월드 그레이티스트 스트레치', 40, '런지 자세에서 앞발 안쪽에 손 짚고 반대 팔을 하늘로 돌려 열기, 양쪽 번갈아', '뒷다리 쭉 펴고, 손 쪽으로 시선 따라가기'],
};

// 매일 조금씩 변화: 같은 역할의 동작 후보를 날짜(seed = 일 수)로 돌려 고름. 같은 날은 같은 구성. seed 0이면 기본 동작.
const ALT = { chestOpen: M.armHug, armCircle: M.armSwing, legSwing: M.sideLegSwing, squat: M.wideSquat };
export const daySeed = (date) => { const d = new Date(date); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); };
export function warmupPlan(patterns, equipment = [], seed = 0) {
  const pick = (m) => { const k = Object.keys(ALT).indexOf(m[0]); return k >= 0 && Math.floor(seed / (k + 1)) % 2 ? ALT[m[0]] : m; };
  const p = new Set(patterns);
  const has = (set) => [...set].some((x) => p.has(x));
  const band = equipment.includes('밴드');
  const legs = has(LEGS), push = has(PUSH), pull = has(PULL), upper = push || pull || has(SHOULDER);
  const out = [M.march];
  if (upper) out.push(band ? M.bandDislocate : M.armCircle);
  if (push) out.push(M.chestOpen);
  if (pull) out.push(band ? M.pullApart : M.catCow);
  if (legs) out.push(M.legSwing, M.squat);
  if (p.has('hinge') || p.has('glute')) out.push(M.goodMorning);
  if (legs && band) out.push(M.bandHip);
  if (legs || (push && pull)) out.push(M.wgs);
  if (out.length < 4) out.push(M.armCircle, M.catCow, M.squat); // 코어만 하는 날 등: 전신 기본
  return [...new Map(out.map(pick).map((m) => [m[0], m])).values()].map(([id, name, secs, how, tip]) => ({ id, name, secs, how, tip }));
}
export const warmupSecs = (plan) => plan.reduce((n, m) => n + m.secs, 0);
// 시간 고르기 카드: 시작 전에만. 워밍업 시작하면(wo.timed) 그때 고른 시간·컨디션으로 고정하고 숨김
export const planOpen = (wo) => !!wo?.pending && !wo.timed;

// 종목별 웜업 세트: 무게 쓰는 큰 복합 종목만 본 무게의 55%쯤 × 8회 한 세트를 본세트 앞에 기본으로.
// 큰 복합 55%, 고립(어깨 측면·후면, 팔, 종아리) 50%, 한 세트만. 코어·맨몸·시간형은 없음. snap = 실제로 맞출 수 있는 무게로 맞추는 함수.
const ISO = new Set(['side', 'rear', 'bi', 'tri', 'calf', 'core', 'cardio']);
export const bigLift = (ex) => ex?.kind === 'w' && !!ex.pattern && !ISO.has(ex.pattern);
// 웜업 세트를 낼 수 있는 종목: 무게 종목 중 코어·유산소 빼고 (고립 포함)
export const canWarm = (ex) => ex?.kind === 'w' && !!ex.pattern && ex.pattern !== 'core' && ex.pattern !== 'cardio';
export function warmSet(ex, working, snap = (w) => w) {
  if (!canWarm(ex) || !(working > 0)) return null;
  const w = snap(working * (bigLift(ex) ? 0.55 : 0.5));
  return w > 0 && w < working ? { w, r: 8 } : null;
}

// 운동 뒤 쿨다운: 오래 버티는 정적 스트레칭. 그날 쓴 동작 패턴의 근육만, 마지막은 호흡. (워밍업은 반동 있는 동적, 이건 반대)
const C = {
  chest: ['chest', '문틀 가슴 늘리기', 40, '팔꿈치를 90도로 문틀에 대고 한 발 앞으로 내딛어 가슴 앞쪽 늘리기, 양쪽 20초씩', '어깨 앞이 찌릿하면 팔 높이를 낮추기'],
  cross: ['cross', '팔 가로질러 어깨 뒤 늘리기', 40, '한 팔을 가슴 앞으로 가로질러 반대 팔로 당겨 안기, 양쪽 20초씩', '어깨가 귀로 올라가지 않게 내리고'],
  child: ['child', '아이 자세', 40, '무릎 꿇고 엉덩이를 발뒤꿈치로 보내며 팔을 앞으로 쭉 뻗어 등과 옆구리 늘리기', '숨을 길게 내쉬며 팔을 더 멀리'],
  biceps: ['biceps', '벽 이두 늘리기', 40, '손바닥을 벽에 대고 팔을 편 채 몸을 반대로 돌려 팔 앞쪽 늘리기, 양쪽 20초씩', '손목이 아프면 각도를 줄이기'],
  triceps: ['triceps', '머리 뒤 삼두 늘리기', 40, '한 팔을 머리 뒤로 접어 반대 손으로 팔꿈치를 당기기, 양쪽 20초씩', '허리가 꺾이지 않게 배에 힘 약간'],
  quad: ['quad', '서서 허벅지 앞 당기기', 40, '벽을 잡고 한 발을 엉덩이 쪽으로 당겨 무릎 모으기, 양쪽 20초씩', '허리를 젖히지 말고 골반을 앞으로 살짝'],
  ham: ['ham', '앉아서 허벅지 뒤 늘리기', 40, '한 다리는 쭉 펴고 반대 다리는 접어 앉아 등을 펴고 상체를 숙이기, 양쪽 20초씩', '등을 굽히지 말고 가슴을 발 쪽으로'],
  glute: ['glute', '4자 엉덩이 늘리기', 40, '누워서 한쪽 발목을 반대 무릎 위에 올리고 허벅지 뒤를 잡아 당기기, 양쪽 20초씩', '머리와 어깨는 바닥에 편하게'],
  calf: ['calf', '벽 종아리 늘리기', 40, '벽을 짚고 한 발을 뒤로 뻗어 뒤꿈치를 바닥에 누르기, 양쪽 20초씩', '뒤꿈치가 뜨지 않게, 발끝은 정면'],
  cobra: ['cobra', '코브라 자세', 30, '엎드려 손으로 바닥을 밀어 가슴을 들고 배 앞쪽 늘리기', '아프면 팔꿈치로 낮춰서'],
  breath: ['breath', '깊은 호흡', 30, '누워서 코로 4초 들이쉬고 6초 내쉬기를 반복해 심박 내리기', ''],
};
export function cooldownPlan(patterns) {
  const p = new Set(patterns);
  const any = (...ks) => ks.some((k) => p.has(k));
  const out = [];
  if (p.has('push_h')) out.push(C.chest);
  if (any('push_h', 'push_v', 'side', 'rear')) out.push(C.cross);
  if (any('pull_h', 'pull_v')) out.push(C.child);
  if (p.has('bi') || any('pull_h', 'pull_v')) out.push(C.biceps);
  if (p.has('tri') || any('push_h', 'push_v')) out.push(C.triceps);
  if (any('squat', 'lunge')) out.push(C.quad);
  if (any('squat', 'lunge', 'hinge', 'glute')) out.push(C.ham, C.glute);
  if (p.has('calf')) out.push(C.calf);
  if (p.has('core')) out.push(C.cobra);
  const list = [...new Map(out.map((m) => [m[0], m])).values()].slice(0, 7);
  if (list.length < 3) list.push(C.child, C.cross, C.ham);
  list.push(C.breath);
  return [...new Map(list.map((m) => [m[0], m])).values()].map(([id, name, secs, how, tip]) => ({ id, name, secs, how, tip }));
}
