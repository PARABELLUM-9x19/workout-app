// 오늘 탭: 추천/시작 화면, 운동 중 기록 화면, 휴식·운동 타이머
import { DEFAULT_SET, SET_TYPES, BARBELL, START_WEIGHT, restFor } from '../config.js';
import { store, commit, removeWorkout, render, esc, exById, exName, active, unit, fmtDate, fmtDur, clock, toast, bar, go, foldOpen, fmtSet, fmtTarget, today as todayKey } from '../store.js';
import { uid, canDo, setGym } from '../db.js';
import { e1rm, working, planSummary, volumeDelta, editSet, setsLeft, exLeft, finishWorkout, resumeWorkout, unfinishedToday, lastSets, lastNote, exerciseNotes, checkPR, progression, plates, weeklySummary, workoutVolume, workoutSets, dayStreak, doneToday, plateaus, deloadAdvice, dropAdvice } from '../stats.js';
import { dumbbellOptions, dbCount, nearest, stepWeight, sideText, changeText, dumbbellSvg, plateLegend } from '../dumbbell.js';
import { recommendToday, aiPlanFor } from '../recommend.js';
import { openPicker, pickerOpen } from './picker.js';
import { openExInfo } from './exinfo.js';
import { GUIDES, videoLink } from '../guides.js';
import { CUES } from '../cues.js';
import { targetTags, countNote } from '../target.js';
import { historyStart, rampInfo } from '../pasthist.js';
import { setupForm } from './setup.js';
import { quickPlan } from '../generator.js';
import { buildGymRoutines, untouched, inMode } from '../gymroutine.js';
import { ROTATE_DAYS } from '../rotate.js';
import { reportUi } from './stats.js';
import { routineLoad, fitToMinutes, adjustSets, volumeChallenge, weekHeat } from '../stats.js';
import { MUSCLES } from '../config.js';
import { rings, recColor } from './bodymap.js';
import { warmupPlan, warmupSecs, canWarm, warmSet, cooldownPlan, daySeed } from '../warmup.js';
import { moveFrame, moveSvg } from '../stickman.js';
import { hasExAnim, exFrame, exSvg, exPhase } from '../exanim.js';
import { hasArt, artHtml, musclesOf } from '../exart.js';
import { PART_COLOR } from '../target.js';
import { muscleMap, muscleHeat, muscleRecovery } from '../muscles.js';
import { beep } from '../beep.js';
import { benchLine } from '../bench.js';
import { isNative, askPermission, scheduleRest, cancelRest } from '../native.js';
import { nutritionTargets, mealsOn, dayTotals } from '../nutrition.js';
import { geminiKeys, geminiPlan } from '../aiplan.js';
import { geminiRecheck, recheckDue } from '../nutriai.js';

const draft = {}; // 종목별 입력 중인 값
const workW = {}; // 본세트 전에 직접 바꾼 작업 무게 (워밍업 기록 뒤에도 계획 무게로 안 돌아가게)
let popUntil = 0; // 휴식 끝난 직후 상단 바를 잠깐 크게
const timer = { end: 0, total: 0, mode: 'rest', label: '', onDone: null };
let summaryId = null;
const focus = { on: true, i: 0, wid: null }; // 포커스 모드: 한 종목씩
let wakeLock = null;
let swapI = -1; // 종목 바꾸기 목록을 펼친 카드
let stuckIds = new Set(); // 정체 종목 (화면 그릴 때 한 번 계산)
const cool = { id: null, i: -1, end: 0, left: null, fin: false }; // 운동 뒤 쿨다운(정적 스트레칭) 진행 상태
const warm = { id: null, i: -1, end: 0, left: null, fin: false }; // 운동 전 워밍업: 지금 동작, 도는 중이면 끝 시각, 멈췄으면 남은 초

let curEx = null; // 전체 보기에서 마지막으로 만진 종목 (하단 바가 이 종목 세트를 기록)
// RPE 뜻: 그 세트 끝나고 몇 개 더 할 수 있었나
const RPE_TXT = { 6: '4개 이상 더 가능', 7: '3개 더 가능', 7.5: '2~3개 더', 8: '2개 더 가능', 8.5: '1~2개 더', 9: '1개 더 가능', 9.5: '겨우 끝냄', 10: '한계, 더 못 함' };
// 힘든 정도: 드롭다운 대신 "몇 개 더 가능?" 버튼 한 줄 (값은 RPE). 다시 누르면 해제
const RPE_CHIPS = [[6, '4+'], [7, '3'], [8, '2'], [9, '1'], [10, '0']];
const rpeChips = (cur, act, attrs = '') => `<div class="rpe" role="group" aria-label="몇 개 더 할 수 있었나"><small>더 가능</small>${RPE_CHIPS.map(([v, l]) => `<button class="chip ${String(v) === String(cur ?? '') ? 'on' : ''}" data-act="${act}" data-v="${v}" ${attrs} aria-label="${RPE_TXT[v]}">${l}</button>`).join('')}</div>`;
const usesDb = (ex) => ex?.kind === 'w' && ex.needs?.includes('덤벨');
const dbOpts = () => dumbbellOptions(store.state.settings.db);
const deloadOn = () => !!deloadAdvice(store.state)?.active; // 디로드 주간엔 무게 안 올림

// 운동 끝낼 때 Claude에 보낸 다음날 계획 요청의 결과 (적용 날짜가 오늘일 때만) (날짜가 오늘일 때만)
const tomorrowKey = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const aiPlan = (day = todayKey()) => aiPlanFor(store.state, day, todayKey()); // 못 해서 넘어온 루틴이면 그 계획 값도 같이
const aiFor = (id, day) => aiPlan(day)?.items?.[id] ?? null;
const aiWho = (p) => (String(p?.by).startsWith('gemini') ? '<b>제미나이</b> ' : ''); // 누가 짰는지

// 이번 종목 계획 무게·횟수: 지난 기록 기반 추천(점진적 과부하), 기록이 없으면 시작값
function plannedSet(woId, entry, day, useAi = true) {
  const ex = exById(entry.exerciseId);
  const prev = (lastSets(store.state, entry.exerciseId, woId) ?? []).filter((x) => x.type !== 'w');
  const hs = !prev.length ? historyStart(store.state, ex) : null; // 처음 하는 종목은 과거 기록 기반 시작값
  const fallback = { w: ex?.kind === 'w' ? hs?.w ?? START_WEIGHT[ex.pattern] ?? DEFAULT_SET.w : 0, r: entry.target?.reps ?? (ex?.kind === 't' ? 30 : DEFAULT_SET.r) };
  const prog = prev.length && !deloadOn() ? progression(store.state, ex, entry.target?.reps, store.state.settings) : null;
  const rule = (prog ? { w: prog.w ?? prev[0].w, r: prog.r ?? prev[0].r } : prev[0]) || fallback;
  const ai = useAi && aiFor(entry.exerciseId, day); // AI가 손본 값이 있으면 그걸로
  const base = ai ? { w: ai.w ?? rule.w, r: ai.r ?? rule.r } : rule;
  return { w: usesDb(ex) ? nearest(dbOpts(), base.w).w : base.w, r: base.r };
}

// 미리보기 한 줄: 지난 기록 반영한 계획 무게·횟수 × 세트 (올라가면 ↑)
function planText(it, day) {
  const ex = exById(it.exerciseId);
  const light = deloadOn() ? Math.max(1, Math.ceil(it.sets / 2)) : it.sets;
  const p = plannedSet(null, { exerciseId: it.exerciseId, target: { sets: it.sets, reps: it.reps } }, day);
  const prev = (lastSets(store.state, it.exerciseId) ?? []).filter((x) => x.type !== 'w');
  const top = prev.length ? Math.max(...prev.map((x) => x.w)) : null;
  const up = top != null && (p.w > top || (p.w === top && p.r > Math.max(...prev.filter((x) => x.w === top).map((x) => x.r))));
  const main = ex?.kind === 'w' && p.w ? `${p.w}kg×${p.r}` : `${p.r}${ex?.kind === 't' ? '초' : '회'}`;
  const down = top != null && p.w < top;
  return `${up ? '<b class="up">↑</b> ' : down ? '<b class="down">↓</b> ' : ''}${it.ai ? '<b class="ai">AI</b> ' : ''}${main} · ${light}세트${it.adj ? ` <b class="${it.adj > 0 ? 'up' : 'down'}">${it.adj > 0 ? '+1' : '−1'}</b>` : ''}`;
}

// 운동 끝내면 다음날 운동을 AI에 맡김: 앱 규칙으로 짠 계획 + 기록·메모를 보내면 손봐서 돌려줌 (docs/ai-requests.md plan)
// 제미나이 키가 있으면 바로 제미나이로(js/aiplan.js), 없거나 실패하면 예전처럼 밤 예약 처리로
export const planAi = { busy: false };
function planRequest(s) {
  const rec = recommendToday(s), r = rec.routine;
  if (!r || r.id === 'mini') return;
  // 기본 계획은 방금 한 기록 기준 앱 규칙값(오늘 AI 목표값은 안 씀). last = 마지막으로 실제 든 본세트 최고 무게 → 제미나이 증량 상한 기준
  const plan = adjustSets(s, r.items).map((it) => {
    const p = plannedSet(null, { exerciseId: it.exerciseId, target: { sets: it.sets, reps: it.reps } }, undefined, false);
    const prev = (lastSets(s, it.exerciseId) ?? []).filter((x) => x.type !== 'w'), last = prev.length ? Math.max(...prev.map((x) => x.w)) : null;
    return { exerciseId: it.exerciseId, name: exName(it.exerciseId), w: p.w, r: p.r, sets: it.sets, ...(last ? { last } : {}) };
  });
  const req = { id: uid(), type: 'plan', for: tomorrowKey(), routineId: r.id, gym: !!s.settings.gymHome, plan, createdAt: new Date().toISOString(), status: geminiKeys().length ? 'gemini' : 'queued' };
  (s.aiReqs ??= []).push(req);
  if (req.status !== 'gemini') return;
  planAi.busy = true;
  geminiPlan(s, req, { recovery: rec.recovery, dbOpts: dbOpts() }).then((res) => {
    planAi.busy = false;
    toast(res ? '제미나이가 내일 운동 짰어' : '제미나이 응답이 없어서 앱 규칙대로 짰어');
    commit();
    // 제미나이 돈 김에(하루 한 번) 추정으로 둔 재료 영양을 검색해서 실제 값으로
    if (!recheckDue(s)) return;
    geminiRecheck((s.myIngr ??= []), uid).then((got) => { if (got?.length) toast(`${got.join(', ')} 영양은 검색해서 실제 값으로 바꿨어`); commit(); })
      .catch((e) => { console.warn('제미나이 추정 다시 확인 실패', e); s.settings.estChk = null; });
  });
}

// 덤벨 원판 갈아끼우기 최소화: 큰 근육 종목 → 작은 근육 종목 순서는 지키고, 각 묶음 안에서 무게 내림차순(원판을 빼기만 하게)
const SMALL = new Set(['side', 'rear', 'bi', 'tri', 'calf', 'core', 'cardio']);
export function orderForPlates(woId, entries) {
  const key = (e) => {
    const ex = exById(e.exerciseId);
    const db = usesDb(ex);
    return [SMALL.has(ex?.pattern) ? 1 : 0, db ? 0 : 1, db ? -plannedSet(woId, e).w : 0];
  };
  return entries.map((e, i) => ({ e, i, k: key(e) }))
    .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2] || a.i - b.i).map((x) => x.e);
}

// 입력 기본값: 이번 세션에 한 본세트가 있으면 그 값, 처음이면 계획 무게
function draftFor(wo, entry) {
  const key = entry.exerciseId;
  if (draft[key]?.type === 'w' && !entry.sets.length && warmedUp(wo, entry)) delete draft[key]; // 앞 종목으로 이미 데워짐
  const aw = !draft[key] && autoWarm(wo, entry);
  if (aw) draft[key] = { w: aw.w, r: aw.r, type: 'w', rpe: '' };
  if (!draft[key]) {
    const last = entry.sets.filter((x) => x.type !== 'w').at(-1);
    const plan = plannedSet(wo.id, entry);
    const base = last || (workW[key] != null ? { ...plan, w: workW[key] } : plan);
    draft[key] = { w: base.w, r: base.r, type: 'n', rpe: '' };
  }
  return draft[key];
}

