// 통계 계산(순수 함수). 웜업 세트는 볼륨·기록·PR 계산에서 뺌.
// 종목 기록 방식(kind): w 무게×횟수 → 추정 1RM, r 횟수 / t 시간 → 최고 횟수(초)
import { restFor, PARTS, RECOVERY_HOURS, SECONDARY, MUSCLES, WEEKLY_SET_TARGET, partMin, muscleLoad } from './config.js';
import { dumbbellOptions, stepWeight } from './dumbbell.js';
import { layoffFactor } from './pasthist.js';
import { canWarm } from './warmup.js';

const HOUR = 36e5;

// Epley 공식 추정 1RM
export const e1rm = (w, r) => (r <= 1 ? w : w * (1 + r / 30));
const round1 = (x) => Math.round(x * 10) / 10;

export const working = (sets) => sets.filter((s) => s.type !== 'w');
export const setsVolume = (sets) => working(sets).reduce((s, x) => s + x.w * x.r, 0);
export const workoutVolume = (wo) => wo.entries.reduce((s, e) => s + setsVolume(e.sets), 0);
export const workoutSets = (wo) => wo.entries.reduce((n, e) => n + working(e.sets).length, 0);
// 시작 전 요약: items = [{kind, w, r, sets}] (계획 무게·횟수·세트). 볼륨은 무게형만, 맨몸 위주면 세트 수만 보여줌
export function planSummary(items) {
  const heavy = items.filter((i) => i.kind === 'w' && i.w > 0).length;
  const volume = items.reduce((s, i) => s + (i.kind === 'w' ? i.w * i.r * (i.sets || 0) : 0), 0);
  return { exercises: items.length, sets: items.reduce((n, i) => n + (i.sets || 0), 0), volume: Math.round(volume), showVolume: volume > 0 && heavy * 2 >= items.length };
}
// 이번 종목 볼륨 vs 지난번: 지금까지 한 세트 수만큼만 지난번 앞 세트와 비교 (처음 세트부터 마이너스로 뜨지 않게)
export function volumeDelta(cur, prev) {
  const c = working(cur), p = working(prev ?? []);
  if (!c.length || !p.length) return null;
  const now = setsVolume(c), before = setsVolume(p.slice(0, c.length));
  return { now, before, diff: Math.round((now - before) * 10) / 10, n: c.length };
}
// 목표까지 남은 본세트 수 (끝내기 전 확인용)
export const setsLeft = (wo) => wo.entries.reduce((n, e) => n + (e.target ? Math.max(0, e.target.sets - working(e.sets).length) : 0), 0);
// 목표 세트를 아직 다 못 채운 종목 수
export const exLeft = (wo) => wo.entries.filter((e) => e.target && working(e.sets).length < e.target.sets).length;
// 모든 종목이 목표 세트를 다 채움 (하단 바를 '운동 끝내기'로). 목표 없는 종목이 있으면 아직 진행 중
export const allTargetsDone = (wo) => !!wo && !wo.orig && !wo.pending && wo.entries.length > 0 && wo.entries.every((e) => e.target && working(e.sets).length >= e.target.sets);
// 끝내기: 세트 없는 종목은 빼되 자리(i)와 함께 left에 보관 → 실수로 끝냈으면 resumeWorkout으로 되살림
export function finishWorkout(wo, now = new Date()) {
  const left = wo.entries.map((e, i) => (e.sets.length ? null : { i, e })).filter(Boolean);
  wo.entries = wo.entries.filter((e) => e.sets.length);
  if (wo.later?.length) left.push(...wo.later); // 아침 반만 한 운동: 저녁 몫도 남은 종목으로
  delete wo.later;
  if (left.length && !wo.orig) wo.left = left; else delete wo.left;
  wo.finished = true;
  wo.end ??= now.toISOString();
  delete wo.orig;
}
// 오늘 끝냈는데 안 한 종목이 남은 운동 (홈에서 다음 루틴 대신 이어서 하기)
export const unfinishedToday = (state, now = new Date()) =>
  state.workouts.filter((w) => w.finished && w.left?.length && dayKey(w.date) === dayKey(now)).at(-1) ?? null;
export function resumeWorkout(wo) {
  for (const { i, e } of wo.left ?? []) wo.entries.splice(Math.min(i, wo.entries.length), 0, e);
  delete wo.left; delete wo.end; delete wo.half;
  wo.finished = false;
}
// 하루 운동을 아침·저녁 반반으로: 앞쪽 절반(슈퍼세트는 안 쪼갬)과 저녁 몫. 4종목 미만이면 안 나눔
export function halfSplit(entries) {
  if (entries.length < 4) return null;
  let h = Math.ceil(entries.length / 2);
  while (h < entries.length && entries[h].group && entries[h].group === entries[h - 1].group) h++;
  if (h >= entries.length) return null;
  return { now: entries.slice(0, h), later: entries.slice(h).map((e, k) => ({ i: h + k, e })) };
}

const kindOf = (state, id) => state.exercises.find((e) => e.id === id)?.kind ?? 'w';
const score = (kind, s) => (kind === 'w' ? e1rm(s.w, s.r) : s.r);

