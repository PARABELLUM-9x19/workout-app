// 루틴 자동 생성 (규칙 기반). 내 장비로 가능한 종목만 쓰고, 주 횟수로 분할을 정하고, 목표로 세트·횟수를 정함.
import { canDo } from './db.js';
import { MUSCLES, muscleLoad, hyperReps } from './config.js';
import { genWeights } from './pasthist.js';

// 하루 구성: 동작 패턴 순서 (앞쪽이 중요). '|'는 대체 패턴
const DAYS = {
  'A': ['squat', 'push_h', 'pull_h', 'hinge', 'push_v', 'core', 'side', 'bi'],
  'B': ['lunge', 'push_h', 'pull_v|pull_h', 'glute', 'rear|side', 'core', 'tri', 'calf'],
  '상체': ['push_h', 'pull_h', 'push_v', 'pull_v|pull_h', 'side', 'bi', 'tri', 'rear'],
  '하체': ['squat', 'hinge', 'lunge', 'glute', 'calf', 'core', 'core'],
  // 매일 전신: 날마다 순서와 종목을 바꿔서 같은 부위 같은 자극이 겹치지 않게
  'F1': ['squat', 'push_h', 'pull_h', 'hinge', 'push_v', 'core', 'side', 'bi'],
  'F2': ['lunge', 'push_h', 'pull_v|pull_h', 'glute', 'rear|side', 'core', 'tri', 'calf'],
  'F3': ['hinge', 'push_v', 'pull_h', 'squat', 'push_h', 'core', 'bi', 'rear|side'],
  '밀기': ['push_h', 'push_v', 'push_h', 'side', 'tri', 'tri'],
  '당기기': ['pull_h', 'pull_v|pull_h', 'hinge', 'rear', 'bi', 'bi'],
};
const SPLITS = {
  2: { name: '전신 2일', days: [['전신 A', 'A'], ['전신 B', 'B']] },
  3: { name: '전신 A/B 번갈아', days: [['전신 A', 'A'], ['전신 B', 'B']] },
  4: { name: '상하체 2분할', days: [['상체', '상체'], ['하체', '하체']] },
  5: { name: '밀기·당기기·하체 3분할', days: [['밀기', '밀기'], ['당기기', '당기기'], ['하체', '하체']] },
  6: { name: '밀기·당기기·하체 3분할', days: [['밀기', '밀기'], ['당기기', '당기기'], ['하체', '하체']] },
};
// 매일 전신 벌크업: 종목 수와 상관없이 그날 꼭 넣는 종목 [패턴, 우선 종목]. 전신 A 이두는 전신 C 인클라인 컬과 그립을 바꿔 해머컬
const EXTRA = { F1: [['bi', '해머컬'], ['calf', '덤벨 카프 레이즈']] };
const FULL = { name: '매일 전신 (종목 로테이션)', days: [['전신 A', 'F1'], ['전신 B', 'F2'], ['전신 C', 'F3']] };
const COUNT = { 5: 4, 20: 4, 30: 5, 45: 6, 60: 7, 90: 7 }; // 시간당 종목 수
const ISO = new Set(['side', 'rear', 'bi', 'tri', 'calf', 'core']);

// 목표별 세트·횟수 (시간형은 초)
// 철봉 시작 단계는 횟수 적게. 다음 단계(친업·풀업·레그레이즈)는 자동 구성에 안 넣고 종목 '더 어려운 변형'으로만
const BAR_START = { '네거티브 풀업': 5, '행잉 니 레이즈': 10 };
const BAR_LATER = new Set(['친업', '풀업', '행잉 레그레이즈']);
function dose(goal, ex, pattern) {
  if (BAR_START[ex.name]) return { sets: 3, reps: BAR_START[ex.name] };
  if (ex.kind === 't') return { sets: 3, reps: goal === '체력' ? 45 : 30 };
  if (goal === '근력') return ISO.has(pattern) ? { sets: 3, reps: 10 } : { sets: 4, reps: ex.kind === 'r' ? 8 : 6 };
  if (goal === '체력') return { sets: 3, reps: 15 };
  return { sets: 3, reps: ex.kind === 'w' ? hyperReps(ex, pattern) : 12 };
}

