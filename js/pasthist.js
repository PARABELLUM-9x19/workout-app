// 과거 운동 기록(Fleek CSV) → 종목별 최고 기록 요약. 원본 세트는 저장하지 않고 요약만 state.pastHist에 둠 (비공개 동기화 레포로만 백업됨).
// 시작 무게 추천(복귀 램프)과 루틴 생성 가중치에 씀. 바벨·머신은 덤벨 종목으로 환산(추정).

// Fleek 종목 → { 부위, 환산: [[핏로그 종목, 한 손 덤벨 비율]], 직접: 같은 덤벨 종목이면 true }
// 비율은 바벨 10회 무게 대비 덤벨 한 개 무게 (일반적인 경향치라 추정으로 표시)
const D = (part, to) => ({ part, to, direct: true });
const E = (part, to = []) => ({ part, to, direct: false });
export const FLEEK_MAP = {
  '바벨 플랫 벤치 프레스': E('가슴', [['덤벨 벤치프레스', 0.38], ['덤벨 플로어 프레스', 0.36], ['인클라인 덤벨 프레스', 0.32], ['덤벨 플라이', 0.15], ['벤치프레스', 1]]),
  '벤치 프레스': E('가슴', [['덤벨 벤치프레스', 0.38]]),
  '해버 평벤치': E('가슴', [['덤벨 벤치프레스', 0.38]]),
  '스미스 머신 인클라인 벤치 프레스': E('가슴', [['인클라인 덤벨 프레스', 0.34]]),
  '머신 체스트 프레스': E('가슴', [['덤벨 벤치프레스', 0.33]]),
  '덤벨 플랫 벤치 프레스': D('가슴', [['덤벨 벤치프레스', 1], ['덤벨 플로어 프레스', 1], ['인클라인 덤벨 프레스', 0.85]]),
  '덤벨 스퀴즈 벤치 프레스': D('가슴', [['덤벨 벤치프레스', 0.9]]),
  '덤벨 플라이': D('가슴', [['덤벨 플라이', 1], ['덤벨 플로어 플라이', 1], ['인클라인 덤벨 플라이', 0.9]]),
  '머신 플라이': E('가슴'), '푸시 업': E('가슴'),
  '바벨 숄더 프레스': E('어깨', [['시티드 덤벨 숄더프레스', 0.4], ['덤벨 숄더프레스', 0.4], ['아놀드 프레스', 0.33], ['오버헤드프레스', 1]]),
  '스미스 머신 오버헤드 숄더 프레스': E('어깨', [['시티드 덤벨 숄더프레스', 0.4], ['덤벨 숄더프레스', 0.4]]),
  '머신 숄더 프레스': E('어깨', [['시티드 덤벨 숄더프레스', 0.35]]),
  '시티드 덤벨 숄더 프레스': D('어깨', [['시티드 덤벨 숄더프레스', 1], ['덤벨 숄더프레스', 1], ['아놀드 프레스', 0.85]]),
  '덤벨 레터럴 레이즈': D('어깨', [['사이드 레터럴 레이즈', 1]]),
  '덤벨 리어 델트 레이즈': D('어깨', [['벤트오버 리어 델트 플라이', 1]]),
  '덤벨 프론트 레이즈': E('어깨'), '머신 리버스 플라이': E('어깨'), '머신 레터럴 레이즈': E('어깨'),
  '바벨 스쿼트': E('하체', [['고블릿 스쿼트', 0.25], ['덤벨 런지', 0.2], ['덤벨 불가리안 스플릿 스쿼트', 0.17], ['덤벨 스텝업', 0.17], ['스쿼트', 1]]),
  '스미스 머신 스쿼트': E('하체', [['고블릿 스쿼트', 0.22]]),
  '덤벨 스쿼트': D('하체', [['고블릿 스쿼트', 1]]),
  '데드리프트': E('하체', [['덤벨 루마니안 데드리프트', 0.35], ['덤벨 힙 쓰러스트', 0.3], ['데드리프트', 1]]),
  '덤벨 스티프 레그 데드리프트': D('하체', [['덤벨 루마니안 데드리프트', 1]]),
  '덤벨 런지': D('하체', [['덤벨 런지', 1], ['덤벨 불가리안 스플릿 스쿼트', 0.85], ['덤벨 스텝업', 0.85]]),
  '레그 프레스': E('하체', [['레그프레스', 1]]), '머신 레그 프레스': E('하체'), '레그 익스텐션': E('하체'), '라잉 레그 컬': E('하체', [['레그 컬', 1]]), '힙 어덕션': E('하체'), '맨몸 스쿼트': E('하체'),
  '바벨 로우': E('등', [['덤벨 벤트오버 로우', 0.4], ['벤치 원암 덤벨로우', 0.4], ['원암 덤벨로우', 0.4], ['인클라인 원암 덤벨로우', 0.35], ['바벨로우', 1]]),
  '스미스 머신 바벨 로우': E('등', [['덤벨 벤트오버 로우', 0.35]]),
  '원 암 덤벨 로우': D('등', [['원암 덤벨로우', 1], ['벤치 원암 덤벨로우', 1], ['덤벨 벤트오버 로우', 0.85], ['인클라인 원암 덤벨로우', 0.85]]),
  '랫 풀 다운': E('등', [['덤벨 풀오버', 0.2], ['랫풀다운', 1]]), '머신 랫 풀 다운': E('등'),
  '라잉 덤벨 풀오버': D('등', [['덤벨 풀오버', 1]]),
  '라잉 바벨 풀오버': E('등', [['덤벨 풀오버', 0.5]]),
  '풀 업': E('등'), '티바로우': E('등'), '티바 로우': E('등'), '원 암 머신 시티드 로우': E('등'), '머신 시티드 로우': E('등'), '케이블 시티드 로우': E('등'), '케이블 스트레이트 암 풀 다운': E('등'),
  '이지바 바이셉 컬': E('팔', [['덤벨컬', 0.4], ['해머컬', 0.38], ['인클라인 덤벨 컬', 0.3]]),
  '바벨 바이셉 컬': E('팔', [['덤벨컬', 0.4], ['해머컬', 0.38], ['인클라인 덤벨 컬', 0.3]]),
  '덤벨 해머 컬': D('팔', [['해머컬', 1], ['덤벨컬', 1], ['인클라인 덤벨 컬', 0.8]]),
  '원 암 덤벨 프리쳐 컬': D('팔', [['덤벨컬', 1]]), '컨센트레이션 컬': D('팔', [['덤벨컬', 1]]),
  '머신 프리쳐 컬': E('팔'), '케이블 바이셉 컬': E('팔'), '플레이트 컬': E('팔'), '바벨 리버스컬': E('팔'),
  '이지바 라잉 트라이셉스 익스텐션': E('팔', [['라잉 트라이셉스 익스텐션', 0.4], ['오버헤드 트라이셉스 익스텐션', 0.35], ['덤벨 킥백', 0.15]]),
  '바벨 라잉 트라이셉스 익스텐션': E('팔', [['라잉 트라이셉스 익스텐션', 0.4], ['오버헤드 트라이셉스 익스텐션', 0.35]]),
  '덤벨 트라이셉스 익스텐션': D('팔', [['오버헤드 트라이셉스 익스텐션', 1], ['라잉 트라이셉스 익스텐션', 0.9]]),
  '케이블 트라이셉 푸시 다운': E('팔', [['케이블 푸시다운', 1]]), '케이블 로프 트라이셉 익스텐션': E('팔'), '바벨 시티드 트라이셉 익스텐션': E('팔'), '벤치 딥스': E('팔'),
};
const WEEKLY = ['가슴', '등', '하체', '어깨', '팔'];