export const finishedDesc = (state) =>
  state.workouts.filter((w) => w.finished).sort((a, b) => b.date.localeCompare(a.date));

// 해당 종목의 가장 최근 완료 세션 세트 (입력 기본값/지난번 값 표시용)
export function lastSets(state, exerciseId, skipId) {
  for (const wo of finishedDesc(state)) {
    if (wo.id === skipId) continue;
    const e = wo.entries.find((x) => x.exerciseId === exerciseId && x.sets.length);
    if (e) return e.sets;
  }
  return null;
}

// 해당 종목을 마지막으로 한 세션의 종목 메모 (그 세션에 메모가 없으면 null: 오래된 메모를 계속 띄우지 않게)
export function lastNote(state, exerciseId, skipId) {
  for (const wo of finishedDesc(state)) {
    if (wo.id === skipId) continue;
    const e = [...wo.entries, ...(wo.left ?? []).map((x) => x.e)].find((x) => x.exerciseId === exerciseId);
    if (e) return e.note ? { date: wo.date, note: e.note, reply: e.noteReply } : null;
  }
  return null;
}

// 해당 종목의 메모 모음, 최근 순 (운동 중 메모 시트용). sets = 그날 한 세트(워밍업 빼고), 안 한 종목이면 skipped
export function exerciseNotes(state, exerciseId, skipId, n = 5) {
  const out = [];
  for (const wo of finishedDesc(state)) {
    if (wo.id === skipId) continue;
    const e = wo.entries.find((x) => x.exerciseId === exerciseId && x.note);
    const l = !e && (wo.left ?? []).find((x) => x.e.exerciseId === exerciseId && x.e.note)?.e;
    if (e) out.push({ date: wo.date, note: e.note, reply: e.noteReply, sets: e.sets.filter((x) => x.type !== 'w') });
    else if (l) out.push({ date: wo.date, note: l.note, reply: l.noteReply, sets: [], skipped: true });
    if (out.length >= n) break;
  }
  return out;
}

// 종목별 세션 기록, 오래된 순. best = 추정 1RM(무게형) 또는 최고 횟수/초
export function exerciseHistory(state, exerciseId) {
  const kind = kindOf(state, exerciseId);
  return finishedDesc(state).reverse().flatMap((wo) => {
    const sets = working(wo.entries.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets));
    if (!sets.length) return [];
    const top = sets.reduce((a, b) => (score(kind, b) > score(kind, a) ? b : a));
    return [{ date: wo.date, best: round1(score(kind, top)), top, maxW: Math.max(...sets.map((x) => x.w)), volume: setsVolume(sets), reps: sets.reduce((n, s) => n + s.r, 0) }];
  });
}

// 종목 추이(통계 탭): 무게형이면 세션별 최고 무게, 아니면 최고 횟수/초. days=0이면 전체.
// PR = 그 전까지의 최고를 넘긴 세션 (기간 앞의 기록도 기준으로 침). 기간 안 PR 횟수·시작 대비 변화도 줌
export function exerciseTrend(hist, kind, days = 0, now = new Date()) {
  const val = (h) => (kind === 'w' ? h.maxW : h.best);
  let top = -Infinity;
  const all = hist.map((h) => { const v = val(h); const pr = v > top; if (pr) top = v; return { date: h.date, v, pr }; });
  const since = days ? +now - days * 864e5 : 0;
  const pts = all.filter((p) => +new Date(p.date) >= since);
  const best = pts.reduce((a, b) => (b.v >= (a?.v ?? -Infinity) ? b : a), null);
  return { pts, best, prs: pts.filter((p) => p.pr).length, delta: pts.length >= 2 ? round1(pts.at(-1).v - pts[0].v) : null };
}

// 지금까지 최고 기록 (skip 워크아웃 제외, extra 세트 포함)
export function bestOf(state, exerciseId, skipId, extra = []) {
  const sets = working([
    ...state.workouts.filter((w) => w.id !== skipId).flatMap((w) => w.entries.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets)),
    ...extra,
  ]);
  return {
    e1rm: Math.max(0, ...sets.map((s) => e1rm(s.w, s.r))),
    w: Math.max(0, ...sets.map((s) => s.w)),
    r: Math.max(0, ...sets.map((s) => s.r)),
    any: sets.length > 0,
  };
}

// 새 세트가 기록 갱신인지. 처음 하는 종목은 PR로 치지 않음.
export function checkPR(state, exerciseId, workout, set) {
  if (set.type === 'w') return null;
  const earlier = workout.entries.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets);
  const best = bestOf(state, exerciseId, workout.id, earlier);
  if (!best.any) return null;
  const kind = kindOf(state, exerciseId);
  if (kind === 'r') return set.r > best.r ? `최고 ${set.r}회` : null;
  if (kind === 't') return set.r > best.r ? `최고 ${set.r}초` : null;
  if (set.w > best.w) return `최고 무게 ${set.w}kg`;
  const est = e1rm(set.w, set.r);
  if (est > best.e1rm + 0.01) return `추정 1RM ${round1(est)}kg`;
  return null;
}

