// 루틴 자동 생성 (규칙 기반). 내 장비로 가능한 종목만 쓰고, 주 횟수로 분할을 정하고, 목표로 세트·횟수를 정함.
import { canDo } from './db.js';
import { PARTS, SECONDARY } from './config.js';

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
const FULL = { name: '매일 전신 (종목 로테이션)', days: [['전신 A', 'F1'], ['전신 B', 'F2'], ['전신 C', 'F3']] };
const COUNT = { 20: 4, 30: 5, 45: 6, 60: 7 }; // 시간당 종목 수
const ISO = new Set(['side', 'rear', 'bi', 'tri', 'calf', 'core']);

// 목표별 세트·횟수 (시간형은 초)
function dose(goal, ex, pattern) {
  if (ex.kind === 't') return { sets: 3, reps: goal === '체력' ? 45 : 30 };
  if (goal === '근력') return ISO.has(pattern) ? { sets: 3, reps: 10 } : { sets: 4, reps: ex.kind === 'r' ? 8 : 6 };
  if (goal === '체력') return { sets: 3, reps: 15 };
  return { sets: 3, reps: ISO.has(pattern) ? 12 : 10 };
}

// 부위별 주간 세트 목표 (보조 부위 0.5로 셈).
// 벌크업: 근육량이 가장 많이 느는 가슴·광배를 우선(10~15), 하체 8~15, 어깨·팔은 복합운동 보조로 이미 채워져서 6~12
// 스트렝스는 종목당 주 5~9세트면 충분, 대신 무겁게
export const VOLUME_TARGET = {
  근비대: { 가슴: [10, 15], 등: [10, 15], 하체: [8, 15], 어깨: [6, 12], 팔: [6, 12], 코어: [0, 14] },
  근력: [6, 12], 체력: [6, 12],
};
// 한 번에 쓸 시간이 길면 상한을 중간 효율 구간(최대 18)까지 올림
const MINUTE_BONUS = { 20: -3, 30: 0, 45: 3, 60: 3 };
const range = (goal, p, minutes = 30) => {
  const t = VOLUME_TARGET[goal] ?? VOLUME_TARGET.근비대;
  const [lo, hi] = Array.isArray(t) ? t : t[p];
  return [lo, Math.max(lo + 2, hi + (MINUTE_BONUS[minutes] ?? 0))];
};
export const SET_SECONDS = 160; // 세트당 수행 40초 + 휴식 2분
// 근육이 늘어난 자세에서 부하가 큰 종목 (늘어난 구간 자극이 근비대에 유리)
const STRETCH = new Set(['덤벨 루마니안 데드리프트', '덤벨 불가리안 스플릿 스쿼트', '맨몸 불가리안 스플릿 스쿼트', '인클라인 덤벨 컬', '오버헤드 트라이셉스 익스텐션', '덤벨 풀오버', '디클라인 푸시업']);

// 루틴을 주 days회 돌릴 때 부위별 주간 세트 예상
function weekly(routines, byId, days) {
  const out = Object.fromEntries(PARTS.map((p) => [p, 0]));
  for (const r of routines) for (const i of r.items) {
    const e = byId[i.exerciseId];
    out[e.part] += i.sets;
    for (const [p, f] of Object.entries(SECONDARY[e.pattern] ?? {})) if (p !== e.part) out[p] += i.sets * f;
  }
  for (const p of PARTS) out[p] = (out[p] * days) / routines.length;
  return out;
}