const epley = (w, r) => w * (1 + r / 30);

// CSV 텍스트 → 요약. 일반·드롭·실패 세트만 (웜업 제외), 12회 이하만 1RM 추정에 씀
export function parseFleek(text) {
  const rows = text.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean).slice(1).map((l) => l.split(','));
  const ex = {}, days = new Set();
  let from = '', to = '';
  for (const [d, name, w, r, , , , type] of rows) {
    const date = (d ?? '').slice(0, 10);
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !name || type === '웜업') continue;
    const n = name.trim();
    days.add(date);
    if (!from || date < from) from = date;
    if (date > to) to = date;
    const e = (ex[n] ??= { n: 0, e1: 0, last: '' });
    e.n++;
    if (date > e.last) e.last = date;
    const wt = Number(w), rp = Number(r);
    if (wt > 0 && rp >= 1 && rp <= 12) e.e1 = Math.max(e.e1, Math.round(epley(wt, rp) * 10) / 10);
  }
  if (!days.size) throw new Error('읽을 기록이 없어');
  return { v: 1, src: 'fleek', from, to, days: days.size, ex };
}

// 덤벨 종목별 추정 시작 최고 무게: 같은 덤벨 종목 기록이 있으면 그걸로, 없으면 환산값 중 가장 낮은 것(보수적)
export function mappedBest(hist) {
  const out = {};
  for (const [fname, e] of Object.entries(hist?.ex ?? {})) {
    const m = FLEEK_MAP[fname];
    if (!m || !e.e1) continue;
    const ten = e.e1 / (1 + 10 / 30); // 10회 최대 무게
    for (const [app, ratio] of m.to) {
      const w = Math.round(ten * ratio * 2) / 2;
      const c = { w, from: fname, est: !m.direct && ratio !== 1, e1: e.e1 };
      const o = out[app];
      if (!o || (o.est && !c.est) || (o.est === c.est && (c.est ? c.w < o.w : c.w > o.w))) out[app] = c;
    }
  }
  return out;
}