// 끝낸 세트 고치기: 무게·횟수·RPE 바꾸고 PR 다시 판정 (고친 세트 자신은 비교에서 뺌)
export function editSet(state, workout, i, j, { w, r, rpe }) {
  const e = workout.entries[i], set = e?.sets[j];
  if (!set || !(Number(r) > 0)) return null;
  set.w = Number(w) || 0; set.r = Number(r);
  if (rpe) set.rpe = Number(rpe); else delete set.rpe;
  e.sets.splice(j, 1);
  const pr = checkPR(state, e.exerciseId, workout, set);
  e.sets.splice(j, 0, set);
  if (pr) set.pr = true; else delete set.pr;
  return set;
}

// 최근 n번 세션의 일반 세트 (최근 순)
function recentSessions(state, exerciseId, n) {
  const out = [];
  for (const wo of finishedDesc(state)) {
    const sets = working(wo.entries.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets));
    if (sets.length) out.push(sets);
    if (out.length >= n) break;
  }
  return out;
}

const MAX_TECH = ['내릴 때 3초 천천히', '맨 아래에서 1초 정지', '1.5회(내려가서 반만 올렸다 끝까지)', '한 팔씩'];

// 다음 무게/횟수 제안 (더블 프로그레션 + 실패 세트·RPE·연속 미달 반영)
// - 목표 다 채움: 올리기 (RPE 7 이하로 여유 있었으면 두 단계)
// - 다 채웠지만 실패 세트나 RPE 9.5 이상: 유지
// - 같은 무게에서 2번 연속 미달: 한 단계 낮추기 (무게형만)
// 덤벨이면 실제로 맞출 수 있는 무게, 최대 무게면 횟수 늘리기. 맨몸은 횟수(초)와 어려운 변형.
export function progression(state, ex, targetReps, settings) {
  if (!targetReps || !ex) return null;
  const [last, before] = recentSessions(state, ex.id, 2);
  if (!last) return null;
  const top = Math.max(...last.map((s) => s.w));
  // 오래 쉬었으면(마지막 기록 8주+ 전) 예전 무게 그대로가 아니라 쉰 기간에 맞춰 낮춰서 다시 시작
  const lf = ex.kind === 'w' ? layoffFactor(state, ex.id) : 1;
  if (lf < 1) {
    const raw = top * lf;
    const opts = ex.needs?.includes('덤벨') ? dumbbellOptions(settings.db) : null;
    const w = opts ? opts.filter((o) => o.w <= raw).at(-1)?.w ?? opts[0].w : Math.round(raw / settings.step) * settings.step;
    return { w, reason: `마지막 기록(${top}kg)이 오래돼서 쉰 기간에 맞춰 ${Math.round(lf * 100)}%에서 다시 시작. 앱에서 운동한 주마다 올라가` };
  }
  const atTop = ex.kind === 'w' ? last.filter((s) => s.w === top) : last;
  const hit = atTop.every((s) => s.r >= targetReps);
  const hard = atTop.some((s) => s.type === 'f' || s.rpe >= 9.5);
  const easy = atTop.every((s) => s.rpe && s.rpe <= 7);
  const u = ex.kind === 't' ? '초' : '회';
  if (hit && hard) return { w: ex.kind === 'w' ? top : undefined, reason: `지난번 목표는 채웠지만 한계까지 갔어. 이번엔 그대로 한 번 더` };
  if (ex.kind === 'w') {
    const usesDb = ex.needs?.includes('덤벨');
    const opts = usesDb ? dumbbellOptions(settings.db) : null;
    const step = (w, dir) => (usesDb ? stepWeight(opts, w, dir) : round1(Math.max(0, w + dir * settings.step)));
    if (hit) {
      // 횟수 범위(목표~목표+2): 여유 없이 채웠고 범위 위쪽이 남았으면 무게는 그대로 두고 횟수부터 올림
      const ceil = targetReps + 2, minR = Math.min(...atTop.map((s) => s.r));
      if (!easy && minR < ceil) return { w: top, r: Math.max(targetReps, minR) + 1, reason: `${top}kg ${targetReps}회 채움. 무게는 그대로 두고 ${ceil}회까지 늘린 뒤에 올리자` };
      const two = step(step(top, 1), 1);
      const next = easy && (two - top) / top <= 0.15 ? two : step(top, 1); // 여유 있어도 한 번에 15% 넘게는 안 올림
      if (next <= top) { // 최대 무게: 무게 대신 방식으로 난이도 올림. 최대 무게에서 목표 채운 세션 수만큼 한 단계씩
        const n = recentSessions(state, ex.id, 4).filter((ss) => Math.max(...ss.map((x) => x.w)) === top && ss.filter((x) => x.w === top).every((x) => x.r >= targetReps)).length;
        const tech = MAX_TECH[(Math.max(1, n) - 1) % MAX_TECH.length];
        return { r: targetReps, reason: `최대 무게라 이번엔 ${tech}로 해봐 (횟수는 ${targetReps}회 그대로)` };
      }
      return { w: next, r: targetReps, reason: easy ? `지난번 ${top}kg ${targetReps}회가 여유 있었어(RPE 7 이하)` : `지난번 ${top}kg로 ${targetReps}회 다 채움` };
    }
    const missedBefore = before && before.some((s) => s.w === top) && !before.filter((s) => s.w === top).every((s) => s.r >= targetReps);
    if (missedBefore) {
      const down = step(top, -1);
      if (down < top) return { w: down, reason: `${top}kg에서 2번 연속 목표 미달이라 한 단계 낮춰서 다시 쌓자` };
    }
    return null;
  }
  if (!hit) return null;
  // 목표보다 더 했으면 실제로 한 횟수(세트 중 가장 적은 값)에서 올림: 목표+2에서 멈추지 않게
  const inc = ex.kind === 't' ? 10 : 2, got = Math.max(targetReps, Math.min(...last.map((s) => s.r)));
  // 횟수가 충분히 늘었으면(20회·60초) 더 늘리지 말고 어려운 변형으로. 변형이 없으면 천천히·정지로 난이도 올리기
  if (got >= (ex.kind === 't' ? 60 : 20)) {
    return ex.harder ? { harder: ex.harder, reason: `${got}${u}면 충분해. 다음 단계 종목으로 올릴 때야` }
      : { reason: `${got}${u} 넘었어. 횟수 말고 내릴 때 3초 천천히, 맨 아래서 1초 정지로 난이도를 올려봐` };
  }
  return { r: got + inc, harder: ex.harder, reason: `지난번 ${got}${u} 다 채움` };
}