// 본세트 무게: 직접 바꾼 값, 없으면 계획 무게
const workWeight = (wo, e) => workW[e.exerciseId] ?? plannedSet(wo.id, e).w;
const snapFor = (ex) => { const opts = usesDb(ex) ? dbOpts() : null; return (w) => (opts ? nearest(opts, w).w : Math.round(w / store.state.settings.step) * store.state.settings.step); };
// 무게 종목은 아직 아무 세트도 안 했으면 웜업 1세트부터 (5분 미니는 생략)
// 같은 부위를 이미 본세트로 한 종목이 있으면 몸이 데워진 걸로 보고 생략. 설정에서 끌 수 있음
const warmedUp = (wo, e) => { const part = exById(e.exerciseId)?.part; return !!part && wo.entries.some((x) => x !== e && exById(x.exerciseId)?.part === part && x.sets.some((t) => t.type !== 'w')); };
const autoWarm = (wo, e) => (e.sets.length || wo.routineId === 'mini' || wo.plan === 5 || store.state.settings.warmSets === false || warmedUp(wo, e) ? null : warmSet(exById(e.exerciseId), workWeight(wo, e), snapFor(exById(e.exerciseId))));
const warmPending = (wo, e) => !e.sets.length && draft[e.exerciseId]?.type === 'w' && canWarm(exById(e.exerciseId));

// 오늘 세트: 루틴 세트를 최근 7일 부위별 세트로 ±1 조절 (5분 미니 제외)
const todayItems = (routine) => (routine.id === 'mini' ? routine.items
  : adjustSets(store.state, routine.items).map((it) => { const a = aiFor(it.exerciseId); return a ? { ...it, sets: a.sets ?? it.sets, ai: true, adj: a.sets ? 0 : it.adj } : it; }));

// 루틴 항목 → 오늘 할 종목 (디로드 주간이면 세트 반)
function entriesFor(id, routine, items = todayItems(routine)) {
  const light = routine.id !== 'mini' && deloadAdvice(store.state)?.active; // 5분 미니 제외
  return orderForPlates(id, items.map((i) => ({ exerciseId: i.exerciseId, target: { sets: light ? Math.max(1, Math.ceil(i.sets / 2)) : i.sets, reps: i.reps }, sets: [] })));
}

// 누르면 바로 시작하지 않고 미리보기(pending). 첫 세트를 체크하는 순간부터 시간이 감
export function startWorkout(routine, exerciseIds = []) {
  const s = store.state;
  const id = uid();
  const entries = routine ? entriesFor(id, routine) : orderForPlates(id, exerciseIds.map((exerciseId) => ({ exerciseId, sets: [] })));
  s.workouts.push({ id, date: new Date().toISOString(), routineId: routine?.id ?? null, finished: false, pending: true, note: '', entries });
  summaryId = null;
  focus.i = 0;
  swapI = -1;
  go('#today');
  commit();
}

// ---------- 시작 화면 ----------
function home() {
  const s = store.state;
  if (!s.settings.onboarded && !s.workouts.length) {
    return `<h1 class="hello">몸 만들 준비 됐지?</h1><p class="muted">장비랑 목표만 찍어. 루틴은 바로 뽑아줄게.</p>
      ${setupForm('시작하기')}<button class="big ghost" data-act="skipSetup">건너뛰고 직접 할게</button>`;
  }
  const sum = summaryId && s.workouts.find((w) => w.id === summaryId);
  const rec = recommendToday(s);
  const [week] = weeklySummary(s, 1);
  const days = dayStreak(s);
  const today = doneToday(s);
  const I = {
    flame: '<svg viewBox="0 0 24 24"><path d="M12 2c1 3.5 5 5.6 5 10.5A5 5 0 0 1 7 12.5c0-2 1-3.5 2-4.5.2 1.6 1 2.6 2 3 .3-3.4-.4-6.3 1-9z"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 3 5 13h6l-1 8 8-10h-6z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M7 3h7l4 4v14H7z"/><path d="M10 12h5M10 16h5"/></svg>',
    swap: '<svg viewBox="0 0 24 24"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    pulse: '<svg viewBox="0 0 24 24"><path d="M3 12h4l2-5 4 10 2-5h6"/></svg>',
  };
  const row = (act, ic, color, title, sub, end, extra = '') => `<button class="lrow" data-act="${act}" ${extra}><span class="ic ${color}">${ic}</span><span class="tx">${title}${sub ? `<small>${sub}</small>` : ''}</span>${end ? (end.startsWith('<') ? end : `<span class="end">${end}</span>`) : ''}</button>`;
  const recCard = rec.routine
    ? (() => { const its = todayItems(rec.routine); const ld = routineLoad(s, { items: its }, s.settings.rest); return `<div class="meta"><span>${its.length}종목</span><span>${ld.sets}세트</span><span>약 ${ld.minutes}분</span></div>
       <ol class="preview">${its.slice(0, 4).map((it, i) => `<li><i>${i + 1}</i><span>${esc(exName(it.exerciseId))}</span><small>${planText(it)}</small></li>`).join('')}${rec.routine.items.length > 4 ? `<li class="more">+${rec.routine.items.length - 4}종목 더</li>` : ''}</ol>
       <p class="reason">${esc(rec.reason)}</p>${aiPlan()?.note ? `<p class="note">🤖 ${aiWho(aiPlan())}${esc(aiPlan().note)}</p>` : ''}
       <button class="big primary" data-act="startRoutine" data-id="${rec.routine.id}">오늘 운동 보기</button>`; })()
    : rec.exerciseIds.length
      ? `<p class="big-title">${rec.parts.join(' + ')}</p><p class="reason">${rec.exerciseIds.map(exName).map(esc).join(', ')}<br>${esc(rec.reason)}</p>
       <button class="big primary" data-act="startRec" data-ids="${rec.exerciseIds.join(',')}">이걸로 시작</button>`
      : '<p class="muted">루틴 탭에서 루틴을 만들면 추천해줄게.</p>';
  const dl = deloadAdvice(s);
  const deloadCard = dl?.active
    ? `<section class="card"><div class="row"><div><b>디로드 주간</b> <span class="muted small">${fmtDate(dl.until)}까지</span><p class="muted small">세트는 반만 (자동), 무게는 그대로, 세트마다 3~4개 남기고 멈춰</p></div>
       <button class="ghost" data-act="deloadEnd">끝내기</button></div></section>`
    : dl ? `<section class="card"><b>이번 주는 디로드 어때?</b><p class="muted small">${dl.weeks}주 쉬지 않고 했어${dl.stuck.length ? `. ${dl.stuck.slice(0, 3).map((x) => esc(x.ex.name)).join('·')} 3번 연속 제자리` : ''}. 1주만 세트를 반으로 줄이면 피로가 빠지고 다시 오르기 시작해. 출석은 그대로.</p>
       <div class="row2"><button class="ghost" data-act="deloadLater">다음 주에</button><button data-act="deloadStart">이번 주 디로드</button></div></section>` : '';
  // 고립 종목 교체: 3일 전부터 예고, 바꾼 뒤 7일 동안 뭐가 바뀌었는지
  const rn = s.settings.rotateNote, left = s.settings.rotatedAt && s.routines.length ? ROTATE_DAYS - Math.round((new Date(todayKey()) - new Date(s.settings.rotatedAt)) / 864e5) : null;
  const rotateRow = rn?.swaps.length && rn.date === s.settings.rotatedAt && left > ROTATE_DAYS - 7
    ? `<div class="group">${row('goRoutines', I.swap, 'blue', '고립 종목 바꿨어', `${rn.swaps.slice(0, 2).map(([a, b]) => `${esc(a)} → ${esc(b)}`).join(', ')}${rn.swaps.length > 2 ? ` 외 ${rn.swaps.length - 2}개` : ''}`, '루틴 ›')}</div>`
    : left !== null && left > 0 && left <= 3 ? `<div class="group">${row('goRoutines', I.swap, 'blue', `${left}일 뒤 고립 종목 바꿔`, '4주마다 같은 부위 다른 종목으로. 큰 종목은 그대로', '루틴 ›')}</div>` : '';
  const bn = s.settings.barNote;
  const barRow = bn && Date.now() - new Date(bn.date) < 7 * 864e5 ? `<div class="group">${row('goRoutines', I.swap, 'blue', '철봉 종목 넣었어', bn.swaps.map(([a, b]) => `${esc(a)} → ${esc(b)}`).join(', '), '루틴 ›')}</div>` : '';
  const mini = !today && s.workouts.some((w) => w.finished)
    ? `<div class="group">${row('startMini', I.flame, 'orange', days ? `${days}일 연속 지키기` : '오늘 하나라도 하자', '시간 없으면 맨몸 5분만 해도 출석', '<span class="end btn">5분 미니</span>')}</div>` : '';
  const low = rec.recovery.filter((r) => r.pct < 80);
  return `<div class="home-top"><div><p class="eyebrow">${fmtDate(new Date().toISOString())}</p><h1 class="hello">${unfinishedToday(s) ? '조금 남았어' : today ? '오늘 완료' : '오늘도 조지자'}</h1></div>${days ? `<span class="streak-badge">${I.flame.replace('<path', '<path fill="currentColor" stroke="none"')}${days}일</span>` : ''}</div>
    ${sum ? summaryCard(sum) : ''}
    ${deloadCard}
    ${rotateRow}${barRow}
    ${new Date().getDay() === 1 && s.workouts.some((w) => w.finished && Date.now() - new Date(w.date) < 8 * 864e5) ? `<div class="group">${row('goReport', I.doc, 'blue', '지난주 리포트 나왔어', '운동한 날, 세트, 신기록, 체중, 단백질', '보기 ›')}</div>` : ''}
    ${(() => {
      const u = unfinishedToday(s); // 오늘 하다 만 운동이 있으면 다음 루틴 말고 그걸 먼저
      if (!u && today) { // 오늘 이미 끝냄: 다음 루틴은 내일 거라 작게 미리보기만
        const tp = aiPlan(tomorrowKey()); // 내일 운동은 AI 결과(제미나이는 바로, 예약 처리는 밤)가 오면 그때 확정해서 보여줌
        if (rec.routine && !tp) return `<section class="card done-today"><p class="eyebrow">오늘 운동 끝 ✓</p><p class="muted small">${planAi.busy ? '제미나이가 기록·메모 보고 내일 운동 짜는 중…' : '내일 운동은 밤 10시에 확정돼. 그때 여기서 볼 수 있어'}</p></section>`;
        const tk = tomorrowKey();
        const its = rec.routine && adjustSets(s, rec.routine.items).map((it) => { const a = aiFor(it.exerciseId, tk); return a ? { ...it, sets: a.sets ?? it.sets, ai: true, adj: a.sets ? 0 : it.adj } : it; }); const ld = its && routineLoad(s, { items: its }, s.settings.rest);
        const next = rec.routine ? `<b>${its.length}종목</b> · ${ld.sets}세트 · 약 ${ld.minutes}분` : rec.exerciseIds.length ? `<b>${rec.parts.join(' + ')}</b>` : '';
        const list = rec.routine ? `<ol class="preview">${its.map((it, i) => `<li><i>${i + 1}</i><span>${esc(exName(it.exerciseId))}</span><small>${planText(it, tk)}</small></li>`).join('')}</ol>${tp.note ? `<p class="note">🤖 ${aiWho(tp)}${esc(tp.note)}</p>` : ''}` : '';
        return `<section class="card done-today"><p class="eyebrow">오늘 운동 끝 ✓</p>${next ? `<p class="muted small">내일 운동: ${next}</p>${list}` : ''}</section>`;
      }
      if (!u) return `<section class="card hero-card"><p class="eyebrow">오늘 할 운동</p>${recCard}</section>`;
      return `<section class="card hero-card"><p class="eyebrow">오늘 덜 한 운동</p><p class="big-title">오늘 운동</p>
        <div class="meta"><span>${workoutSets(u)}세트 했어</span><span>${u.left.length}종목 남음</span></div>
        <ol class="preview">${u.left.map(({ e }, i) => `<li><i>${i + 1}</i><span>${esc(exName(e.exerciseId))}</span><small>${e.target ? fmtTarget(exById(e.exerciseId), e.target) : ''}</small></li>`).join('')}</ol>
        <button class="big primary" data-act="resume" data-id="${u.id}">이어서 하기</button></section>`;
    })()}
    ${mini}
    ${(() => {
      const perWeek = Math.min(7, s.settings.days || 7);
      const avgSets = s.routines.length ? s.routines.reduce((n, r) => n + r.items.reduce((m, x) => m + x.sets, 0), 0) / s.routines.length : 15;
      const tg = nutritionTargets(s); const pr = Math.round(dayTotals(mealsOn(s, todayKey())).p);
      const list = [{ v: Math.min(week.count, 7), max: perWeek, color: 'var(--acc)', label: '운동한 날', val: `${Math.min(week.count, 7)}<small>/${perWeek}일</small>` },
        { v: week.sets, max: Math.round(avgSets * perWeek), color: 'var(--blue)', label: '이번 주 세트', val: `${week.sets}<small>/${Math.round(avgSets * perWeek)}</small>` },
        ...(tg ? [{ v: pr, max: tg.p, color: 'var(--warn)', label: '오늘 단백질', val: `${pr}<small>/${tg.p}g</small>` }] : [])];
      return `<section class="card ring-card">${rings(list)}<div class="ring-legend">${list.map((r) => `<div><i style="background:${r.color}"></i><span>${r.label}</span><b>${r.val}</b></div>`).join('')}</div></section>`;
    })()}
    ${(() => {
      const c = volumeChallenge(s);
      if (!c) return '';
      return `<section class="card vol-card"><div class="row"><h3>이번 달 볼륨 챌린지</h3><button class="link small" data-act="volGoal">목표 수정</button></div>
        <div class="row"><b>${Math.round(c.cur).toLocaleString()}<small class="muted"> / ${Math.round(c.target).toLocaleString()}${unit()}</small></b><span class="small muted">${c.cur >= c.target ? '달성!' : `${c.pct}% · ${c.left}일 남음`}</span></div>
        ${bar(c.pct, '')}
        <p class="small muted">${c.auto ? `목표는 지난달 ${c.prev.toLocaleString()}${unit()}의 105%` : '직접 정한 목표'}${c.cur >= c.target ? ` · 남은 ${c.left}일` : ''}</p></section>`;
    })()}
    <section class="card map-card"><div class="row"><h3>근육 회복</h3><span class="small muted">${low.length ? `${low.map((r) => r.part).join('·')} 회복 중` : '전부 회복 완료'}</span></div>
      ${muscleRecovery(rec.recovery)}
      <div class="chips wrap">${rec.recovery.map((r) => `<span class="rchip"><i style="background:${recColor(r.pct)}"></i>${r.part} ${r.pct}%</span>`).join('')}</div></section>
    ${weekHeatCard(s)}
    <div class="group">${row('toggleGym', I.bolt, s.settings.gymHome ? 'green' : 'gray', s.settings.gymHome ? '헬스장 모드 켜짐' : '헬스장 모드', s.settings.gymHome ? '바벨·머신·케이블 종목 켜짐. 홈트 장비는 그대로 저장돼 있어' : '가는 날 바벨·머신·케이블을 한 번에 켜기', `<span class="end btn">${s.settings.gymHome ? '끄기' : '켜기'}</span>`)}${row('startEmpty', I.plus, 'gray', '빈 운동 시작', '종목을 직접 골라서', '›')}${row('goInterval', I.timer, 'gray', '인터벌 타이머', '타바타·서킷', '›')}
      ${(() => { const n = (s.aiReqs ?? []).filter((r) => r.type === 'cardio_capture' && r.status === 'sent').length;
        return `<label class="lrow"><span class="ic gray">${I.pulse}</span><span class="tx">자전거·러닝 캡처로 기록<small>${n ? `캡처 ${n}개 읽는 중` : '운동 앱 화면 캡처 올리면 거리·시간 읽어서 저장'}</small></span><span class="end">›</span><input type="file" accept="image/*" data-change="cardioShot" hidden></label>`; })()}</div>`;
}