// 세부 근육별 주간 세트 목표 (주동근 1, 보조근 0.5로 셈).
// 벌크업: 근육량이 가장 많이 느는 가슴·등 12~15, 하체 8~15, 어깨 너비(측면) 8~15, 이두 6~15·삼두 6~12, 종아리 0~5. 전면 어깨는 프레스로 이미 채워짐
// 스트렝스·커팅: 큰 근육 6~12만 챙기고 나머지는 무리 안 함
const BIG = { 가슴: [6, 12], 등: [6, 12], 대퇴사두: [6, 12], 햄스트링: [4, 12], 둔근: [0, 12] };
export const VOLUME_TARGET = {
  근비대: { 가슴: [12, 15], 등: [12, 15], 대퇴사두: [8, 15], 둔근: [6, 15], 햄스트링: [6, 12], 전면어깨: [0, 12], 측면어깨: [8, 15], 후면어깨: [4, 12], 이두: [6, 15], 삼두: [6, 12], 종아리: [0, 5], 코어: [0, 12] },
  근력: { ...BIG, 전면어깨: [0, 10], 측면어깨: [0, 8], 후면어깨: [0, 8], 이두: [0, 8], 삼두: [0, 8], 종아리: [0, 6], 코어: [0, 10] },
};
VOLUME_TARGET.체력 = VOLUME_TARGET.근력;
// 한 번에 쓸 시간이 길면 상한을 올림 (최대 18 = 비효율 직전)
const MINUTE_BONUS = { 5: -3, 20: -3, 30: 0, 45: 3, 60: 3, 90: 3 };
const range = (goal, m, minutes = 30) => {
  const [lo, hi] = (VOLUME_TARGET[goal] ?? VOLUME_TARGET.근비대)[m];
  return [lo, Math.min(18, Math.max(lo + 2, hi + (MINUTE_BONUS[minutes] ?? 0)))];
};
// 모자란 근육을 채울 때 새로 넣을 패턴 (고립 위주)
const FILL = { 측면어깨: ['side'], 후면어깨: ['rear'], 이두: ['bi'], 삼두: ['tri'], 종아리: ['calf'], 둔근: ['glute'], 햄스트링: ['hinge'], 코어: ['core'], 가슴: ['push_h'], 등: ['pull_v', 'pull_h'], 대퇴사두: ['lunge', 'squat'], 전면어깨: ['push_v'] };
export const SET_SECONDS = 160; // 세트당 수행 40초 + 휴식 2분
// 근육이 늘어난 자세에서 부하가 큰 종목 (늘어난 구간 자극이 근비대에 유리)
const STRETCH = new Set(['덤벨 루마니안 데드리프트', '덤벨 불가리안 스플릿 스쿼트', '맨몸 불가리안 스플릿 스쿼트', '인클라인 덤벨 컬', '오버헤드 트라이셉스 익스텐션', '덤벨 풀오버', '디클라인 푸시업']);

// 루틴을 주 days회 돌릴 때 근육별 주간 세트 예상
function weekly(routines, byId, days) {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  for (const r of routines) for (const i of r.items) for (const [m, f] of Object.entries(muscleLoad(byId[i.exerciseId]))) out[m] += i.sets * f;
  for (const m of MUSCLES) out[m] = (out[m] * days) / routines.length;
  return out;
}
const primary = (e) => Object.entries(muscleLoad(e)).find(([, f]) => f === 1)?.[0];