// 바벨 한쪽에 끼울 원판
export function plates(weight, bar, sizes = [25, 20, 15, 10, 5, 2.5, 1.25]) {
  let side = (weight - bar) / 2;
  if (side <= 0) return [];
  const out = [];
  for (const p of sizes) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return side > 1e-6 ? null : out;
}

const startOfWeek = (d) => {
  const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m;
};

// 월요일 시작 주 단위 요약 (최근 n주)
export function weeklySummary(state, weeks = 4, now = new Date()) {
  const monday = startOfWeek(now);
  const out = [];
  for (let i = 0; i < weeks; i++) {
    const start = new Date(monday); start.setDate(start.getDate() - 7 * i);
    const end = new Date(start); end.setDate(end.getDate() + 7);
    const wos = state.workouts.filter((w) => w.finished && new Date(w.date) >= start && new Date(w.date) < end);
    out.push({ start, count: wos.length, sets: wos.reduce((s, w) => s + workoutSets(w), 0), volume: wos.reduce((s, w) => s + workoutVolume(w), 0) });
  }
  return out;
}

// 1회 이상 운동한 주가 몇 주 연속인지 (이번 주가 비어 있으면 지난주부터 셈)
export function weekStreak(state, now = new Date()) {
  const weeks = new Set(state.workouts.filter((w) => w.finished).map((w) => startOfWeek(new Date(w.date)).getTime()));
  const cur = startOfWeek(now);
  if (!weeks.has(cur.getTime())) cur.setDate(cur.getDate() - 7);
  let n = 0;
  while (weeks.has(cur.getTime())) { n++; cur.setDate(cur.getDate() - 7); }
  return n;
}

// 연속 운동 일수: 오늘(안 했으면 어제)부터 거꾸로 매일 끝낸 운동이 있는 날 수
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };
export function dayStreak(state, now = new Date()) {
  const days = new Set(state.workouts.filter((w) => w.finished).map((w) => dayKey(w.date)));
  const cur = new Date(now);
  if (!days.has(dayKey(cur))) cur.setDate(cur.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(cur))) { n++; cur.setDate(cur.getDate() - 1); }
  return n;
}
export const doneToday = (state, now = new Date()) => state.workouts.some((w) => w.finished && dayKey(w.date) === dayKey(now));

const partOf = (state) => Object.fromEntries(state.exercises.map((e) => [e.id, e.part]));
const exMap = (state) => Object.fromEntries(state.exercises.map((e) => [e.id, e]));

// 종목 하나의 세트를 부위별로 나눔: 주동근 1, 보조 부위 0.5
function addSets(out, ex, n) {
  if (!ex || !n) return;
  if (ex.part in out) out[ex.part] += n;
  for (const [p, f] of Object.entries(SECONDARY[ex.pattern] ?? {})) if (p !== ex.part && p in out) out[p] += n * f;
}

// 루틴 1회 세트 수와 예상 시간(분). 실제 기록(80~84분 vs 옛 식 45~51분)에 맞춰 보정:
// 세트 = 25초 + 횟수×2.5초 + 종목별 휴식(restFor: 복합 +30초, 고립 −45초; 짧은 버전은 고정 휴식), 종목 전환(원판·벤치 세팅) 90초, 웜업 세트 90초, 준비·쿨다운 9분
export function routineLoad(state, r, rest = 120, fixedRest = null, { prep = true, warm: wantWarm = true } = {}) {
  const ex = exMap(state);
  const warm = wantWarm && state.settings?.warmSets !== false;
  let sec = prep ? 9 * 60 : 0;
  let prev = null;
  for (const i of r.items) {
    const rs = fixedRest ?? restFor(ex[i.exerciseId], rest);
    sec += i.sets * (25 + (i.reps ?? 10) * 2.5 + rs) + 90 + (warm && canWarm(ex[i.exerciseId]) ? 90 : 0);
    if (i.ss && prev) sec -= Math.min(i.sets, prev.sets) * rs; // 슈퍼세트: 짝이면 앞 종목 세트 뒤 휴식 한 번만
    prev = i;
  }
  return { sets: r.items.reduce((n, i) => n + i.sets, 0), minutes: Math.round(sec / 60), seconds: Math.round(sec) };
}