// 복귀 램프: 오래 쉬었을수록 낮게 시작해 앱에서 운동한 주마다 올림 (최대 과거 10회 무게의 90%)
// 규칙: 마지막 과거 기록이 4개월+ 전 55%, 6주+ 70%, 아니면 85%, 앱에서 운동한 주마다 +7%
export function rampInfo(state, now = new Date()) {
  const h = state.pastHist;
  const gap = h?.to ? (now - new Date(h.to)) / 864e5 : 999;
  const start = gap >= 120 ? 0.55 : gap >= 45 ? 0.7 : 0.85;
  const first = state.workouts.filter((w) => w.finished && !String(w.id).startsWith('fleek-')).map((w) => w.date).sort()[0];
  const weeks = first ? Math.max(0, Math.floor((now - new Date(first)) / 6048e5)) : 0;
  const total = Math.ceil((0.9 - start) / 0.07 - 1e-9);
  const factor = Math.min(0.9, start + weeks * 0.07);
  return { start, weeks: Math.min(weeks, total), total, factor, done: factor >= 0.9 - 1e-9 };
}
export const rampFactor = (state, now = new Date()) => rampInfo(state, now).factor;

// 처음 하는 종목의 시작 무게. 과거 기록 매핑이 없으면 null
export function historyStart(state, ex, now = new Date()) {
  if (!state.pastHist || ex?.kind !== 'w') return null;
  const m = mappedBest(state.pastHist)[ex.name];
  if (!m) return null;
  const f = rampFactor(state, now);
  const w = Math.max(2, Math.round(m.w * f * 2) / 2);
  return { w, est: m.est, text: `과거 ${m.from} 기록(1RM 약 ${Math.round(m.e1)}kg) 기준, 복귀 ${Math.round(f * 100)}%${m.est ? ' · 덤벨 환산이라 추정' : ''}` };
}

// 루틴 생성용 가중치: 종목별 과거 세트 수(익숙함)와 부위별 비중(약한 부위)
export function genWeights(hist) {
  if (!hist?.ex) return null;
  const fam = {}, part = Object.fromEntries(WEEKLY.map((p) => [p, 0]));
  for (const [fname, e] of Object.entries(hist.ex)) {
    const m = FLEEK_MAP[fname];
    if (!m) continue;
    if (part[m.part] != null) part[m.part] += e.n;
    for (const [app] of m.to) fam[app] = Math.max(fam[app] ?? 0, e.n);
  }
  const total = Object.values(part).reduce((a, b) => a + b, 0) || 1;
  const weak = WEEKLY.filter((p) => part[p] / total < 0.12);
  return { fam, weak, part };
}