// 넘치는 부위는 세트를 2까지 빼고 → 종목을 빼고(하루 4종목까지) → 그래도 넘치면 1세트까지, 모자란 부위는 주동 종목에 세트를 더함(최대 4세트)
function balance(routines, byId, days, goal, minutes) {
  const lo = (p) => range(goal, p, minutes)[0], hi = (p) => range(goal, p, minutes)[1];
  const all = () => routines.flatMap((r) => r.items.map((it, idx) => ({ r, it, idx, e: byId[it.exerciseId] })));
  for (let guard = 0; guard < 100; guard++) {
    const w = weekly(routines, byId, days);
    const over = PARTS.filter((p) => w[p] > hi(p)).sort((a, b) => w[b] - hi(b) - (w[a] - hi(a)));
    const under = PARTS.filter((p) => w[p] < lo(p)).sort((a, b) => w[a] - lo(a) - (w[b] - lo(b)));
    if (over.length) {
      const pick = (f, sort) => over.map((p) => all().filter((x) => x.e.part === p && f(x)).sort(sort)[0]).find(Boolean);
      const late = (a, b) => b.it.sets - a.it.sets || b.idx - a.idx;
      const c = pick((x) => x.it.sets > 2, late); // 2세트까지는 세트를 줄이고
      if (c) { c.it.sets--; continue; }
      const d = pick((x) => x.r.items.length > 4, (a, b) => b.idx - a.idx); // 그다음 종목 수를 줄이고
      if (d) { d.r.items.splice(d.idx, 1); continue; }
      const e = pick((x) => x.it.sets > 1, late); // 그래도 넘치면 1세트까지
      if (!e) break;
      e.it.sets--;
    } else if (under.length) {
      const p = under[0];
      const c = all().filter((x) => x.e.part === p && x.it.sets < 4).sort((a, b) => a.it.sets - b.it.sets || a.idx - b.idx)[0];
      if (!c) break;
      c.it.sets++;
      if (weekly(routines, byId, days)[p] > hi(p)) { c.it.sets--; break; }
    } else break;
  }
  // 시간이 남으면 상한 안에서 덜 찬 부위부터 세트를 더 채움 (세트당 약 2분 40초)
  const budget = Math.floor((minutes * 60) / SET_SECONDS);
  const per = days / routines.length;
  const tot = (r) => r.items.reduce((n, i) => n + i.sets, 0);
  for (let guard = 0; guard < 200; guard++) {
    const w = weekly(routines, byId, days);
    const c = all().filter((x) => x.it.sets < 4 && x.r.items.reduce((n, i) => n + i.sets, 0) < budget && w[x.e.part] + per <= hi(x.e.part)
      && Object.entries(SECONDARY[x.e.pattern] ?? {}).every(([p, f]) => p === x.e.part || w[p] + per * f <= Math.max(hi(p), 18))) // 보조로 쌓이는 부위는 18(비효율 직전)까지 허용
      .sort((a, b) => w[a.e.part] / hi(a.e.part) - w[b.e.part] / hi(b.e.part) || tot(a.r) - tot(b.r) || a.it.sets - b.it.sets || a.idx - b.idx)[0];
    if (!c) break;
    c.it.sets++;
  }
}

const GOAL_NAME = { 근비대: '벌크업', 근력: '스트렝스', 체력: '커팅' };

export function generateRoutines(exercises, { equipment, goal, days, minutes, split: mode = 'full' }) {
  const avail = exercises.filter((e) => e.pattern && canDo(e, equipment));
  const full = mode === 'full';
  const split = full ? { ...FULL, days: FULL.days.slice(0, Math.min(3, Math.max(2, days))) } : SPLITS[Math.min(6, Math.max(2, days))];
  // 매일 전신을 주 4회 이상 하면 종목당 세트를 1개 줄여 회복 여유 확보
  const doseFor = (ex, p) => { const d = dose(goal, ex, p); return full && days >= 4 ? { ...d, sets: Math.max(2, d.sets - 1) } : d; };
  const used = new Set();
  // 무게를 올릴 수 있는 덤벨 종목을 먼저, 체력 목표면 맨몸 먼저. 이미 다른 날 쓴 종목은 뒤로.
  let prev = new Set(); // 매일 전신: 바로 전날 종목은 피하고, 그 전 종목은 살짝만 뒤로
  const rank = (e) => (full ? (prev.has(e.id) ? 10 : used.has(e.id) ? 0.8 : 0) : (used.has(e.id) ? 10 : 0)) + (goal === '체력' ? (e.kind === 'w' ? 1 : 0) : (e.kind === 'w' ? 0 : 1)) - (e.needs?.includes('벤치') ? 0.5 : 0) - (goal === '근비대' && STRETCH.has(e.name) ? 0.3 : 0) - (e.needs?.includes('복근롤러') ? 1.5 : 0); // 벤치·롤러 있으면 그 종목 우선 (가동범위·강도 큼)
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
    if (goal === '체력') {
      const c = avail.find((e) => e.pattern === 'cardio' && !today.has(e.id));
      if (c) items.push({ exerciseId: c.id, ...doseFor(c, 'cardio') });
    }
    prev = today;
    return { name, items };
  });
  const byId = Object.fromEntries(exercises.map((e) => [e.id, e]));
  if (routines.length) balance(routines, byId, days, goal, minutes);
  const eq = equipment.length ? equipment.join('·') : '맨몸';
  const reason = `${eq}로 할 수 있는 운동만 골랐어. ${full ? `매일 전신으로 하되 전신 ${split.days.map((d) => d[0].slice(-1)).join('→')} 순서로 종목을 바꿔 돌려,` : `주 ${days}회라 ${split.name},`} ${GOAL_NAME[goal] ?? goal} 목표라 ${goal === '근력' ? '무겁게 적은 횟수' : goal === '체력' ? '가볍게 많은 횟수' : '중간 무게로 10~12회'}. ${goal === '근비대' ? '근육량이 제일 많이 느는 가슴·등은 주 10~15세트, 하체 8~15, 어깨·팔 6~12' : '부위마다 주 6~12세트'}(보조 부위는 반 세트로 셈)에 맞춰 세트 수를 조절했어.${goal === '근비대' ? ' 근육이 늘어난 자세에서 버티는 종목을 우선 골랐어.' : ''} 매 세트 2~3개 더 할 수 있을 때 멈춰. 세트 사이는 2~3분 쉬어야 질 높은 세트가 나와.`;
  return { routines, reason, avail: avail.length };
}