// 시간 칩(5·30·60·90분)별 구성 기준: 5·30분은 휴식 고정·준비/쿨다운 제외(5분은 웜업 세트도 생략), 60·90분은 전부 포함
export const FIT_OPTS = { 5: { fixedRest: 45, prep: false, warm: false, minSets: 1, maxSets: 3 }, 30: { fixedRest: 90, prep: false, minSets: 1, maxSets: 3 }, 60: {}, 90: {} };

// 실제 예상 시간이 minutes에 맞도록 종목·세트를 줄이거나 늘림. 앞 종목일수록 우선.
// 넘치면: 세트 많은 종목(뒤쪽 우선)부터 minSets까지 줄이고, 그래도 넘치면 뒤 종목을 뺌. 남으면: 세트 적은 종목부터 maxSets까지 +1.
export function fitToMinutes(state, items, minutes, { fixedRest = null, prep = true, warm = true, minSets = 2, maxSets = 5 } = {}) {
  const cur = items.map((i) => ({ ...i }));
  const target = minutes * 60;
  const sec = () => routineLoad(state, { items: cur }, state.settings?.rest ?? 120, fixedRest, { prep, warm }).seconds;
  while (cur.length && sec() > target) {
    let k = -1;
    cur.forEach((i, idx) => { if (i.sets > minSets && (k < 0 || i.sets >= cur[k].sets)) k = idx; });
    if (k >= 0) cur[k].sets--; else if (cur.length > 1) cur.pop(); else break;
  }
  for (;;) {
    const order = cur.map((_, idx) => idx).filter((idx) => cur[idx].sets < maxSets).sort((x, y) => cur[x].sets - cur[y].sets || x - y);
    const k = order.find((idx) => { cur[idx].sets++; const ok = sec() <= target; if (!ok) cur[idx].sets--; return ok; });
    if (k === undefined) break;
  }
  return cur;
}

const addMuscles = (out, ex, n) => { for (const [m, f] of Object.entries(muscleLoad(ex))) out[m] += n * f; };

// 루틴들을 주 days일 로테이션으로 돌릴 때 세부 근육별 주간 세트 예상
export function planVolume(state, routines, days) {
  const ex = exMap(state);
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  if (!routines.length) return out;
  for (const r of routines) for (const i of r.items) addMuscles(out, ex[i.exerciseId], i.sets);
  for (const m of MUSCLES) out[m] = Math.round((out[m] * days) / routines.length * 2) / 2;
  return out;
}

// 최근 days일 세부 근육별 세트 (보조 0.5)
export function muscleSets(state, days = 7, now = new Date()) {
  const ex = exMap(state);
  const since = now - days * 24 * HOUR;
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  for (const wo of state.workouts) {
    if (!wo.finished || new Date(wo.date) < since) continue;
    for (const e of wo.entries) addMuscles(out, ex[e.exerciseId], working(e.sets).length);
  }
  return out;
}

// 세부 근육 → 몸 그림(js/muscles.js) 다각형 이름. 측면 어깨는 앞·뒤에서 다 보임
export const MUSCLE_POLY = {
  가슴: ['chest'], 등: ['upper_back', 'trapezius'], 대퇴사두: ['quadriceps'], 둔근: ['gluteal'], 햄스트링: ['hamstring'],
  전면어깨: ['front_deltoids'], 측면어깨: ['front_deltoids', 'back_deltoids'], 후면어깨: ['back_deltoids'],
  이두: ['biceps'], 삼두: ['triceps'], 종아리: ['calves'], 코어: ['abs', 'obliques'],
};
// 이번 주(월요일부터) 세부 근육별 세트 (주동 1, 보조 0.5) + 주간 권장(WEEKLY_SET_TARGET) 대비 0~1 농도.
// poly: 몸 그림 다각형별 농도 (같은 다각형을 칠하는 근육이 여럿이면 큰 값)
export function weekHeat(state, now = new Date()) {
  const ex = exMap(state), since = startOfWeek(now);
  const sets = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  for (const wo of state.workouts) {
    if (!wo.finished || new Date(wo.date) < since || new Date(wo.date) > now) continue;
    for (const e of wo.entries) addMuscles(sets, ex[e.exerciseId], working(e.sets).length);
  }
  const level = Object.fromEntries(MUSCLES.map((m) => [m, Math.min(1, sets[m] / WEEKLY_SET_TARGET)]));
  const poly = {};
  for (const m of MUSCLES) for (const p of MUSCLE_POLY[m] ?? []) poly[p] = Math.max(poly[p] ?? 0, level[m]);
  return { sets, level, poly, total: MUSCLES.reduce((n, m) => n + sets[m], 0) };
}