// 1) 넘치는 근육: 세트 2까지 빼기 → 종목 빼기(하루 4종목까지) → 1세트까지
// 2) 모자란 근육: 주동 종목에 세트 추가(최대 4), 없으면 고립 종목을 새로 넣음
// 3) 시간이 남으면 상한 안에서 덜 찬 근육부터 세트·종목 추가
function balance(routines, byId, days, goal, minutes, avail, rank) {
  const lo = (m) => range(goal, m, minutes)[0], hi = (m) => range(goal, m, minutes)[1];
  const per = days / routines.length;
  const budget = Math.floor((minutes * 60) / SET_SECONDS);
  const tot = (r) => r.items.reduce((n, i) => n + i.sets, 0);
  const all = () => routines.flatMap((r) => r.items.map((it, idx) => ({ r, it, idx, e: byId[it.exerciseId] })));
  const fits = (w, e, add) => Object.entries(muscleLoad(e)).every(([m, f]) => w[m] + per * f * add <= (f === 1 ? hi(m) : Math.max(hi(m), 18)));
  // 루틴 하나에 m을 키우는 종목 새로 넣기 (그 루틴에 없는 것, 세트 많이 안 찬 루틴부터)
  const addNew = (m, w, sets, limit = budget) => {
    for (const r of routines.slice().sort((a, b) => tot(a) - tot(b))) {
      if (tot(r) + sets > Math.max(limit, 6)) continue;
      const have = new Set(r.items.map((i) => i.exerciseId));
      for (const pat of FILL[m] ?? []) {
        const e = avail.filter((x) => x.pattern === pat && !have.has(x.id) && fits(w, x, sets)).sort((a, b) => rank(a) - rank(b))[0];
        if (e) { r.items.push({ exerciseId: e.id, sets, reps: dose(goal, e, pat).reps }); return true; }
      }
    }
    return false;
  };
  for (let guard = 0; guard < 150; guard++) {
    const w = weekly(routines, byId, days);
    const over = MUSCLES.filter((m) => w[m] > hi(m)).sort((a, b) => w[b] - hi(b) - (w[a] - hi(a)));
    if (over.length) {
      const pick = (f, sort) => over.map((m) => all().filter((x) => primary(x.e) === m && f(x)).sort(sort)[0]).find(Boolean);
      const late = (a, b) => b.it.sets - a.it.sets || b.idx - a.idx;
      const c = pick((x) => x.it.sets > 2, late);
      if (c) { c.it.sets--; continue; }
      const d = pick((x) => x.r.items.length > 4, (a, b) => b.idx - a.idx);
      if (d) { d.r.items.splice(d.idx, 1); continue; }
      const e = pick((x) => x.it.sets > 1, late);
      if (!e) break;
      e.it.sets--;
      continue;
    }
    const under = MUSCLES.filter((m) => w[m] < lo(m)).sort((a, b) => w[a] - lo(a) - (w[b] - lo(b)));
    let done = false;
    for (const m of under) {
      if (FILL[m]?.[0] && ['side', 'rear', 'bi', 'tri', 'calf', 'glute'].includes(FILL[m][0]) && !all().some((x) => primary(x.e) === m) && addNew(m, w, 2, budget + 4)) { done = true; break; } // 주동 종목이 없으면 고립 종목부터
      const c = all().filter((x) => primary(x.e) === m && x.it.sets < 4 && fits(w, x.e, 1)).sort((a, b) => a.it.sets - b.it.sets || tot(a.r) - tot(b.r))[0];
      if (c) { c.it.sets++; done = true; break; }
      if (addNew(m, w, 2, budget + 4)) { done = true; break; }
    }
    if (!done) break;
  }
  for (let guard = 0; guard < 200; guard++) {
    const w = weekly(routines, byId, days);
    const c = all().filter((x) => primary(x.e) && x.it.sets < 4 && tot(x.r) < budget && fits(w, x.e, 1))
      .sort((a, b) => w[primary(a.e)] / hi(primary(a.e)) - w[primary(b.e)] / hi(primary(b.e)) || tot(a.r) - tot(b.r) || a.it.sets - b.it.sets || a.idx - b.idx)[0];
    // 기존 종목에 세트 더하기가 덜 찬 근육(목표 70% 미만)이 아니면, 비어 있는 근육에 새 종목을 먼저 넣음
    const gap = MUSCLES.filter((m) => FILL[m] && w[m] / hi(m) < 0.7).sort((a, b) => w[a] / hi(a) - w[b] / hi(b));
    if (gap.length && (!c || w[primary(c.e)] / hi(primary(c.e)) >= 0.7) && gap.some((m) => addNew(m, w, 2))) continue;
    if (!c) break;
    c.it.sets++;
  }
}