// 이번 주 근육 히트맵: 접어 두고, 펼치면 앞·뒤 몸 그림(세트 많을수록 진하게) + 근육별 세트 칩
function weekHeatCard(s) {
  const h = weekHeat(s);
  const left = MUSCLES.filter((m) => !h.sets[m]);
  return `<details class="card heat-card" data-fold="weekHeat" ${foldOpen.has('weekHeat') ? 'open' : ''}><summary><b>이번 주 근육</b><span class="small muted">${h.total ? `환산 ${h.total}세트` : '아직 기록 없어'}</span></summary>
    ${muscleHeat(h.poly)}
    <div class="chips wrap">${MUSCLES.filter((m) => h.sets[m]).sort((a, b) => h.sets[b] - h.sets[a]).map((m) => `<span class="rchip"><i style="background:color-mix(in srgb, var(--acc) ${Math.round(25 + h.level[m] * 75)}%, var(--surface2))"></i>${m} ${h.sets[m]}</span>`).join('')}</div>
    <p class="muted small">주동 1세트, 보조 0.5세트. 주 10세트면 가장 진해져.${left.length ? ` 아직 0세트: ${left.join('·')}` : ''}</p></details>`;
}

function summaryCard(wo) {
  const prs = wo.entries.flatMap((e) => e.sets.filter((x) => x.pr).map(() => exName(e.exerciseId)));
  const vol = workoutVolume(wo);
  return `<section class="card done"><div class="row"><p class="eyebrow">운동 완료</p><button class="icon" data-act="closeSummary" aria-label="닫기">✕</button></div>
    <div class="stats3"><div><b>${fmtDur(new Date(wo.end) - new Date(wo.date))}</b><span>시간</span></div><div><b>${workoutSets(wo)}</b><span>세트</span></div><div><b>${vol ? vol.toLocaleString() : wo.entries.length}</b><span>${vol ? `볼륨 ${unit()}` : '종목'}</span></div></div>
    ${prs.length ? `<p>기록 갱신 ${prs.length}개 · ${[...new Set(prs)].map(esc).join(', ')}</p>` : ''}</section>${coolCard(wo)}`;
}

// ---------- 운동 중 화면 ----------
// 운동 시작 전 덤벨 세팅 안내: 종목별 첫 무게와 앞 종목에서 바꿀 원판
function setupGuide(wo) {
  const opts = dbOpts();
  let prev = null;
  const rows = [], cur = wo.entries[curIndex(wo)]; // 지금 하는 종목만 보여줌 (앞 종목 대비 바꿀 원판은 계산)
  for (const e of wo.entries) {
    const ex = exById(e.exerciseId);
    if (!usesDb(ex)) continue;
    const d = draftFor(wo, e);
    const opt = nearest(opts, d.type === 'w' ? workWeight(wo, e) : d.w);
    const n = dbCount(ex);
    if (e === cur) rows.push(`<div class="dbrow"><div class="row small"><span>${esc(ex.name)} <b>${n === 2 ? `각 ${opt.w}kg ×2` : `${opt.w}kg ×1`}</b></span><span class="${prev && prev.w !== opt.w ? 'accent' : 'muted'}">${prev ? changeText(prev, opt) : sideText(opt)}</span></div>${dumbbellSvg(opt, 48, n)}</div>`);
    prev = opt;
  }
  if (!rows.length) return '';
  return `<details class="card"><summary><b>덤벨 세팅</b> <span class="muted small">지금 종목 · 원판은 한쪽 기준</span></summary>${plateLegend(store.state.settings.db)}${rows.join('')}</details>`;
}

// 같은 동작 패턴(없으면 같은 부위)의 다른 종목. 내 장비로 되는 것만, 이번 운동에 이미 있는 건 빼고
function swapList(wo, e, i) {
  const ex = exById(e.exerciseId);
  const have = new Set(wo.entries.map((x) => x.exerciseId));
  const eq = store.state.settings.equipment;
  const alts = store.state.exercises.filter((x) => !have.has(x.id) && canDo(x, eq) && (ex?.pattern ? x.pattern === ex.pattern : x.part === ex?.part))
    .sort((a, b) => (a.kind === 'w' ? 0 : 1) - (b.kind === 'w' ? 0 : 1)).slice(0, 8);
  return `<div class="tip">바꿀 종목${e.sets.some((x) => x.type !== 'w') ? ' <span class="muted small">(이미 한 세트는 원래 종목으로 남고 새 종목은 아래에 추가돼)</span>' : ''}<div class="chips wrap" style="margin:8px 0 0">${alts.map((x) => `<button class="chip" data-act="swapTo" data-i="${i}" data-id="${x.id}">${esc(x.name)}</button>`).join('')}<button class="chip" data-act="swapPick" data-i="${i}">다른 종목…</button></div></div>`;
}

// 종목 카드 세트 진행: 한 세트마다 칸 하나(한 건 채움, 다음 세트 테두리) + 남은 세트 문구
function setProgress(target, done, warm = '') {
  const left = Math.max(0, target - done);
  const pips = (warm ? `<i class="w ${warm === 'next' ? 'next' : 'on'}"></i>` : '') + Array.from({ length: Math.max(target, done) }, (_, j) => `<i class="${j < done ? 'on' : j === done && warm !== 'next' ? 'next' : ''}"></i>`).join('');
  const [cls, txt] = warm === 'next' ? ['w', '웜업 먼저'] : !left ? ['ok', '완료 ✓'] : left === 1 ? ['last', '마지막 세트'] : ['', `${left}세트 남음`];
  return `<div class="setprog"><span class="pips" aria-hidden="true">${pips}</span><b class="${cls}">${txt}</b><span class="muted small">${done}/${target}</span></div>`;
}

// 오늘 운동 전체 남은 세트·종목 (목표 있는 종목만)
function workoutLeft(wo) {
  if (!wo.entries.some((e) => e.target)) return '';
  const sets = setsLeft(wo);
  if (!sets && !wo.orig && !wo.pending) return `<section class="card finish-card"><p class="eyebrow">오늘 목표 세트 다 끝냈어 ✓</p><button class="big primary" data-act="finish">운동 끝내기</button><p class="muted small">더 하고 싶으면 종목을 추가하거나 세트를 더 해도 돼</p></section>`;
  if (!sets) return `<p class="woleft ok">오늘 목표 세트 다 끝냈어 ✓</p>`;
  return `<p class="woleft">남은 세트 <b>${sets}</b> · 종목 <b>${exLeft(wo)}</b></p>`;
}