// 최근 days일 동안 부위별 일반 세트 수 (보조 부위 0.5)
export function partSets(state, days = 7, now = new Date()) {
  const ex = exMap(state);
  const since = now - days * 24 * HOUR;
  const out = Object.fromEntries(PARTS.map((p) => [p, 0]));
  for (const wo of state.workouts) {
    if (!wo.finished || new Date(wo.date) < since) continue;
    for (const e of wo.entries) addSets(out, ex[e.exerciseId], working(e.sets).length);
  }
  return out;
}

// 부위별 회복도: 마지막으로 운동한 뒤 지난 시간 / 필요한 회복 시간
// 매일 전신(주 5회 이상)은 종목을 돌려가며 부위당 세트를 나눠 하니까 하루(24시간)면 회복으로 봄
export const dailyFull = (st) => st?.split === 'full' && st.days >= 5;
export function recovery(state, now = new Date()) {
  const need = (p) => (dailyFull(state.settings) ? 24 : RECOVERY_HOURS[p]);
  const part = partOf(state);
  const last = {}, load = {}; // load: 마지막 운동의 부위별 세트 수·한계 여부 (힘들게 했으면 회복이 더 걸림)
  for (const wo of state.workouts) {
    if (!wo.finished) continue;
    const t = new Date(wo.end ?? wo.date).getTime();
    if (['자전거', '러닝'].includes(wo.cardio?.sport) && (!last['하체'] || t > last['하체'])) last['하체'] = t; // 자전거·러닝은 하체 피로로 셈
    for (const e of wo.entries) {
      const p = part[e.exerciseId];
      const n = working(e.sets).length;
      if (n && (!last[p] || t >= last[p])) {
        if (!last[p] || t > last[p]) load[p] = { sets: 0, hard: false };
        last[p] = t;
        load[p].sets += n;
        if (working(e.sets).some((x) => x.type === 'f' || x.rpe >= 9.5)) load[p].hard = true;
      }
    }
  }
  return PARTS.map((p) => {
    if (!last[p]) return { part: p, pct: 100, hours: null };
    const hours = (now - last[p]) / HOUR;
    const l = load[p], f = !l ? 1 : l.hard || l.sets >= 8 ? 1.5 : l.sets <= 2 ? 0.75 : 1; // 힘들게·많이 했으면 ×1.5, 가볍게 했으면 ×0.75
    return { part: p, pct: Math.max(0, Math.min(100, Math.round((hours / (need(p) * f)) * 100))), hours: Math.max(0, Math.round(hours)) };
  });
}

// 종목별 최고 기록 (추정 1RM/최고 횟수/최고 시간 + 날짜)
export function prBoard(state) {
  return state.exercises.map((ex) => {
    const h = exerciseHistory(state, ex.id);
    if (!h.length) return null;
    const top = h.reduce((a, b) => (b.best > a.best ? b : a));
    return { ex, best: top.best, top: top.top, date: top.date };
  }).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date));
}

// 월간 비교: offset 0 = 이번 달, 1 = 지난달
export function monthSummary(state, offset = 0, now = new Date(), untilDay = 0) {
  const start = new Date(now.getFullYear(), now.getMonth() - offset, 1);
  const end = untilDay ? new Date(now.getFullYear(), now.getMonth() - offset, untilDay + 1) : new Date(now.getFullYear(), now.getMonth() - offset + 1, 1); // untilDay: 그 달 1일~untilDay일까지만
  const wos = state.workouts.filter((w) => w.finished && new Date(w.date) >= start && new Date(w.date) < end);
  return {
    month: start.getMonth() + 1,
    count: wos.length,
    days: new Set(wos.map((w) => w.date.slice(0, 10))).size,
    sets: wos.reduce((n, w) => n + workoutSets(w), 0),
    volume: wos.reduce((n, w) => n + workoutVolume(w), 0),
    ms: wos.reduce((n, w) => n + workoutMs(w), 0),
  };
}

// 운동 시간(ms): 끝 시각이 없거나 이상하면 0
export const workoutMs = (wo) => { const ms = new Date(wo.end) - new Date(wo.date); return ms > 0 ? ms : 0; };

// 전기간 대비 한 줄: 운동 시간·볼륨·세트 증감(%). cur·prev는 { count, ms, volume, sets }. 지난 기록이 없으면 null
export function compareLine(cur, prev, label = '지난달') {
  if (!prev?.count) return null;
  const part = (name, a, b) => {
    if (!b) return null; // 비교할 값이 0이면 퍼센트를 못 냄
    const p = Math.round(((a - b) / b) * 100);
    return { name, pct: p, text: `${name} ${p > 0 ? '▲' : p < 0 ? '▼' : ''}${p === 0 ? '비슷' : `${Math.abs(p)}%`}` };
  };
  const parts = [part('운동 시간', cur.ms, prev.ms), part('볼륨', cur.volume, prev.volume), part('세트', cur.sets, prev.sets)].filter(Boolean);
  return parts.length ? { parts, text: `${label}보다 ${parts.map((x) => x.text).join(' · ')}` } : null;
}