// 빠른 선택 장비 칩 → 장비 목록. 덤벨은 내가 가진 다른 장비(벤치 등)도 같이 씀
export const EQ_PRESET = { 맨몸: ['매트'], 철봉: ['매트', '풀업바'], 덤벨: ['매트', '덤벨'], 밴드: ['매트', '밴드'] };
export const presetEquipment = (eq, mine = []) => (eq === '덤벨' ? [...new Set([...mine, ...EQ_PRESET.덤벨])] : EQ_PRESET[eq] ?? EQ_PRESET.맨몸);

const GOAL_NAME = { 근비대: '벌크업', 근력: '스트렝스', 체력: '커팅' };

export function generateRoutines(exercises, { equipment, goal, days, minutes, split: mode = 'full', pastHist, gym = false }) {
  const gw = genWeights(pastHist); // 과거 기록: 많이 해본 종목·약했던 부위를 살짝 앞으로
  const avail = exercises.filter((e) => e.pattern && canDo(e, equipment) && !BAR_LATER.has(e.name));
  const full = mode === 'full';
  const ppl = mode === 'ppl'; // 3분할 순환: 밀기→당기기→하체, 며칠 쉬어도 순서대로 이어감 (주 6회 분량으로 계산)
  if (ppl) days = 6;
  const split = ppl ? SPLITS[5] : full ? { ...FULL, days: FULL.days.slice(0, Math.min(3, Math.max(2, days))) } : SPLITS[Math.min(6, Math.max(2, days))];
  // 매일 전신을 주 4회 이상 하면 종목당 세트를 1개 줄여 회복 여유 확보
  const doseFor = (ex, p) => { const d = dose(goal, ex, p); return full && days >= 4 ? { ...d, sets: Math.max(2, d.sets - 1) } : d; };
  const used = new Set();
  // 무게를 올릴 수 있는 덤벨 종목을 먼저, 체력 목표면 맨몸 먼저. 이미 다른 날 쓴 종목은 뒤로.
  let prev = new Set(); // 매일 전신: 바로 전날 종목은 피하고, 그 전 종목은 살짝만 뒤로
  const rank = (e) => (full ? (prev.has(e.id) ? 10 : used.has(e.id) ? 0.8 : 0) : (used.has(e.id) ? 10 : 0)) + (goal === '체력' ? (e.kind === 'w' ? 1 : 0) : (e.kind === 'w' ? 0 : 1)) - (e.needs?.includes('벤치') && !ISO.has(e.pattern) ? 0.5 : 0) - (goal === '근비대' && STRETCH.has(e.name) ? 0.3 : 0) - (e.needs?.includes('복근롤러') ? 1.5 : 0) - (BAR_START[e.name] ? 1.5 : 0) - (gym && e.needs?.includes('헬스장') ? 3 : 0) - (gw ? Math.min(0.4, (gw.fam[e.name] ?? 0) / 500) + (gw.weak.includes(e.part) ? 0.3 : 0) : 0); // 벤치·롤러 있으면 그 종목 우선 (가동범위·강도 큼)
  const routines = split.days.map(([name, key]) => {
    const n = COUNT[minutes] ?? 5;
    const items = [];
    const today = new Set();
    for (const slot of DAYS[key]) {
      if (items.length >= n) break;
      for (const pattern of slot.split('|')) {
        const pick = avail.filter((e) => e.pattern === pattern && !today.has(e.id)).sort((a, b) => rank(a) - rank(b))[0];
        if (pick) { today.add(pick.id); used.add(pick.id); items.push({ exerciseId: pick.id, ...doseFor(pick, pattern) }); break; }
      }
    }
    for (const [pattern, nm] of (full && goal === '근비대' && EXTRA[key]) || []) {
      const ok = avail.filter((x) => x.pattern === pattern && !today.has(x.id));
      const e = ok.find((x) => x.name === nm) ?? ok.sort((a, b) => rank(a) - rank(b))[0];
      if (e) { today.add(e.id); used.add(e.id); items.push({ exerciseId: e.id, ...doseFor(e, pattern) }); }
    }
    if (goal === '체력') {
      const c = avail.find((e) => e.pattern === 'cardio' && !today.has(e.id));
      if (c) items.push({ exerciseId: c.id, ...doseFor(c, 'cardio') });
    }
    prev = today;
    return { name, items };
  });
  const byId = Object.fromEntries(exercises.map((e) => [e.id, e]));
  if (routines.length) balance(routines, byId, days, goal, minutes, avail, rank);
  const eq = equipment.length ? equipment.join('·') : '맨몸';
  const reason = `${eq}로 할 수 있는 운동만 골랐어. ${full ? `매일 전신으로 하되 전신 ${split.days.map((d) => d[0].slice(-1)).join('→')} 순서로 종목을 바꿔 돌려,` : `주 ${days}회라 ${split.name},`} ${GOAL_NAME[goal] ?? goal} 목표라 ${goal === '근력' ? '무겁게 적은 횟수' : goal === '체력' ? '가볍게 많은 횟수' : '중간 무게로 10~12회'}. 근육을 12개로 쪼개서 ${goal === '근비대' ? '가슴·등 주 10~15세트, 하체 8~15, 어깨 옆쪽 8~15, 이두 6~15·삼두 6~12' : '큰 근육 주 6~12세트'}(보조로 쓰인 근육은 반 세트로 셈)에 맞춰 세트·종목을 채웠어.${goal === '근비대' ? ' 근육이 늘어난 자세에서 버티는 종목을 우선 골랐어.' : ''} 매 세트 2~3개 더 할 수 있을 때 멈춰. 세트 사이는 2~3분 쉬어야 질 높은 세트가 나와.`;
  return { routines, reason, avail: avail.length };
}