function entryCard(wo, e, i) {
  const s = store.state;
  const stuck = stuckIds;
  const ex = exById(e.exerciseId) ?? { name: '(삭제된 종목)', kind: 'w', needs: [] };
  const d = draftFor(wo, e);
  const prev = lastSets(s, e.exerciseId, wo.id);
  const prevNote = lastNote(s, e.exerciseId, wo.id);
  const notes = exerciseNotes(s, e.exerciseId, wo.id, 50);
  const prog = !e.sets.length && !deloadOn() && progression(s, ex, e.target?.reps, s.settings);
  const k = `data-ex="${e.exerciseId}"`;
  const done = e.sets.filter((x) => x.type !== 'w').length;
  const isDone = e.target && done >= e.target.sets;
  const guide = GUIDES[ex.name], cue = CUES[ex.name];
  const prevTop = prev ? Math.max(0, ...prev.filter((x) => x.type !== 'w').map((x) => x.w)) : 0;
  const big = canWarm(ex);
  const wPend = warmPending(wo, e);
  const group = e.group ? wo.entries.filter((x) => x.group === e.group) : [];
  let setup = '';
  if (usesDb(ex)) {
    const opt = nearest(dbOpts(), Number(d.w));
    const n = dbCount(ex);
    const workOpt = d.type === 'w' ? nearest(dbOpts(), workWeight(wo, e)) : null;
    setup = `<div class="setup">${dumbbellSvg(opt, 64, n)}<p><b>${d.type === 'w' ? '웜업 ' : ''}${n === 2 ? `양손 각각 ${opt.w}kg` : `한 개 ${opt.w}kg`}</b> · 한쪽에 ${sideText(opt)}${n === 2 ? ', 두 개 똑같이' : ''}${opt.w !== Number(d.w) ? ` <span class="warn">(${opt.w}kg로 맞춰짐)</span>` : ''}${workOpt && workOpt.w !== opt.w ? `<br><span class="muted small">웜업 끝나면 본세트 ${workOpt.w}kg: ${changeText(opt, workOpt)}</span>` : ''}</p></div>`;
  } else if (BARBELL.has(ex.name)) {
    const pl = plates(Number(d.w), s.settings.bar);
    if (pl) setup = `<p class="setup">원판 한쪽: ${pl.length ? pl.join(' + ') : '빈 봉'}</p>`;
  }
  const stepper = (key, label, suffix, mode) => `<div class="stepper"><button data-act="step" ${k} data-k="${key}" data-d="-1" aria-label="${label} 줄이기">−</button>
      <div class="num"><input inputmode="decimal" data-input="draft" ${k} data-k="${key}" value="${d[key]}" aria-label="${label}"><span>${suffix}</span></div>
      <button data-act="step" ${k} data-k="${key}" data-d="1" data-mode="${mode}" aria-label="${label} 늘리기">+</button></div>`;
  return `<section class="card ex ${isDone ? 'complete' : ''} ${e.group ? 'ss' : ''}" id="entry-${i}">
    ${e.group ? `<p class="eyebrow ss-tag">슈퍼세트 ${group.indexOf(e) + 1}/${group.length}</p>` : ''}
    <div class="row"><h3><button class="exname" data-act="exInfoOpen" data-ex="${e.exerciseId}" data-i="${i}" aria-label="${esc(ex.name)} 상세">${esc(ex.name)} <span class="exi-i" aria-hidden="true">i</span></button></h3><span class="tools">
      ${i < wo.entries.length - 1 ? `<button class="icon ${e.group && e.group === wo.entries[i + 1].group ? 'on' : ''}" data-act="toggleSuperset" data-i="${i}" aria-label="다음 종목과 슈퍼세트"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></button>` : ''}
      ${i > 0 ? `<button class="icon" data-act="moveEntry" data-i="${i}" data-d="-1" aria-label="위로">↑</button>` : ''}
      ${i < wo.entries.length - 1 ? `<button class="icon" data-act="moveEntry" data-i="${i}" data-d="1" aria-label="아래로">↓</button>` : ''}
      <button class="icon ${swapI === i ? 'on' : ''}" data-act="swapOpen" data-i="${i}" aria-label="종목 바꾸기"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg></button>
      <button class="icon" data-act="rmEntry" data-i="${i}" aria-label="종목 빼기">✕</button></span></div>
    ${targetTags(ex)}
    ${benchLine(s.settings, ex.name, esc)}
    ${swapI === i ? swapList(wo, e, i) : ''}
    <p class="muted small">${e.target ? `목표 ${big && (wPend || e.sets.some((x) => x.type === 'w')) ? '웜업 1 + ' : ''}${fmtTarget(ex, e.target)}${countNote(ex) ? ` · <b class="cnt">${countNote(ex)}</b>` : ''}` : ''}${prev ? `${e.target ? ' · ' : ''}지난번 ${prev.map((x) => `${x.type === 'w' ? 'W' : ''}${fmtSet(ex, x, true)}`).join(', ')}` : ''}</p>
    ${e.target ? setProgress(e.target.sets, done, wPend ? 'next' : big && e.sets.some((x) => x.type === 'w') ? 'on' : '') : ''}
    ${!isDone ? exStage(ex) : ''}
    ${aiFor(e.exerciseId)?.why ? `<p class="note">🤖 ${aiWho(aiPlan())}${esc(aiFor(e.exerciseId).why)}${aiFor(e.exerciseId).fixed ? ' <small class="muted">(너무 튀는 값은 앱 규칙으로 바꿈)</small>' : ''}</p>` : ''}
    ${ex.note ? `<p class="note">${esc(ex.note)}</p>` : ''}
    ${notes.length ? `<button class="notechip" data-act="noteOpen" ${k}><span class="row"><b>📝 메모 ${notes.length}개</b><span class="muted small">최근 ${fmtDate(notes[0].date)} ›</span></span>${prevNote ? `<span class="np">${esc(prevNote.note)}</span>${prevNote.reply ? `<span class="np ans"><b>답변</b> ${esc(prevNote.reply)}</span>` : ''}` : ''}</button>` : ''}
    ${!e.sets.length && stuck.has(e.exerciseId) ? `<div class="tip">최근 3번 기록이 제자리야. 오늘은 자세·가동범위에 집중하거나 <button class="link" data-act="swapOpen" data-i="${i}">비슷한 종목으로 바꿔봐</button></div>` : ''}
    ${guide || cue ? `<details class="guide"><summary>${cue ? '자세·자극 팁' : '자세 팁'}</summary>${cue ? `<p class="cue"><b>자극 포인트</b> ${esc(cue[0])}</p><p class="cue warn"><b>흔한 실수</b> ${esc(cue[1])}</p>` : ''}${guide ? `<ul>${guide.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}<a href="${videoLink(ex.name)}" target="_blank" rel="noopener">▶ 영상으로 보기</a></details>` : ''}
    ${e.sets.length ? `<ol class="sets">${e.sets.map((x, j) => `<li><button class="set-edit" data-act="setEditOpen" data-i="${i}" data-j="${j}" aria-label="${j + 1}세트 고치기">${x.type !== 'n' ? `<b class="tag t-${x.type}">${SET_TYPES[x.type]}</b> ` : ''}${fmtSet(ex, x)}${x.rpe ? ` <span class="muted">@${x.rpe}</span>` : ''}${x.pr ? ' <b class="tag t-pr">PR</b>' : ''}</button>
      <button class="icon" data-act="rmSet" data-i="${i}" data-j="${j}" aria-label="세트 삭제">✕</button></li>`).join('')}</ol>` : ''}
    ${!prev?.length && !e.sets.length ? (() => { const hs = historyStart(s, ex); return hs ? `<div class="tip">시작 ${hs.w}kg 추천 · ${esc(hs.text)}</div>` : ''; })() : ''}
    ${prog ? `<div class="tip">${esc(prog.reason)}${prog.w ? ` → <button class="link" data-act="useProg" ${k} data-k="w" data-v="${prog.w}">${prog.w}kg로</button>` : ''}${prog.r && ex.kind !== 'w' ? ` → <button class="link" data-act="useProg" ${k} data-k="r" data-v="${prog.r}">${prog.r}${ex.kind === 't' ? '초' : '회'}로</button>` : ''}${prog.r && ex.kind === 'w' ? ` → <button class="link" data-act="useProg" ${k} data-k="r" data-v="${prog.r}">${prog.r}회로</button>` : ''}${prog.harder ? `<br>또는 다음 단계 <button class="link" data-act="swapHarder" data-i="${i}">${esc(prog.harder)}</button>` : ''}</div>` : ''}
    ${wPend ? `<div class="tip">웜업 1세트 먼저: 본 무게 ${workWeight(wo, e)}kg의 절반쯤으로 8회 가볍게 <span class="muted small">(목표 세트·통계엔 안 들어가)</span> <button class="link" data-act="skipWarm" ${k}>건너뛰기</button></div>` : ''}
    <div class="input ${ex.kind}">
      ${ex.kind === 'w' ? stepper('w', '무게', unit(), 'w') : ''}
      ${stepper('r', ex.kind === 't' ? '시간' : '횟수', ex.kind === 't' ? '초' : '회', ex.kind)}
    </div>
    <p class="live" data-ex="${e.exerciseId}">${liveText(wo, e, ex, d)}</p>
    ${setup}
    <div class="opts rpe-row">
      <button class="chip t-${d.type}" data-act="cycleType" ${k}>${SET_TYPES[d.type]}</button>
      ${rpeChips(d.rpe, 'rpePick', k)}
    </div>
    ${ex.kind === 't'
      ? `<div class="row2"><button data-act="addSet" data-i="${i}">✓ 기록만</button><button class="primary" data-act="runTimed" data-i="${i}">${d.r}초 시작</button></div>`
      : `<button class="primary add" data-act="addSet" data-i="${i}">✓ 세트 완료</button>`}
    <textarea class="exnote grow" data-change="entryNote" data-i="${i}" placeholder="이 종목 메모 (어깨 아팠음, 무게 가벼웠음…)" aria-label="${esc(ex.name)} 메모">${esc(e.note ?? '')}</textarea>
  </section>`;
}

// 세트 입력 중 한 줄: 추정 1RM + 이번 종목 볼륨이 지난번 대비 몇 kg (무게형 본세트만)
function liveText(wo, e, ex, d) {
  const w = Number(d.w), r = Number(d.r);
  if (ex.kind !== 'w' || d.type === 'w' || !(w > 0) || !(r > 0)) return '';
  const vd = volumeDelta([...working(e.sets), { w, r }], lastSets(store.state, e.exerciseId, wo.id));
  const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n).toLocaleString();
  return `추정 1RM <b>${Math.round(e1rm(w, r) * 10) / 10}${unit()}</b>${vd ? ` · 볼륨 지난번보다 <b class="${vd.diff > 0 ? 'up' : vd.diff < 0 ? 'down' : ''}">${sign(vd.diff)}${unit()}</b>` : ''}`;
}
function liveUpdate(exId) {
  const wo = active(), e = wo?.entries.find((x) => x.exerciseId === exId), el = [...document.querySelectorAll('.live')].find((x) => x.dataset.ex === exId);
  if (e && el && draft[exId]) el.innerHTML = liveText(wo, e, exById(exId) ?? { kind: 'w' }, draft[exId]);
}

// 시작 전 요약: 총 예상 볼륨(계획 무게×횟수×세트)·종목 수·부위 태그·오늘 쓸 근육 앞뒤 그림
function preSummary(wo) {
  if (!wo.entries.length) return '';
  const items = wo.entries.map((e) => { const ex = exById(e.exerciseId), p = plannedSet(wo.id, e); return { kind: ex?.kind, w: p.w, r: p.r, sets: e.target?.sets ?? 0, part: ex?.part }; });
  const sum = planSummary(items);
  const parts = [...new Set(items.map((x) => x.part).filter(Boolean))];
  const prim = new Set(), sec = new Set();
  for (const e of wo.entries) { const m = musclesOf(exById(e.exerciseId)); (m?.[0] ?? []).forEach((x) => prim.add(x)); (m?.[1] ?? []).forEach((x) => sec.add(x)); }
  prim.forEach((x) => sec.delete(x));
  const stat = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  return `<section class="card presum"><div class="presum-top"><div class="stats3 presum-stats">${sum.showVolume ? stat(sum.volume.toLocaleString(), `예상 볼륨 ${unit()}`) : ''}${stat(sum.exercises, '종목')}${sum.sets ? stat(sum.sets, '세트') : ''}</div>
    ${prim.size || sec.size ? muscleMap([...prim], [...sec]) : ''}</div>
    <div class="tgt">${parts.map((p) => `<span class="main" style="--c:${PART_COLOR[p] ?? '#8b95a1'}"><i></i>${esc(p)}</span>`).join('')}</div></section>`;
}

// ---------- 하단 고정 바: 세트 완료 큰 버튼 / 휴식 타이머, 다른 탭에서는 진행 중 운동 미니바 ----------
const workN = (x) => x.sets.filter((y) => y.type !== 'w').length;
// 바가 기록할 종목: 한 종목씩 보기면 보이는 종목, 전체 보기면 마지막으로 만진 종목(다 했으면 처음 덜 한 종목)
function curIndex(wo) {
  const n = wo.entries.length;
  if (!n) return -1;
  if (focus.on) return Math.min(focus.i, n - 1);
  const open = (e) => !(e.target && workN(e) >= e.target.sets);
  const c = wo.entries.findIndex((e) => e.exerciseId === curEx);
  if (c >= 0 && open(wo.entries[c])) return c;
  const f = wo.entries.findIndex(open);
  return f >= 0 ? f : n - 1;
}
function barMode(wo) {
  if (!wo || wo.orig || document.body.dataset.route !== 'today' || pickerOpen() || document.querySelector('.warmup .dock')) return null; // 워밍업·쿨다운 하단 버튼이 자리 차지
  if (timer.end && timer.mode === 'rest') return 'rest';
  if (timer.end || (warm.id === wo.id && warm.i >= 0)) return null; // 운동 타이머·워밍업 도는 중엔 숨김
  const i = curIndex(wo), ex = i >= 0 && exById(wo.entries[i].exerciseId);
  return ex && ex.kind !== 't' ? 'next' : null; // 시간형은 버튼 숨김 (종목 카드의 시작 버튼 사용)
}
function barUpdate(wo, left) {
  const bar = document.getElementById('wobar'), mini = document.getElementById('minibar');
  const mode = barMode(wo);
  if (bar.dataset.mode !== (mode ?? '')) {
    bar.dataset.mode = mode ?? '';
    bar.innerHTML = mode === 'rest'
      ? '<i></i><div class="wb-time"><span>휴식</span><b>0:00</b></div><button data-act="timerAdd" data-d="-10" aria-label="10초 줄이기">−10</button><button data-act="timerAdd" data-d="10" aria-label="10초 늘리기">+10</button><button class="skip" data-act="timerSkip">건너뛰기</button>'
      : mode === 'next' ? '<button class="primary wb-next" data-act="barLog"><b>세트 완료</b><small></small></button>' : '';
  }
  bar.hidden = !mode;
  if (mode === 'rest') {
    bar.querySelector('span').textContent = timer.label;
    bar.querySelector('b').textContent = clock(Math.ceil(left));
    bar.querySelector('i').style.width = `${(left / timer.total) * 100}%`;
  } else if (mode === 'next') {
    const e = wo.entries[curIndex(wo)], ex = exById(e.exerciseId), d = draftFor(wo, e);
    bar.querySelector('small').textContent = `${ex.name} · ${d.type === 'w' ? '웜업 ' : ''}${fmtSet(ex, d)}`;
  }
  const started = wo && !wo.orig && (!wo.pending || wo.timed) && document.body.dataset.route !== 'today';
  mini.hidden = !started;
  if (started) {
    const e = wo.entries[curIndex(wo)];
    mini.querySelector('b').textContent = clock((Date.now() - new Date(wo.date)) / 1000);
    mini.querySelector('.mb-n').textContent = e ? exName(e.exerciseId) : '';
  }
  const top = document.getElementById('wotop');
  const ci = mode ? curIndex(wo) : -1, cex = ci >= 0 && exById(wo.entries[ci].exerciseId);
  top.hidden = !cex;
  if (cex) {
    const e = wo.entries[ci], d = draftFor(wo, e), ws = e.sets.filter((y) => y.type !== 'w').length;
    top.querySelector('small').textContent = `${cex.name}${e.target ? ` · ${Math.min(ws + 1, e.target.sets)}/${e.target.sets}세트` : ''}`;
    top.querySelector('b').textContent = `${d.type === 'w' ? '웜업 ' : ''}${fmtSet(cex, d)}`;
  }
  top.classList.toggle('pop', !!cex && Date.now() < popUntil);
  document.body.classList.toggle('top-on', !top.hidden);
  document.body.classList.toggle('bar-on', !!mode);
  document.body.classList.toggle('mini-on', started);
  return mode;
}

// 운동 전 워밍업(동적 스트레칭): 오늘 종목 패턴대로. 했는지만 wo.warmup에 남기고 세트·통계엔 안 넣음
const warmPlan = (wo) => warmupPlan(wo.entries.map((e) => exById(e.exerciseId)?.pattern).filter(Boolean), store.state.settings.equipment, daySeed(wo.date));
function warmupCard(wo) {
  if (wo.orig || wo.routineId === 'mini' || wo.warmup === 'skip') return '';
  if (wo.warmup === 'done') return '<p class="woleft ok">워밍업 했어 ✓</p>';
  if (wo.entries.some((e) => e.sets.length)) return ''; // 바로 본운동 시작했으면 안 띄움
  const plan = warmPlan(wo), cur = warm.id === wo.id ? warm.i : -1;
  const band = store.state.settings.equipment.includes('밴드') ? '' : ' <button class="link" data-act="warmBand">고무 밴드(풀업 밴드) 있으면 밴드 동작으로</button>';
  if (cur < 0) {
    return `<section class="card warmup"><div class="row"><b>워밍업 <span class="muted small">약 ${Math.round(warmupSecs(plan) / 60)}분</span></b><span class="muted small">하면 덜 다치고 첫 세트부터 힘 잘 들어가</span></div>
    <ol class="wu-list">${plan.map((m) => `<li><div class="row"><span>${esc(m.name)}</span><span class="muted small">${m.secs}초</span></div><small>${esc(m.how)}</small></li>`).join('')}</ol>
    <p class="muted small">반동 주며 움직이는 스트레칭만. 오래 늘리고 버티는 건 운동 끝나고 해.${band}</p>
    <div class="row2 dock"><button class="ghost" data-act="warmSkip">건너뛰기</button><button class="primary" data-act="warmStart">워밍업 시작</button></div></section>`;
  }
  const dots = `<span class="wu-dots">${plan.map((_, j) => `<i class="${warm.fin || j < cur ? 'ok' : j === cur ? 'cur' : ''}"></i>`).join('')}</span>`;
  if (warm.fin) {
    return `<section class="card warmup"><div class="row"><b>워밍업 끝 ✓</b>${dots}</div>
    <p class="small">몸 다 풀었어. 이제 본운동 ㄱㄱ</p>
    <div class="row2 dock"><button data-act="warmPrev">‹ 마지막 동작 다시</button><button class="primary" data-act="warmDone">본운동 시작</button></div></section>`;
  }
  const m = plan[cur], left = warmLeft(m);
  const go = warm.end ? ['일시정지', 'pause'] : warm.left != null && warm.left < m.secs ? ['계속', 'go'] : ['시작', 'go'];
  return `<section class="card warmup"><div class="row"><b>워밍업 <span class="muted small">${cur + 1}/${plan.length}</span></b>${dots}</div>
    <div class="wu-stage">${moveSvg(m.id)}<span class="wu-phase"></span></div>
    <div class="row wu-head"><b>${esc(m.name)}</b><b class="wu-clock">${clock(Math.ceil(left))}</b></div>
    <div class="wu-bar"><i style="width:${(left / m.secs) * 100}%"></i></div>
    <p class="small">${esc(m.how)}</p>
    ${m.tip ? `<p class="small muted">주의: ${esc(m.tip)}</p>` : ''}
    ${warm.end || go[0] === '계속' ? '' : '<p class="small muted">그림 보고 동작 익힌 다음 시작 눌러. 시간 끝나도 다음 동작은 시작 눌러야 넘어가.</p>'}
    <div class="wu-ctrl dock"><button data-act="warmPrev" ${cur === 0 ? 'disabled' : ''}>‹ 이전</button><button class="primary" data-act="warmGo" data-v="${go[1]}">${go[0]}</button><button data-act="warmNext">다음 ›</button></div>
    <p class="muted small"><button class="link" data-act="warmDone">워밍업 그만하고 본운동</button></p></section>`;
}
// 워밍업 동작 남은 초 (시작 전이면 전체)
const warmLeft = (m) => (warm.end ? Math.max(0, (warm.end - Date.now()) / 1000) : warm.left ?? m.secs);
function warmMove(i) {
  const plan = warmPlan(active());
  Object.assign(warm, { end: 0, left: null, fin: i >= plan.length, i: Math.max(0, Math.min(i, plan.length - 1)) });
  render();
}
function warmTick() {
  const wo = active();
  if (!warm.end || !wo || warm.id !== wo.id) return;
  const plan = warmPlan(wo), m = plan[warm.i], left = warmLeft(m);
  if (left > 0) {
    const c = document.querySelector('.wu-clock'), bar = document.querySelector('.wu-bar i');
    if (c) c.textContent = clock(Math.ceil(left));
    if (bar) bar.style.width = `${(left / m.secs) * 100}%`;
    return;
  }
  navigator.vibrate?.([300, 150, 300]);
  beep();
  notify(`${m.name} 끝`);
  const next = plan[warm.i + 1];
  toast(next ? `다음: ${next.name}. 준비되면 시작 눌러` : '워밍업 끝, 이제 본운동 ㄱㄱ');
  warmMove(warm.i + 1);
}
// 운동 뒤 쿨다운(정적 스트레칭): 그날 쓴 종목 패턴대로. 했는지만 wo.cooldown에 남기고 운동 시간·세트엔 안 넣음
const coolPlan = (wo) => cooldownPlan(wo.entries.filter((e) => e.sets.length).map((e) => exById(e.exerciseId)?.pattern).filter(Boolean));
const coolLeft = (m) => (cool.end ? Math.max(0, (cool.end - Date.now()) / 1000) : cool.left ?? m.secs);
function coolCard(wo) {
  if (wo.cooldown === 'skip' || wo.cooldown === 'done') return wo.cooldown === 'done' ? '<p class="woleft ok">쿨다운 했어 ✓</p>' : '';
  const plan = coolPlan(wo), cur = cool.id === wo.id ? cool.i : -1;
  if (cur < 0) {
    return `<section class="card warmup"><div class="row"><b>쿨다운 <span class="muted small">약 ${Math.round(warmupSecs(plan) / 60)}분</span></b><span class="muted small">오늘 쓴 근육 늘려서 뭉침·근육통 줄이기</span></div>
    <ol class="wu-list">${plan.map((m) => `<li><div class="row"><span>${esc(m.name)}</span><span class="muted small">${m.secs}초</span></div><small>${esc(m.how)}</small></li>`).join('')}</ol>
    <p class="muted small">반동 없이 천천히 늘리고 버티는 스트레칭. 아프기 직전까지만.</p>
    <div class="row2 dock"><button class="ghost" data-act="coolSkip">괜찮아</button><button class="primary" data-act="coolStart">쿨다운 시작</button></div></section>`;
  }
  const dots = `<span class="wu-dots">${plan.map((_, j) => `<i class="${cool.fin || j < cur ? 'ok' : j === cur ? 'cur' : ''}"></i>`).join('')}</span>`;
  if (cool.fin) {
    return `<section class="card warmup"><div class="row"><b>쿨다운 끝 ✓</b>${dots}</div>
    <p class="small">수고했어. 물 마시고 단백질 챙기자</p>
    <div class="row2 dock"><button data-act="coolPrev">‹ 마지막 동작 다시</button><button class="primary" data-act="coolDone">마치기</button></div></section>`;
  }
  const m = plan[cur], left = coolLeft(m);
  const go = cool.end ? ['일시정지', 'pause'] : cool.left != null && cool.left < m.secs ? ['계속', 'go'] : ['시작', 'go'];
  return `<section class="card warmup"><div class="row"><b>쿨다운 <span class="muted small">${cur + 1}/${plan.length}</span></b>${dots}</div>
    <div class="row wu-head"><b>${esc(m.name)}</b><b class="cool-clock">${clock(Math.ceil(left))}</b></div>
    <div class="wu-bar"><i class="cool-bar" style="width:${(left / m.secs) * 100}%"></i></div>
    <p class="small">${esc(m.how)}</p>
    ${m.tip ? `<p class="small muted">팁: ${esc(m.tip)}</p>` : ''}
    <div class="wu-ctrl dock"><button data-act="coolPrev" ${cur === 0 ? 'disabled' : ''}>‹ 이전</button><button class="primary" data-act="coolGo" data-v="${go[1]}">${go[0]}</button><button data-act="coolNext">다음 ›</button></div>
    <p class="muted small"><button class="link" data-act="coolDone">쿨다운 그만하기</button></p></section>`;
}
function coolMove(i) {
  const wo = store.state.workouts.find((w) => w.id === cool.id), plan = coolPlan(wo);
  Object.assign(cool, { end: 0, left: null, fin: i >= plan.length, i: Math.max(0, Math.min(i, plan.length - 1)) });
  render();
}
function coolTick() {
  if (!cool.end || cool.id !== summaryId) return;
  const wo = store.state.workouts.find((w) => w.id === cool.id);
  if (!wo) return;
  const plan = coolPlan(wo), m = plan[cool.i], left = coolLeft(m);
  if (left > 0) {
    const c = document.querySelector('.cool-clock'), bar = document.querySelector('.cool-bar');
    if (c) c.textContent = clock(Math.ceil(left));
    if (bar) bar.style.width = `${(left / m.secs) * 100}%`;
    return;
  }
  navigator.vibrate?.([300, 150, 300]);
  beep();
  const next = plan[cool.i + 1];
  toast(next ? `다음: ${next.name}. 준비되면 시작 눌러` : '쿨다운 끝, 수고했어');
  coolMove(cool.i + 1);
}
// 종목 카드 그림: 근육 선화(있으면, 사용자: 스틱맨보다 선화) 아니면 스틱맨 + 쓰는 근육 지도
function exStage(ex) {
  const name = ex.name, art = hasArt(name), mus = musclesOf(ex);
  if (!art && !hasExAnim(name)) return '';
  return `<div class="ex-stage${art ? ' show-art' : ''}" data-anim="${esc(name)}">
    <div class="ex-fig">${art ? artHtml(name, mus) : exSvg(name)}</div>
    ${mus ? muscleMap(...mus) : ''}<span class="ex-phase"></span></div>`;
}

// 동작 그림 움직이기 (워밍업 카드·종목 카드 그림이 화면에 있는 동안만, 화면 밖 그림은 건너뜀)
let animOn = false;
const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
function animate() {
  if (animOn) return;
  animOn = true;
  const t0 = performance.now();
  const step = (now) => {
    const t = (now - t0) / 1000, wu = document.querySelector('.wu-stage svg'), ex = document.querySelectorAll('.ex-stage');
    if (!wu && !ex.length) { animOn = false; return; }
    const plan = wu && active() && warmPlan(active()), f = plan?.[warm.i] && moveFrame(plan[warm.i].id, t);
    if (f) { wu.innerHTML = f.svg; wu.nextElementSibling.textContent = f.label; }
    for (const el of ex) {
      if (!onScreen(el)) continue;
      const n = el.dataset.anim, g = exFrame(n, t);
      if (el.classList.contains('show-art')) el.querySelector('.ex-art').style.setProperty('--p', exPhase(n, t).toFixed(2));
      else if (g) el.querySelector('svg.stick').innerHTML = g.svg;
      if (g) el.lastElementChild.textContent = g.label;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// 시작 전: 원래 루틴대로 할지, 시간 없으면 20·10분 짧은 버전으로 할지
// 시작 전 시간 선택: 실제 예상 시간이 그 분에 맞도록 오늘 종목·세트를 구성. 5·30분은 큰 종목 위주+짧은 휴식, 준비·쿨다운은 따로(5분은 웜업 세트도 생략)
function planFor(v, r) {
  const st = store.state;
  if (v === '5' || v === '30') {
    const m = Number(v), q = quickPlan(r.items, st.exercises, m), opt = { prep: false, warm: m !== 5 };
    return { items: fitToMinutes(st, q.items, m, { fixedRest: q.rest, minSets: 1, maxSets: 3, ...opt }), fixedRest: q.rest, opt };
  }
  const m = v === '90' ? 90 : 60;
  return { items: fitToMinutes(st, todayItems(r), m), fixedRest: null, opt: {} };
}
const srcRoutine = (wo) => store.state.routines.find((r) => r.id === wo.routineId);
function planChooser(wo) {
  const r = srcRoutine(wo);
  if (!r || r.items.length < 3) return '<p class="muted small">첫 세트를 체크하면 그때부터 시간을 재.</p>';
  const opts = ['5', '30', 'full', '90'].map((v) => { const p = planFor(v, r); return [v, `${v === 'full' ? 60 : v}분`, routineLoad(store.state, { items: p.items }, store.state.settings.rest, p.fixedRest, p.opt).minutes, `${p.items.length}종목·${p.items.reduce((n, i) => n + i.sets, 0)}세트`]; });
  const cur = String(wo.plan ?? 'full');
  return `<section class="card plan"><p class="small">오늘 시간 얼마나 돼? <span class="muted">첫 세트 체크하면 그때부터 시간 잼</span></p>
    <div class="plan-opts">${opts.map(([v, l, t, n]) => `<button class="${cur === v ? 'on' : ''}" data-act="setPlan" data-v="${v}"><b>${l}</b><span class="small muted">실제 약 ${t}분</span><span class="small muted">${n}</span></button>`).join('')}</div>
    ${cur === '5' || cur === '30' ? '<p class="small muted">준비운동·쿨다운은 따로야. 큰 종목 위주에 휴식 짧게. 그래도 오늘 출석은 그대로 인정.</p>' : ''}</section>`;
}

// 쉬었다 돌아온 램프 위치: 시작 비율이 90%에 닿으면 사라짐
function rampCard() {
  const s = store.state;
  if (!s.pastHist) return '';
  const r = rampInfo(s);
  if (r.done) return '';
  return `<section class="card ramp"><div class="row"><div><span class="small muted">복귀 램프</span><p class="hero">${r.weeks}<small>/${r.total}주</small></p></div><div class="ramp-r"><span class="small muted">시작 비율</span><b>${Math.round(r.factor * 100)}%</b></div></div>
    ${bar((r.weeks / r.total) * 100)}<p class="small muted">과거 기록 무게의 ${Math.round(r.factor * 100)}%에서 시작. 앱에서 운동한 주마다 +7%, 최대 90%</p></section>`;
}

function workoutView(wo) {
  const n = wo.entries.length;
  stuckIds = new Set(plateaus(store.state).map((x) => x.ex.id));
  if (focus.wid !== wo.id) { // 앱 재시작 등으로 처음 보는 운동: 하던 종목(안 끝난 첫 종목)으로
    focus.wid = wo.id;
    const k = wo.entries.findIndex((e) => e.target && e.sets.filter((x) => x.type !== 'w').length < e.target.sets);
    if (k > 0) focus.i = k;
  }
  focus.i = Math.min(focus.i, Math.max(0, n - 1));
  const cards = focus.on && n
    ? `<div class="focusnav"><button data-act="focusGo" data-d="-1" ${focus.i === 0 ? 'disabled' : ''} aria-label="이전 종목"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>
        <span>${wo.entries.map((e, i) => `<i class="${i === focus.i ? 'cur' : ''} ${e.target && e.sets.filter((x) => x.type !== 'w').length >= e.target.sets ? 'ok' : ''}"></i>`).join('')}</span>
        <button data-act="focusGo" data-d="1" ${focus.i >= n - 1 ? 'disabled' : ''} aria-label="다음 종목"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button></div>`
    : wo.entries.map((e, i) => entryCard(wo, e, i)).join('');
  const one = focus.on && n ? entryCard(wo, wo.entries[focus.i], focus.i) : '';
  const live = focus.on && n && !wo.pending && !wo.orig; // 진행 중 한 종목씩: 넘기기 막대를 맨 위로
  const title = wo.orig ? '기록 수정' : wo.pending ? '오늘 운동' : '운동 중';
  return `<div class="row"><div><p class="eyebrow">${fmtDate(wo.date)}</p><h1 class="hello">${title}</h1></div>${wo.orig ? '' : `<span class="pill" id="elapsed">${wo.pending && !wo.timed ? '시작 전' : ''}</span>`}</div>
    ${live ? cards : ''}
    ${wo.pending && !wo.orig ? preSummary(wo) : ''}
    ${(() => { const r = !wo.orig && srcRoutine(wo); return r && !inMode(store.state, r) && !untouched(wo) ? `<section class="card"><p class="small">${store.state.settings.gymHome ? '헬스장' : '홈트'} 모드로 바뀌었어. 남은 종목을 새 루틴으로 바꿀까?</p><p class="muted small">한 세트라도 한 종목은 그대로 둬</p><button class="big primary" data-act="swapToMode">새 루틴으로 바꾸기</button></section>` : ''; })()}
    ${live ? '' : rampCard()}
    ${warmupCard(wo)}
    ${wo.pending ? planChooser(wo) : ''}
    <div class="row2 modebar"><button class="chip ${focus.on ? '' : 'on'}" data-act="setFocus" data-v="0">전체 보기</button><button class="chip ${focus.on ? 'on' : ''}" data-act="setFocus" data-v="1">한 종목씩</button></div>
    ${setupGuide(wo)}
    ${workoutLeft(wo)}
    ${live ? '' : cards}${one}
    <button class="big ghost" data-act="addEntry">+ 종목 추가</button>
    <textarea class="grow" data-change="woNote" placeholder="오늘 전체 메모 (컨디션, 잠, 식사…)">${esc(wo.note)}</textarea>
    ${wo.pending
    ? '<button class="big ghost" data-act="discard">닫기</button>'
    : `<button class="big tint" data-act="finish">운동 끝내기</button>
    <button class="big danger" data-act="discard">${wo.orig ? '수정 취소' : '이번 운동 버리기'}</button>
    ${wo.orig ? '<button class="link danger-link" data-act="rmEdited">이 기록 삭제</button>' : ''}`}`;
}

export function todayView() {
  const wo = active();
  return wo ? workoutView(wo) : home();
}

// ---------- 타이머 (매초 화면 일부만 갱신) ----------
// 화면이 꺼졌거나 다른 앱에 있을 때 타이머가 끝나면 알림으로 알려줌 (처음 한 번 권한 요청)
function notify(text) {
  if (document.visibilityState !== 'hidden' || window.Notification?.permission !== 'granted') return;
  navigator.serviceWorker?.ready.then((r) => r.showNotification('핏로그', { body: text, tag: 'timer', renotify: true, vibrate: [300, 150, 300], icon: 'icon-180.png' })).catch(() => {});
}

function startTimer(secs, mode, label, onDone) {
  if (isNative()) askPermission(); // 알림 권한을 안 받았으면 앱 밖에서 휴식 알람이 조용히 사라짐 (매일 알림을 안 켠 사람은 한 번도 못 물어봤음)
  if (window.Notification?.permission === 'default') Notification.requestPermission().catch(() => {});
  Object.assign(timer, { end: Date.now() + secs * 1000, total: secs, mode, label, onDone });
  tick();
}

function tick() {
  const wo = active();
  const el = document.getElementById('elapsed');
  if (wo && el && (!wo.pending || wo.timed)) el.textContent = `${clock((Date.now() - new Date(wo.date)) / 1000)}`;
  warmTick();
  coolTick();
  const box = document.getElementById('timer');
  const left = (timer.end - Date.now()) / 1000;
  if (timer.end && left <= 0) {
    const done = timer.onDone;
    timer.end = 0;
    popUntil = Date.now() + 6000;
    navigator.vibrate?.([300, 150, 300]);
    beep();
    notify(done ? `${timer.label} 끝` : '휴식 끝, 다음 세트 ㄱㄱ');
    if (done) done(); else toast('휴식 끝, 다음 세트 ㄱㄱ');
  }
  const mode = barUpdate(wo, left);
  const showOld = !!timer.end && mode !== 'rest'; // 하단 바가 휴식을 보여주면 옛 타이머 박스는 숨김
  box.hidden = !showOld;
  document.body.classList.toggle('timer-on', showOld);
  box.className = timer.mode;
  if (timer.end) {
    box.querySelector('span').textContent = timer.label;
    box.querySelector('b').textContent = clock(Math.ceil(left));
    box.querySelector('i').style.width = `${(left / timer.total) * 100}%`;
  }
}
setInterval(tick, 500);
// 앱(APK)에서 화면을 벗어나거나 꺼지면 휴식 끝을 폰 알림으로 예약, 돌아오면 취소
// 휴식·운동 타이머뿐 아니라 워밍업·쿨다운 동작 타이머 중 가장 먼저 끝나는 것 하나를 예약
function nextAlarm() {
  const c = [];
  if (timer.end > Date.now()) c.push([timer.end, timer.mode === 'work' ? `${timer.label} 끝` : '휴식 끝, 다음 세트 ㄱㄱ']);
  const wo = active();
  if (warm.end > Date.now() && wo && warm.id === wo.id) c.push([warm.end, `${warmPlan(wo)[warm.i]?.name ?? '워밍업'} 끝`]);
  if (cool.end > Date.now() && cool.id) { const w = store.state.workouts.find((x) => x.id === cool.id); if (w) c.push([cool.end, `${coolPlan(w)[cool.i]?.name ?? '쿨다운'} 끝`]); }
  return c.sort((a, b) => a[0] - b[0])[0];
}
document.addEventListener('visibilitychange', () => {
  if (!isNative()) return;
  const a = document.visibilityState === 'hidden' && nextAlarm();
  if (a) scheduleRest((a[0] - Date.now()) / 1000, a[1]);
  else cancelRest();
});

async function syncWakeLock() {
  const want = !!active() && (!active().pending || warm.i >= 0) && store.state.settings.wakeLock && document.visibilityState === 'visible';
  try {
    if (want && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}
document.addEventListener('visibilitychange', syncWakeLock);
export const afterRender = () => { tick(); syncWakeLock(); if (document.querySelector('.wu-stage, .ex-stage')) animate(); };

// 종목 메모 시트: #main 밖(#sheet)에 그려서 세트 기록·타이머로 화면이 다시 그려져도 안 닫히고 키보드도 안 튕김
let sheetEx = null;
function openNoteSheet(exId) {
  const wo = active(), e = wo?.entries.find((x) => x.exerciseId === exId);
  if (!e) return;
  sheetEx = exId;
  const ex = exById(exId) ?? { name: '(삭제된 종목)', kind: 'w' };
  const notes = exerciseNotes(store.state, exId, wo.id, 10);
  const box = document.getElementById('sheet');
  box.innerHTML = `<button class="sheet-bg" data-act="noteClose" aria-label="닫기"></button>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetT">
      <div class="row"><h3 id="sheetT">${esc(ex.name)} 메모</h3><button class="icon" data-act="noteClose" aria-label="닫기">✕</button></div>
      <ol class="notelist">${notes.map((n) => `<li><div class="row"><b>${fmtDate(n.date)}</b><span class="muted small">${n.skipped ? '안 함' : n.sets.map((x) => fmtSet(ex, x, true)).join(', ')}</span></div><p>${esc(n.note)}</p>${n.reply ? `<p class="ans"><b>답변</b> ${esc(n.reply)}</p>` : ''}</li>`).join('')}</ol>
      <label class="small muted" for="sheetNote">오늘 메모</label>
      <textarea id="sheetNote" class="grow" placeholder="오늘 느낌 (어깨 아팠음, 무게 가벼웠음…)">${esc(e.note ?? '')}</textarea>
      <button class="primary" data-act="noteSave">저장</button>
    </div>`;
  box.hidden = false;
  document.body.classList.add('sheet-on');
}
// 끝낸 세트 고치기 시트: 같은 #sheet 자리 사용. 숫자는 운동 화면처럼 −/+ (직접 입력도 됨)
let sheetSet = null;
const sheetStepper = (id, label, suffix, v) => `<div class="stepper"><button data-act="sheetStep" data-id="${id}" data-d="-1" aria-label="${label} 줄이기">−</button>
  <div class="num"><input id="${id}" inputmode="decimal" value="${v}" aria-label="${label}"><span>${suffix}</span></div>
  <button data-act="sheetStep" data-id="${id}" data-d="1" aria-label="${label} 늘리기">+</button></div>`;
function openSetSheet(i, j) {
  const e = active()?.entries[i], x = e?.sets[j];
  if (!x) return;
  sheetSet = { i, j };
  const ex = exById(e.exerciseId) ?? { name: '(삭제된 종목)', kind: 'w' };
  const box = document.getElementById('sheet');
  box.innerHTML = `<button class="sheet-bg" data-act="noteClose" aria-label="닫기"></button>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetT">
      <div class="row"><h3 id="sheetT">${esc(ex.name)} ${j + 1}세트 고치기</h3><button class="icon" data-act="noteClose" aria-label="닫기">✕</button></div>
      <div class="input ${ex.kind}">
        ${ex.kind === 'w' ? sheetStepper('seW', '무게', unit(), x.w) : ''}
        ${sheetStepper('seR', ex.kind === 't' ? '시간' : '횟수', ex.kind === 't' ? '초' : '회', x.r)}
      </div>
      <input type="hidden" id="seRpe" value="${x.rpe ?? ''}">
      ${rpeChips(x.rpe, 'sheetRpe')}
      <button class="primary" data-act="setEditSave">저장</button>
    </div>`;
  box.hidden = false;
  document.body.classList.add('sheet-on');
}
function closeNoteSheet() {
  const box = document.getElementById('sheet');
  if (box.hidden) return;
  sheetEx = null; sheetSet = null; box.hidden = true; box.innerHTML = '';
  document.body.classList.remove('sheet-on');
}
window.addEventListener('hashchange', closeNoteSheet);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeNoteSheet(); });

const clearDrafts = () => { for (const k in draft) delete draft[k]; for (const k in workW) delete workW[k]; };
// 본세트 무게를 직접 바꾸면 기억 (워밍업 세트 입력 중엔 제외)
const noteWork = (ex, k) => { if (k === 'w' && draft[ex].type !== 'w') workW[ex] = Number(draft[ex].w) || 0; };

function logSet(i, override = {}) {
  const wo = active();
  const e = wo.entries[i];
  const ex = exById(e.exerciseId);
  const d = draft[e.exerciseId];
  const set = { w: Number(d.w) || 0, r: Number(d.r), type: d.type, ...override };
  if (!(set.r > 0)) return toast('횟수를 넣어줘');
  if (usesDb(ex)) set.w = nearest(dbOpts(), set.w).w;
  if (d.rpe) set.rpe = Number(d.rpe);
  const pr = checkPR(store.state, e.exerciseId, wo, set);
  if (pr) { set.pr = true; toast(`새 기록 · ${exName(e.exerciseId)} ${pr}`); navigator.vibrate?.(80); }
  if (wo.pending) { delete wo.pending; if (!wo.timed) wo.date = new Date().toISOString(); } // 첫 세트 = 운동 시작 (워밍업을 했으면 워밍업 시작부터 잼)
  e.sets.push(set);
  delete draft[e.exerciseId];
  const secs = wo.orig ? 0 : wo.rest || restFor(ex, store.state.settings.rest); // 짧은 버전이면 그 휴식이 우선, 지난 기록 고칠 땐 휴식 없음
  const routineDone = !wo.orig && set.type !== 'w' && wo.entries.some((x) => x.target) && setsLeft(wo) === 0; // 마지막 세트까지 다 함
  const allDone = e.target && e.sets.filter((x) => x.type !== 'w').length >= e.target.sets;
  // 슈퍼세트: 묶음 안에 아직 덜 한 종목이 있으면 쉬지 않고 바로 다음 종목
  let nextI = -1;
  if (e.group && set.type !== 'w') {
    const members = wo.entries.map((x, j) => [x, j]).filter(([x]) => x.group === e.group);
    const behind = members.find(([x, j]) => j > i && workN(x) < workN(e)) ?? members.find(([x]) => workN(x) < workN(e));
    if (behind) nextI = behind[1];
  }
  const lower = !wo.orig && e.target ? dropAdvice(ex, set, e.target.reps, store.state.settings) : null;
  if (lower != null) { // 횟수가 많이 모자랐으면 다음 세트 무게를 한 단계 낮춰둠
    const d2 = draftFor(wo, e); d2.w = lower;
    toast(`횟수가 많이 모자랐어. 다음 세트는 ${lower}kg로 낮춰뒀어`);
  }
  curEx = nextI >= 0 ? wo.entries[nextI].exerciseId : e.exerciseId;
  if (routineDone) {
    timer.end = 0; tick(); // 쉴 필요 없음: 타이머 대신 끝내기 안내
    toast('오늘 운동 다 끝냈어! 운동 끝내기 눌러');
    navigator.vibrate?.([200, 100, 200]);
  } else if (nextI >= 0) {
    toast(`→ 바로 ${exName(wo.entries[nextI].exerciseId)}`);
    if (focus.on) focus.i = nextI;
  } else {
    if (set.type === 'w' && secs > 0) startTimer(Math.min(secs, 60), 'rest', '웜업 끝 · 본세트까지', null);
    else if (secs > 0) startTimer(secs, 'rest', allDone ? '다음 종목까지' : '휴식', null);
    if (focus.on && allDone) {
      const nxt = wo.entries.findIndex((x, j) => j > i && !(x.target && workN(x) >= x.target.sets));
      if (nxt >= 0) focus.i = nxt;
    }
  }
  commit();
  if (routineDone) { window.scrollTo(0, 0); return; }
  if (nextI >= 0 && !focus.on) document.getElementById(`entry-${nextI}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// 종목 바꾸기: 본세트 기록 전이면 그 자리에서 교체, 이미 했으면 원래 종목은 남기고 바로 뒤에 새 종목 (남은 세트 수만큼)
function swapEntry(i, id) {
  const wo = active(), e = wo.entries[i];
  const doneN = e.sets.filter((x) => x.type !== 'w').length;
  swapI = -1;
  // 기록 방식이 바뀌면(횟수 ↔ 초) 목표도 맞춰줌
  const reps = (r) => { const a = exById(e.exerciseId)?.kind === 't', b = exById(id)?.kind === 't'; return a === b ? r : b ? 30 : 10; };
  if (!doneN) {
    delete draft[e.exerciseId];
    Object.assign(e, { exerciseId: id, sets: [], ...(e.target ? { target: { ...e.target, reps: reps(e.target.reps) } } : {}) });
  } else {
    const left = e.target ? Math.max(1, e.target.sets - doneN) : null;
    if (e.target) e.target.sets = doneN;
    wo.entries.splice(i + 1, 0, { exerciseId: id, sets: [], ...(left ? { target: { sets: left, reps: reps(e.target.reps) } } : {}) });
    if (focus.on) focus.i = i + 1;
  }
  toast(`${exName(id)}로 바꿈`);
  commit();
}

export const workoutActions = {
  toggleGym() {
    const s = store.state, st = s.settings;
    setGym(st, !st.gymHome);
    if (st.gymHome && !buildGymRoutines(s)) { setGym(st, false); return toast('헬스장 장비로 만들 수 있는 루틴이 없어'); }
    const rec = recommendToday(s), wo = active(), msg = st.gymHome ? '헬스장 모드 켰어' : '홈트 장비로 돌아왔어';
    if (untouched(wo) && rec.routine) { // 아직 시작 전이면 바로 새 루틴으로 교체
      const before = wo.entries.map((e) => exName(e.exerciseId));
      wo.routineId = rec.routine.id; wo.entries = entriesFor(wo.id, rec.routine);
      const add = wo.entries.map((e) => exName(e.exerciseId)).filter((n) => !before.includes(n));
      toast(`${msg}. 오늘 운동 바뀜: ${add.slice(0, 3).join(', ') || '같은 종목'}${add.length > 3 ? ` 외 ${add.length - 3}` : ''}`);
    } else {
      const names = rec.routine ? todayItems(rec.routine).map((i) => exName(i.exerciseId)) : [];
      toast(`${msg}. 오늘 운동: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` 외 ${names.length - 3}` : ''}`);
    }
    commit();
  },
  swapToMode() { // 이미 시작한 운동: 한 세트라도 한 종목은 두고 나머지만 새 루틴으로
    const s = store.state, wo = active(), rec = recommendToday(s);
    if (!wo || !rec.routine) return;
    const keep = wo.entries.filter((e) => e.sets.length), have = new Set(keep.map((e) => e.exerciseId));
    wo.routineId = rec.routine.id;
    wo.entries = [...keep, ...entriesFor(wo.id, rec.routine).filter((e) => !have.has(e.exerciseId))];
    focus.i = 0; toast('새 루틴으로 바꿨어'); commit();
  },
  noteOpen({ ex }) { openNoteSheet(ex); },
  exInfoOpen({ ex, i }) { const wo = active(); openExInfo(ex, (id) => swapEntry(Number(i), id), '교체', wo.entries.map((x) => x.exerciseId)); },
  noteClose() { closeNoteSheet(); },
  setEditOpen({ i, j }) { openSetSheet(Number(i), Number(j)); },
  setEditSave() {
    const wo = active(), at = sheetSet;
    if (!wo || !at) return closeNoteSheet();
    const val = (id) => document.getElementById(id)?.value.trim().replace(',', '.');
    const x = wo.entries[at.i]?.sets[at.j], ex = exById(wo.entries[at.i]?.exerciseId);
    let w = val('seW') ?? x?.w;
    if (ex && usesDb(ex) && document.getElementById('seW')) w = nearest(dbOpts(), Number(w)).w;
    if (!editSet(store.state, wo, at.i, at.j, { w, r: val('seR'), rpe: val('seRpe') })) return toast('횟수를 넣어줘');
    closeNoteSheet();
    toast('세트 고쳤어');
    commit();
  },
  noteSave() {
    const e = active()?.entries.find((x) => x.exerciseId === sheetEx), v = document.getElementById('sheetNote').value.trim();
    closeNoteSheet();
    if (!e) return;
    if (v) e.note = v; else delete e.note;
    toast(v ? '메모 저장했어' : '오늘 메모 지웠어');
    commit();
  },
  startEmpty() { startWorkout(null); },
  goInterval() { go('#interval'); },
  goRoutines() { go('#routines'); },
  goReport() { reportUi.offset = 1; go('#stats'); },
  startRoutine({ id }) { startWorkout(store.state.routines.find((r) => r.id === id)); },
  startMini() {
    // 맨몸 5분: 스쿼트·푸시업·플랭크 2바퀴. 끝내면 그날 출석으로 쳐서 연속 일수 유지
    const id = (n) => store.state.exercises.find((e) => e.name === n)?.id;
    const items = [['맨몸 스쿼트', 2, 15], ['푸시업', 2, 10], ['플랭크', 2, 30]].filter(([n]) => id(n)).map(([n, sets, reps]) => ({ exerciseId: id(n), sets, reps }));
    startWorkout({ id: 'mini', name: '5분 미니', items });
  },
  startRec({ ids }) { startWorkout(null, ids.split(',').filter(Boolean)); },
  volGoal() {
    const c = volumeChallenge(store.state);
    const v = prompt(`이번 달 목표 볼륨(${unit()}). 비우면 지난달 105%로 돌아가`, c?.target ?? '');
    if (v === null) return;
    const n = Math.round(Number(v));
    if (v.trim() === '') delete store.state.settings.volGoal;
    else if (n > 0) store.state.settings.volGoal = { month: c?.key ?? todayKey().slice(0, 7), target: n };
    else return toast('숫자로 넣어줘');
    commit();
  },
  closeSummary() { summaryId = null; render(); },
  step({ ex, k, d }) {
    const cur = draft[ex];
    const x = exById(ex);
    const dir = Number(d);
    if (k === 'w' && usesDb(x)) cur.w = stepWeight(dbOpts(), Number(cur.w), dir);
    else {
      const delta = k === 'w' ? store.state.settings.step : x?.kind === 't' ? 5 : 1;
      cur[k] = Math.max(0, Math.round((Number(cur[k]) + dir * delta) * 100) / 100);
    }
    noteWork(ex, k);
    curEx = ex;
    render();
  },
  draft({ ex, k }, el) { draft[ex][k] = el.value; noteWork(ex, k); curEx = ex; liveUpdate(ex); },
  rpePick({ ex, v }) { draft[ex].rpe = String(draft[ex].rpe) === v ? '' : v; render(); },
  sheetRpe({ v }) { // 시트는 다시 안 그리고 버튼·값만 바꿈
    const inp = document.getElementById('seRpe');
    if (!inp) return;
    inp.value = inp.value === v ? '' : v;
    document.querySelectorAll('#sheet .rpe .chip').forEach((b) => b.classList.toggle('on', b.dataset.v === inp.value));
  },
  sheetStep({ id, d }) {
    const inp = document.getElementById(id), e = sheetSet && active()?.entries[sheetSet.i], ex = e && exById(e.exerciseId);
    if (!inp || !ex) return;
    const cur = Number(String(inp.value).replace(',', '.')) || 0, dir = Number(d);
    if (id === 'seW' && usesDb(ex)) inp.value = stepWeight(dbOpts(), cur, dir);
    else inp.value = Math.max(0, Math.round((cur + dir * (id === 'seW' ? store.state.settings.step : ex.kind === 't' ? 5 : 1)) * 100) / 100);
  },
  cycleType({ ex }) {
    const keys = Object.keys(SET_TYPES);
    draft[ex].type = keys[(keys.indexOf(draft[ex].type) + 1) % keys.length];
    render();
  },
  useProg({ ex, k, v }) {
    if (k === 'w' && draft[ex].type === 'w') { workW[ex] = Number(v); delete draft[ex]; return render(); } // 웜업 중이면 본 무게만 바꾸고 웜업 무게 다시 계산
    draft[ex][k] = Number(v); noteWork(ex, k); render();
  },
  skipWarm({ ex }) {
    const wo = active(), e = wo.entries.find((x) => x.exerciseId === ex);
    Object.assign(draft[ex], { w: workWeight(wo, e), r: plannedSet(wo.id, e).r, type: 'n' }); render();
  },
  swapHarder({ i }) {
    const e = active().entries[i];
    const h = store.state.exercises.find((x) => x.name === exById(e.exerciseId)?.harder);
    if (!h) return toast('그 종목을 못 찾았어');
    delete draft[e.exerciseId];
    e.exerciseId = h.id;
    toast(`${h.name}로 바꿈`);
    commit();
  },
  addSet({ i }) { logSet(Number(i)); },
  barLog() {
    const wo = active(), i = wo ? curIndex(wo) : -1, e = wo?.entries[i];
    if (!e || exById(e.exerciseId)?.kind === 't') return;
    draftFor(wo, e);
    logSet(i);
  },
  backToWorkout() { go('#today'); },
  setPlan({ v }) {
    const wo = active(), r = srcRoutine(wo);
    if (!wo.pending || !r) return;
    clearDrafts();
    const p = planFor(v, r);
    wo.entries = entriesFor(wo.id, r, p.items);
    if (v === 'full') delete wo.plan; else wo.plan = Number(v);
    if (p.fixedRest) wo.rest = p.fixedRest; else delete wo.rest;
    focus.i = 0; swapI = -1;
    commit();
  },
  swapOpen({ i }) { swapI = swapI === Number(i) ? -1 : Number(i); render(); },
  swapTo({ i, id }) { swapEntry(Number(i), id); },
  swapPick({ i }) { const wo = active(); openPicker((id) => swapEntry(Number(i), id), wo.entries.map((x) => x.exerciseId)); },
  deloadStart() {
    const st = store.state.settings, now = new Date();
    st.deloadAt = now.toISOString(); st.deloadUntil = new Date(+now + 7 * 864e5).toISOString();
    toast('이번 주는 세트 반만. 다음 주에 다시 올리자'); commit();
  },
  deloadLater() { store.state.settings.deloadSnooze = new Date(Date.now() + 7 * 864e5).toISOString(); commit(); },
  deloadEnd() { store.state.settings.deloadUntil = new Date().toISOString(); commit(); },
  toggleSuperset({ i }) {
    const es = active().entries, a = es[Number(i)], b = es[Number(i) + 1];
    if (a.group && a.group === b.group) {
      b.group = null;
      if (!es.some((x) => x !== a && x.group === a.group)) a.group = null;
    } else {
      const g = a.group || uid();
      a.group = g; b.group = g;
      toast('슈퍼세트로 묶음: 번갈아 하고 휴식은 묶음 끝나고');
    }
    commit();
  },
  setFocus({ v }) { focus.on = v === '1'; render(); window.scrollTo(0, 0); },
  focusGo({ d }) { focus.i += Number(d); render(); window.scrollTo(0, 0); },
  runTimed({ i }) {
    const e = active().entries[i];
    const secs = Number(draft[e.exerciseId].r);
    if (!(secs > 0)) return;
    startTimer(secs, 'work', exName(e.exerciseId), () => { toast('끝, 기록했어'); logSet(Number(i), { r: secs }); });
  },
  timerAdd({ d }) { if (timer.end) { timer.end += Number(d) * 1000; timer.total += Number(d); tick(); } },
  warmStart() { const wo = active(); if (wo.pending && !wo.timed) { wo.timed = true; wo.date = new Date().toISOString(); } warm.id = wo.id; warmMove(0); document.querySelector('.warmup')?.scrollIntoView({ block: 'start' }); },
  warmGo({ v }) { if (isNative()) askPermission();
    const m = warmPlan(active())[warm.i];
    if (v === 'pause') Object.assign(warm, { left: warmLeft(m), end: 0 });
    else { if (window.Notification?.permission === 'default') Notification.requestPermission().catch(() => {}); Object.assign(warm, { end: Date.now() + warmLeft(m) * 1000, left: null }); }
    render();
  },
  warmPrev() { warmMove(warm.fin ? warm.i : warm.i - 1); },
  warmNext() { warmMove(warm.i + 1); },
  warmDone() { Object.assign(warm, { i: -1, end: 0, left: null, fin: false }); active().warmup = 'done'; commit(); window.scrollTo(0, 0); },
  coolStart() { cool.id = summaryId; coolMove(0); },
  coolGo({ v }) { if (isNative()) askPermission();
    const wo = store.state.workouts.find((w) => w.id === cool.id), m = coolPlan(wo)[cool.i];
    if (v === 'pause') Object.assign(cool, { left: coolLeft(m), end: 0 });
    else Object.assign(cool, { end: Date.now() + coolLeft(m) * 1000, left: null });
    render();
  },
  coolPrev() { coolMove(cool.fin ? cool.i : cool.i - 1); },
  coolNext() { coolMove(cool.i + 1); },
  coolDone() { const wo = store.state.workouts.find((w) => w.id === cool.id); Object.assign(cool, { id: null, i: -1, end: 0, left: null, fin: false }); if (wo) wo.cooldown = 'done'; commit(); },
  coolSkip() { const wo = store.state.workouts.find((w) => w.id === summaryId); if (wo) wo.cooldown = 'skip'; commit(); },
  warmBand() { store.state.settings.equipment.push('밴드'); toast('장비에 고무 밴드 추가했어'); commit(); },
  warmSkip() { active().warmup = 'skip'; commit(); },
  timerSkip() {
    const done = timer.mode === 'work' ? timer.onDone : null;
    const left = Math.round(timer.total - (timer.end - Date.now()) / 1000);
    timer.end = 0;
    tick();
    // 운동 타이머를 중간에 멈추면 실제로 버틴 시간만큼 기록
    if (done && left > 0) { const i = active().entries.findIndex((e) => exName(e.exerciseId) === timer.label); if (i >= 0) logSet(i, { r: left }); }
  },
  rmSet({ i, j }) { active().entries[i].sets.splice(j, 1); commit(); },
  rmEntry({ i }) {
    const e = active().entries[i];
    if (e.sets.length && !confirm(`${exName(e.exerciseId)} 기록 ${e.sets.length}세트를 지울까?`)) return;
    active().entries.splice(i, 1); commit();
  },
  moveEntry({ i, d }) {
    const es = active().entries, a = Number(i), b = a + Number(d);
    if (b < 0 || b >= es.length) return;
    [es[a], es[b]] = [es[b], es[a]];
    // 옮겨서 떨어진 슈퍼세트는 풀기 (바로 옆에 같은 묶음이 있어야 유지)
    es.forEach((x, j) => { if (x.group && es[j - 1]?.group !== x.group && es[j + 1]?.group !== x.group) x.group = null; });
    if (focus.on && focus.i === a) focus.i = b;
    commit();
  },
  addEntry() {
    const wo = active();
    openPicker((id) => { wo.entries.push({ exerciseId: id, sets: [] }); commit(); }, wo.entries.map((e) => e.exerciseId));
  },
  woNote(_, el) { active().note = el.value; commit(); },
  benchHole({ name }, el) { const m = (store.state.settings.benchHole ??= {}), v = Math.round(Number(el.value)); if (v > 0 && v < 100) m[name] = v; else delete m[name]; commit(); },
  entryNote({ i }, el) { const e = active().entries[i], v = el.value.trim(); if (v) e.note = v; else delete e.note; commit(); },
  finish() {
    const s = store.state;
    const wo = active();
    const left = wo.orig ? 0 : setsLeft(wo);
    if (left && wo.entries.some((e) => e.sets.length) && !confirm(`아직 ${left}세트 남았어. 운동 끝낼까?`)) return;
    if (!wo.entries.some((e) => e.sets.length)) {
      if (!confirm(wo.orig ? '세트를 다 지웠어. 이 기록을 삭제할까?' : '기록한 세트가 없어. 이 운동을 지울까?')) return;
      s.workouts = s.workouts.filter((w) => w !== wo);
    } else if (wo.orig) { // 지난 기록 고치기: 완료 카드·쿨다운·내일 계획 요청 없이 저장만 하고 기록 탭으로
      finishWorkout(wo);
      timer.end = 0; clearDrafts(); toast('기록 고쳤어'); go('#history'); commit();
      return;
    } else {
      finishWorkout(wo);
      summaryId = wo.id;
      planRequest(s);
    }
    timer.end = 0;
    clearDrafts();
    commit();
    window.scrollTo(0, 0);
  },
  // 실수로 끝냈을 때: 빠진 종목 되살려서 운동 중으로
  resume({ id }) {
    if (active()) return toast('진행 중인 운동이 있어');
    const wo = store.state.workouts.find((w) => w.id === id);
    if (!wo) return;
    resumeWorkout(wo);
    summaryId = null;
    focus.i = Math.max(0, wo.entries.findIndex((e) => e.target && e.sets.filter((x) => x.type !== 'w').length < e.target.sets));
    commit();
    window.scrollTo(0, 0);
  },
  rmEdited() { if (removeWorkout(active())) { timer.end = 0; clearDrafts(); go('#history'); } },
  discard() {
    const wo = active();
    if (wo.orig) {
      // 지난 기록 수정 중: 지우지 말고 수정 전으로 되돌림
      if (!confirm('수정한 내용을 버리고 원래 기록으로 되돌릴까?')) return;
      Object.assign(wo, wo.orig, { finished: true });
      delete wo.orig;
    } else {
      if (!wo.pending && !confirm('이번 운동 기록을 버릴까?')) return;
      store.state.workouts = store.state.workouts.filter((w) => w !== wo);
    }
    timer.end = 0;
    clearDrafts();
    commit();
  },
};