// 이번 달 총 볼륨 챌린지: 목표 = 직접 정한 값(settings.volGoal, 그 달만 유효) 또는 지난달 볼륨의 105%.
// 목표를 낼 수 없으면(지난달 볼륨 0 = 맨몸만, 직접 정한 값도 없음) null
export function volumeChallenge(state, now = new Date()) {
  const cur = monthSummary(state, 0, now).volume, prev = monthSummary(state, 1, now).volume;
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const g = state.settings?.volGoal;
  const custom = g?.month === key && g.target > 0 ? g.target : null;
  const target = custom ?? (prev > 0 ? Math.round(prev * 1.05) : 0);
  if (!target) return null;
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return { target, auto: !custom, cur, pct: Math.round((cur / target) * 100), left: last - now.getDate() + 1, prev, key };
}

// 체중 변화 속도: 최근 28일 체중을 직선으로 맞춘 기울기(kg/주)를 목표 속도와 비교
// 벌크업·스트렝스: 주 체중의 +0.25~0.5%, 커팅: -0.5~1%. 3번 이상, 7일 이상 기록해야 판단
export function weightTrend(body, goal, now = new Date()) {
  const since = now - 28 * 24 * HOUR;
  const pts = body.filter((b) => b.weight && new Date(b.date) >= since && new Date(b.date) <= now)
    .map((b) => [(new Date(b.date) - since) / (7 * 24 * HOUR), b.weight]);
  if (pts.length < 3) return null;
  const xs = pts.map((p) => p[0]), span = Math.max(...xs) - Math.min(...xs);
  if (span < 1) return null;
  const mx = xs.reduce((a, b) => a + b) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const rate = pts.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) / pts.reduce((a, [x]) => a + (x - mx) ** 2, 0);
  const w = pts.at(-1)[1];
  const cut = goal === '체력';
  const [lo, hi] = cut ? [-w * 0.01, -w * 0.005] : [w * 0.0025, w * 0.005];
  const r2 = (x) => Math.round(x * 100) / 100;
  const verdict = rate < lo ? (cut ? 'fast' : 'slow') : rate > hi ? (cut ? 'slow' : 'fast') : 'ok';
  return { rate: r2(rate), lo: r2(lo), hi: r2(hi), verdict, n: pts.length };
}

export const trendText = (t, goal) => {
  if (!t) return '';
  const cut = goal === '체력';
  const [a, b] = cut ? [-t.hi, -t.lo] : [t.lo, t.hi];
  const head = `최근 4주 주당 ${Math.abs(t.rate)}kg ${t.rate < 0 ? '감소' : '증가'} (목표 ${a}~${b}kg ${cut ? '감소' : '증가'})`;
  const tail = t.verdict === 'ok' ? '딱 좋은 속도'
    : cut ? (t.verdict === 'fast' ? '너무 빨리 빠짐. 근손실 위험이니 조금 더 먹어' : '덜 빠짐. 하루 200~300kcal 줄여봐')
      : (t.verdict === 'slow' ? '덜 늘어남. 하루 200~300kcal 더 먹어' : '너무 빨리 늘어. 지방 붙는 속도라 조금 줄여');
  return `${head} → ${tail}`;
};

// 정체 종목: 최근 3번 세션 최고 기록이 그 전 최고를 못 넘음 (최근 6주 안에 4번 이상 한 종목만)
// 화면 그릴 때마다(+/− 한 번에도) 불려서, 기록이 그대로면 같은 날 안에서는 지난 결과를 다시 씀
let plCache = null;
const recordSig = (state) => {
  let n = 0, sets = 0, sum = 0;
  for (const w of state.workouts) {
    if (!w.finished) continue;
    n++;
    for (const e of w.entries) for (const x of e.sets) { sets++; sum += (Number(x.w) || 0) * 31 + (Number(x.r) || 0) + (x.type === 'w' ? 7 : 0); }
  }
  return `${n}|${sets}|${sum}|${state.exercises.length}`;
};
export function plateaus(state, now = new Date()) {
  const sig = recordSig(state), day = dayKey(now);
  if (plCache && plCache.ws === state.workouts && plCache.ex === state.exercises && plCache.sig === sig && plCache.day === day) return plCache.out;
  const out = plateausOf(state, now);
  plCache = { ws: state.workouts, ex: state.exercises, sig, day, out };
  return out;
}
function plateausOf(state, now) {
  const since = now - 42 * 24 * HOUR;
  return state.exercises.flatMap((ex) => {
    const h = exerciseHistory(state, ex.id).filter((x) => new Date(x.date) >= since);
    if (h.length < 4) return [];
    const before = Math.max(...h.slice(0, -3).map((x) => x.best));
    const recent = Math.max(...h.slice(-3).map((x) => x.best));
    if (recent > before) return [];
    // 최고 기록은 안 올랐어도 최근 3번 평균 볼륨(횟수)이 그 전보다 5% 넘게 늘었으면 정체 아님
    const vol = (x) => (ex.kind === 'w' ? x.volume : x.reps), avg = (a) => a.reduce((n, x) => n + vol(x), 0) / a.length;
    const prev = h.slice(-6, -3);
    if (prev.length && avg(h.slice(-3)) > avg(prev) * 1.05) return [];
    return [{ ex, best: before }];
  });
}

