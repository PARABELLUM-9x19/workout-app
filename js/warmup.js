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
  wgs: ['wgs', '월드 그레이티스트 스트레치', 40, '런지 자세에서 앞발 안쪽에 손 짚고 반대 팔을 하늘로 돌려 열기, 양쪽 번갈아', '뒷다리 쭉 펴고, 손 쪽으로 시선 따라가기'],
};

export function warmupPlan(patterns, equipment = []) {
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
  return [...new Map(out.map((m) => [m[0], m])).values()].map(([id, name, secs, how, tip]) => ({ id, name, secs, how, tip }));
}
export const warmupSecs = (plan) => plan.reduce((n, m) => n + m.secs, 0);

// 종목별 웜업 세트: 무게 쓰는 큰 복합 종목만 본 무게의 55%쯤 × 8회 한 세트를 본세트 앞에 기본으로.
// 고립(어깨 측면·후면, 팔, 종아리)·코어·맨몸·시간형은 없음. snap = 실제로 맞출 수 있는 무게로 맞추는 함수.
const ISO = new Set(['side', 'rear', 'bi', 'tri', 'calf', 'core', 'cardio']);
export const bigLift = (ex) => ex?.kind === 'w' && !!ex.pattern && !ISO.has(ex.pattern);
export function warmSet(ex, working, snap = (w) => w) {
  if (!bigLift(ex) || !(working > 0)) return null;
  const w = snap(working * 0.55);
  return w > 0 && w < working ? { w, r: 8 } : null;
}