// ---- 예전 세트를 기록 탭에 실제 운동으로 넣기 ----
const SAME = { '풀 업': '풀업', '푸시 업': '푸시업', '맨몸 스쿼트': '맨몸 스쿼트' };
const TYPE = { 일반: 'n', 웜업: 'w', 드롭: 'd', 실패: 'f' };

// CSV → 날짜별 세션 [{ date, entries: [{ name, sets: [{ w, r, type }] }] }]. 횟수 없는 유산소 줄은 건너뜀
export function fleekSessions(text) {
  const rows = text.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean).slice(1).map((l) => l.split(','));
  const days = new Map();
  for (const [d, name, w, r, , , , type] of rows) {
    const date = (d ?? '').slice(0, 10), reps = Number(r);
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !name || !(reps >= 1)) continue;
    const day = days.get(date) ?? new Map();
    days.set(date, day);
    const n = name.trim();
    (day.get(n) ?? day.set(n, []).get(n)).push({ w: Number(w) > 0 ? Number(w) : 0, r: reps, type: TYPE[type] ?? 'n' });
  }
  return [...days].sort((a, b) => a[0].localeCompare(b[0])).map(([date, m]) => ({ date, entries: [...m].map(([name, sets]) => ({ name, sets })) }));
}

// Fleek 종목 이름 → 핏로그 종목 이름 (같은 동작 1:1인 것만, 없으면 null = 새 종목으로 추가)
export const appNameOf = (fname) => SAME[fname] ?? FLEEK_MAP[fname]?.to.find(([, ratio], i, a) => ratio === 1 && a.length)?.[0] ?? null;

// state에 반영: 예전에 넣은 과거 운동(id fleek-…)은 지우고 다시 넣음. 앱에 없는 종목은 '헬스장' 종목으로 새로 추가
export function applySessions(state, sessions, makeId) {
  state.workouts = state.workouts.filter((w) => !String(w.id).startsWith('fleek-'));
  const byName = new Map(state.exercises.map((e) => [e.name, e]));
  const get = (fname) => {
    const app = appNameOf(fname);
    if (app && byName.has(app)) return byName.get(app);
    if (byName.has(fname)) return byName.get(fname);
    const e = { id: makeId(), name: fname, part: FLEEK_MAP[fname]?.part ?? '기타', needs: ['헬스장'], kind: 'w', pattern: null, harder: null, note: '', custom: true };
    state.exercises.push(e); byName.set(fname, e);
    return e;
  };
  for (const s of sessions) {
    state.workouts.push({
      id: `fleek-${s.date}`, date: `${s.date}T12:00:00.000Z`, end: `${s.date}T13:00:00.000Z`, routineId: null, finished: true, note: '',
      entries: s.entries.map((en) => { const ex = get(en.name); return { exerciseId: ex.id, sets: en.sets.map((x) => ({ ...x })) }; }),
    });
  }
  return sessions.length;
}

// 이 종목 마지막 운동이 8주 넘게 전이면 쉰 기간에 맞춰 낮춘 비율 (1이면 그대로). 앱에서 운동한 주마다 올라 최대 90%
export function layoffFactor(state, exerciseId, now = new Date()) {
  const last = state.workouts.filter((w) => w.finished && w.entries.some((e) => e.exerciseId === exerciseId && e.sets.length)).map((w) => w.date).sort().at(-1);
  if (!last) return 1;
  const gap = (now - new Date(last)) / 864e5;
  if (gap < 56) return 1;
  const start = gap >= 120 ? 0.55 : 0.7;
  const real = state.workouts.filter((w) => w.finished && !String(w.id).startsWith('fleek-')).map((w) => w.date).sort()[0];
  const weeks = real ? Math.max(0, Math.floor((now - new Date(real)) / 6048e5)) : 0;
  return Math.min(0.9, start + weeks * 0.07);
}