// 세트 중간 대응: 횟수가 목표의 70% 이하로 떨어졌거나 한계(RPE 10)인데 목표 못 채웠으면 다음 세트 무게(무게형 본세트만)
export function dropAdvice(ex, set, targetReps, settings) {
  if (ex?.kind !== 'w' || set.type !== 'n' || !targetReps || !(set.w > 0)) return null;
  if (!(set.r <= Math.floor(targetReps * 0.7) || (set.rpe >= 10 && set.r < targetReps))) return null;
  const usesDb = ex.needs?.includes('덤벨');
  const w = usesDb ? stepWeight(dumbbellOptions(settings.db), set.w, -1) : round1(Math.max(0, set.w - settings.step));
  return w < set.w ? w : null;
}

// 디로드(가볍게 하는 주) 제안: 마지막 디로드(없으면 첫 운동) 뒤로 꾸준히(주 3회 이상) 5주 넘게 했고
// 정체 종목이 2개 이상이거나 7주를 넘으면. 미루기(snooze)한 동안은 안 띄움
export function deloadAdvice(state, now = new Date()) {
  const st = state.settings ?? {};
  if (st.deloadUntil && new Date(st.deloadUntil) > now) return { active: true, until: st.deloadUntil };
  if (st.deloadSnooze && new Date(st.deloadSnooze) > now) return null;
  const done = state.workouts.filter((w) => w.finished && w.entries.length);
  if (!done.length) return null;
  const first = Math.min(...done.map((w) => new Date(w.date).getTime()));
  const from = Math.max(first, st.deloadAt ? new Date(st.deloadAt).getTime() : 0);
  const weeks = Math.floor((now - from) / (7 * 24 * HOUR));
  if (weeks < 5) return null;
  const steady = weeklySummary(state, 5, now).slice(1).filter((w) => w.count >= 3).length >= 3; // 이번 주 빼고 지난 4주 중 3주 이상 (한 주는 쉬어도 됨)
  if (!steady) return null;
  const stuck = plateaus(state, now);
  if (stuck.length < 2 && weeks < 7) return null;
  return { weeks, stuck };
}

// 세트 자동 조절: 최근 7일 실제 세트가 부위별 성장 구간(10~20)을 벗어나면 그 부위 첫 종목 ±1세트
// 최근 7일에 4번 이상 운동했을 때만 (기록이 적으면 루틴 그대로)
export function adjustSets(state, items, now = new Date()) {
  const since = now - 7 * 24 * HOUR;
  if (state.workouts.filter((w) => w.finished && new Date(w.date) >= since).length < 4) return items;
  const week = partSets(state, 7, now);
  const ex = exMap(state);
  const seen = new Set();
  return items.map((it) => {
    const p = ex[it.exerciseId]?.part;
    if (!(p in week) || seen.has(p)) return it;
    seen.add(p);
    if (week[p] < partMin(p)) return { ...it, sets: it.sets + 1, adj: 1 };
    if (week[p] > 20 && it.sets > 1) return { ...it, sets: it.sets - 1, adj: -1 };
    return it;
  });
}

// 월 1회 성장 한 줄: 최근 30일 vs 그 전 30일. 종목별 추정 1RM 증가 상위 2개 + 체중 변화
export function growthLine(state, now = new Date()) {
  const A = now - 30 * 24 * HOUR, B = now - 60 * 24 * HOUR;
  const best = {};
  for (const wo of state.workouts) {
    if (!wo.finished) continue;
    const t = new Date(wo.date), k = t >= A ? 'a' : t >= B ? 'b' : null;
    if (!k) continue;
    for (const e of wo.entries) for (const x of working(e.sets)) if (x.w > 0) { const o = (best[e.exerciseId] ??= { a: 0, b: 0 }); o[k] = Math.max(o[k], e1rm(x.w, x.r)); }
  }
  const nm = Object.fromEntries(state.exercises.map((e) => [e.id, e.name]));
  const ups = Object.entries(best).filter(([, o]) => o.a && o.b && o.a > o.b).map(([id, o]) => ({ n: nm[id], from: Math.round(o.b), to: Math.round(o.a), pct: o.a / o.b }))
    .sort((x, y) => y.pct - x.pct).slice(0, 2);
  const wts = state.body.filter((b) => b.weight).sort((x, y) => x.date.localeCompare(y.date));
  const last = wts.filter((b) => new Date(b.date) <= now).at(-1), prev = wts.filter((b) => new Date(b.date) < A).at(-1);
  const parts = ups.map((u) => `${u.n} 추정 1RM ${u.from}→${u.to}kg`);
  if (last && prev && last !== prev) { const d = round1(last.weight - prev.weight); if (d) parts.push(`체중 ${d > 0 ? '+' : ''}${d}kg`); }
  return parts.length ? parts.join(' · ') : null;
}