// 시간 없는 날 짧은 버전: 오늘 루틴에서 하체·밀기·당기기(20분이면 + 힌지·어깨) 큰 종목만 골라 2세트씩, 휴식 짧게.
// 슈퍼세트로 안 묶음 (덤벨 원판을 라운드마다 갈아끼우지 않게, 순서는 무게순 정렬이 맡음)
const QUICK = {
  5: { rest: 45, sets: 1, slots: ['squat|lunge', 'push_h|push_v', 'pull_h|pull_v'] },
  10: { rest: 60, slots: ['squat|lunge', 'push_h|push_v', 'pull_h|pull_v'] },
  20: { rest: 75, slots: ['squat|lunge', 'push_h|push_v', 'pull_h|pull_v', 'hinge|glute', 'side|push_v|rear'] },
  30: { rest: 90, slots: ['squat|lunge', 'push_h|push_v', 'pull_h|pull_v', 'hinge|glute', 'side|push_v|rear', 'bi|tri'] },
};
export const QUICK_SET_SECONDS = 40; // 세트 수행 시간 (예상 시간 계산용)

export function quickPlan(items, exercises, minutes) {
  const q = QUICK[minutes];
  const byId = Object.fromEntries(exercises.map((e) => [e.id, e]));
  const out = [];
  for (const slot of q.slots) {
    const pats = slot.split('|');
    const it = items.find((i) => pats.includes(byId[i.exerciseId]?.pattern) && !out.includes(i));
    if (it) out.push(it);
  }
  // 루틴에 그 동작이 없으면 루틴 앞쪽 종목으로 채움
  const n = q.slots.length;
  for (const it of items) if (out.length < n && !out.includes(it)) out.push(it);
  const picked = items.filter((i) => out.includes(i)).map((i) => ({ ...i, sets: q.sets ?? 2 }));
  const sets = picked.length * (q.sets ?? 2);
  return { items: picked, rest: q.rest, minutes: Math.round((sets * (QUICK_SET_SECONDS + q.rest)) / 60) };
}
