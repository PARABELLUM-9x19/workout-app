// 오늘 탭: 추천/시작 화면, 운동 중 기록 화면, 휴식·운동 타이머
import { DEFAULT_SET, SET_TYPES, BARBELL, START_WEIGHT } from '../config.js';
import { store, commit, render, esc, exById, exName, active, unit, fmtDate, fmtDur, clock, toast, bar, go, fmtSet, fmtTarget } from '../store.js';
import { uid } from '../db.js';
import { lastSets, checkPR, progression, plates, weeklySummary, weekStreak, workoutVolume, workoutSets } from '../stats.js';
import { dumbbellOptions, nearest, stepWeight, sideText, changeText, dumbbellSvg, plateLegend } from '../dumbbell.js';
import { recommendToday } from '../recommend.js';
import { openPicker } from './picker.js';
import { setupForm } from './setup.js';

const draft = {}; // 종목별 입력 중인 값
const timer = { end: 0, total: 0, mode: 'rest', label: '', onDone: null };
let summaryId = null;
let wakeLock = null;

const RPES = ['', 6, 7, 7.5, 8, 8.5, 9, 9.5, 10];
const sameSet = (a, b) => a && b && a.w === b.w && a.r === b.r && (a.type ?? 'n') === (b.type ?? 'n');
const usesDb = (ex) => ex?.kind === 'w' && ex.needs?.includes('덤벨');
const dbOpts = () => dumbbellOptions(store.state.settings.db);

// 입력 기본값: 지난번과 똑같이 가는 중이면 지난번 다음 세트, 아니면 이번 세션 마지막 세트, 처음이면 목표 횟수
function draftFor(wo, entry) {
  const key = entry.exerciseId;
  if (!draft[key]) {
    const ex = exById(key);
    const prev = lastSets(store.state, key, wo.id) ?? [];
    const n = entry.sets.length;
    const following = entry.sets.every((s, i) => sameSet(s, prev[i]));
    const fallback = { w: ex?.kind === 'w' ? START_WEIGHT[ex.pattern] ?? DEFAULT_SET.w : 0, r: entry.target?.reps ?? (ex?.kind === 't' ? 30 : DEFAULT_SET.r) };
    const base = (following && prev[n]) || entry.sets.at(-1) || prev.at(-1) || fallback;
    let w = base.w;
    if (usesDb(ex)) w = nearest(dbOpts(), w).w;
    draft[key] = { w, r: base.r, type: (following && prev[n]?.type) || 'n', rpe: '' };
  }
  return draft[key];
}

export function startWorkout(routine, exerciseIds = []) {
  const s = store.state;
  const entries = routine
    ? routine.items.map((i) => ({ exerciseId: i.exerciseId, target: { sets: i.sets, reps: i.reps }, sets: [] }))
    : exerciseIds.map((exerciseId) => ({ exerciseId, sets: [] }));
  s.workouts.push({ id: uid(), date: new Date().toISOString(), routineId: routine?.id ?? null, finished: false, note: '', entries });
  summaryId = null;
  go('#today');
  commit();
}

// ---------- 시작 화면 ----------
function home() {
  const s = store.state;
  if (!s.settings.onboarded && !s.workouts.length) {
    return `<h1 class="hello">반가워 👋</h1><p class="muted">가진 장비랑 목표만 알려주면 루틴 짜줄게.</p>
      ${setupForm('시작하기')}<button class="big ghost" data-act="skipSetup">건너뛰고 직접 할게</button>`;
  }
  const sum = summaryId && s.workouts.find((w) => w.id === summaryId);
  const rec = recommendToday(s);
  const [week] = weeklySummary(s, 1);
  const streak = weekStreak(s);
  const recCard = rec.routine
    ? `<p class="big-title">${esc(rec.routine.name)}</p><p class="muted small">${esc(rec.reason)}</p>
       <button class="big primary" data-act="startRoutine" data-id="${rec.routine.id}">시작하기</button>`
    : rec.exerciseIds.length
      ? `<p class="big-title">${rec.parts.join(' + ')}</p><p class="muted small">${rec.exerciseIds.map(exName).map(esc).join(', ')}</p><p class="muted small">${esc(rec.reason)}</p>
       <button class="big primary" data-act="startRec" data-ids="${rec.exerciseIds.join(',')}">이걸로 시작</button>`
      : '<p class="muted">루틴 탭에서 루틴을 만들면 추천해줄게.</p>';
  return `<p class="eyebrow">${fmtDate(new Date().toISOString())}</p><h1 class="hello">오늘도 해보자</h1>
    ${sum ? summaryCard(sum) : ''}
    <section class="card glow"><p class="eyebrow">오늘의 추천</p>${recCard}</section>
    <section class="card">
      <div class="stats3"><div><b>${week.count}</b><span>이번 주 운동</span></div><div><b>${week.sets}</b><span>세트</span></div><div><b>${streak}</b><span>주 연속 🔥</span></div></div>
      <details><summary class="muted small">부위별 회복도 보기</summary>
      ${rec.recovery.map((r) => `<div class="kv"><span>${r.part}</span>${bar(r.pct, r.pct < 80 ? 'low' : '')}<span class="small muted">${r.pct}%</span></div>`).join('')}
      </details></section>
    ${s.routines.length ? `<p class="eyebrow sub">내 루틴</p>${s.routines.map((r) => `<button class="list-btn" data-act="startRoutine" data-id="${r.id}"><span>${esc(r.name)}</span><span class="muted small">${r.items.length}종목 ›</span></button>`).join('')}` : ''}
    <button class="big ghost" data-act="startEmpty">빈 운동 시작</button>`;
}

function summaryCard(wo) {
  const prs = wo.entries.flatMap((e) => e.sets.filter((x) => x.pr).map(() => exName(e.exerciseId)));
  const vol = workoutVolume(wo);
  return `<section class="card done"><div class="row"><p class="eyebrow">운동 완료 🎉</p><button class="icon" data-act="closeSummary" aria-label="닫기">✕</button></div>
    <div class="stats3"><div><b>${fmtDur(new Date(wo.end) - new Date(wo.date))}</b><span>시간</span></div><div><b>${workoutSets(wo)}</b><span>세트</span></div><div><b>${vol ? vol.toLocaleString() : wo.entries.length}</b><span>${vol ? `볼륨 ${unit()}` : '종목'}</span></div></div>
    ${prs.length ? `<p>🏆 기록 갱신 ${prs.length}개 · ${[...new Set(prs)].map(esc).join(', ')}</p>` : ''}</section>`;
}

// ---------- 운동 중 화면 ----------
// 운동 시작 전 덤벨 세팅 안내: 종목별 첫 무게와 앞 종목에서 바꿀 원판
function setupGuide(wo) {
  const opts = dbOpts();
  let prev = null;
  const rows = [];
  for (const e of wo.entries) {
    const ex = exById(e.exerciseId);
    if (!usesDb(ex)) continue;
    const opt = nearest(opts, draftFor(wo, e).w);
    rows.push(`<div class="dbrow"><div class="row small"><span>${esc(ex.name)} <b>${opt.w}kg</b></span><span class="${prev && prev.w !== opt.w ? 'accent' : 'muted'}">${prev ? changeText(prev, opt) : sideText(opt)}</span></div>${dumbbellSvg(opt, 48)}</div>`);
    prev = opt;
  }
  if (!rows.length) return '';
  return `<details class="card" ${wo.entries.some((e) => e.sets.length) ? '' : 'open'}><summary><b>🔧 덤벨 세팅 순서</b> <span class="muted small">한쪽 기준</span></summary>${plateLegend(store.state.settings.db)}${rows.join('')}</details>`;
}

function entryCard(wo, e, i) {
  const s = store.state;
  const ex = exById(e.exerciseId) ?? { name: '(삭제된 종목)', kind: 'w', needs: [] };
  const d = draftFor(wo, e);
  const prev = lastSets(s, e.exerciseId, wo.id);
  const prog = !e.sets.length && progression(s, ex, e.target?.reps, s.settings);
  const k = `data-ex="${e.exerciseId}"`;
  const done = e.sets.filter((x) => x.type !== 'w').length;
  const isDone = e.target && done >= e.target.sets;
  let setup = '';
  if (usesDb(ex)) {
    const opt = nearest(dbOpts(), Number(d.w));
    setup = `<div class="setup">${dumbbellSvg(opt)}<p>🔧 한쪽에 ${sideText(opt)}${opt.w !== Number(d.w) ? ` <span class="warn">(${opt.w}kg로 맞춰짐)</span>` : ''}</p></div>`;
  } else if (BARBELL.has(ex.name)) {
    const pl = plates(Number(d.w), s.settings.bar);
    if (pl) setup = `<p class="setup">원판 한쪽: ${pl.length ? pl.join(' + ') : '빈 봉'}</p>`;
  }
  const stepper = (key, label, suffix, mode) => `<div class="stepper"><button data-act="step" ${k} data-k="${key}" data-d="-1" aria-label="${label} 줄이기">−</button>
      <div class="num"><input inputmode="decimal" data-input="draft" ${k} data-k="${key}" value="${d[key]}" aria-label="${label}"><span>${suffix}</span></div>
      <button data-act="step" ${k} data-k="${key}" data-d="1" data-mode="${mode}" aria-label="${label} 늘리기">+</button></div>`;
  return `<section class="card ex ${isDone ? 'complete' : ''}">
    <div class="row"><h3>${esc(ex.name)}</h3><span class="tools">
      <button class="icon" data-act="moveEntry" data-i="${i}" data-d="-1" aria-label="위로">↑</button>
      <button class="icon" data-act="rmEntry" data-i="${i}" aria-label="종목 빼기">✕</button></span></div>
    <p class="muted small">${e.target ? `목표 ${fmtTarget(ex, e.target)} · <b>${done}/${e.target.sets}</b>` : ''}${prev ? `${e.target ? ' · ' : ''}지난번 ${prev.map((x) => `${x.type === 'w' ? 'W' : ''}${fmtSet(ex, x, true)}`).join(', ')}` : ''}</p>
    ${ex.note ? `<p class="note">📝 ${esc(ex.note)}</p>` : ''}
    ${e.sets.length ? `<ol class="sets">${e.sets.map((x, j) => `<li><span>${x.type !== 'n' ? `<b class="tag t-${x.type}">${SET_TYPES[x.type]}</b> ` : ''}${fmtSet(ex, x)}${x.rpe ? ` <span class="muted">@${x.rpe}</span>` : ''}${x.pr ? ' 🏆' : ''}</span>
      <button class="icon" data-act="rmSet" data-i="${i}" data-j="${j}" aria-label="세트 삭제">✕</button></li>`).join('')}</ol>` : ''}
    ${prog ? `<div class="tip">💡 ${esc(prog.reason)}${prog.w ? ` → <button class="link" data-act="useProg" ${k} data-k="w" data-v="${prog.w}">${prog.w}kg로</button>` : ''}${prog.r && ex.kind !== 'w' ? ` → <button class="link" data-act="useProg" ${k} data-k="r" data-v="${prog.r}">${prog.r}${ex.kind === 't' ? '초' : '회'}로</button>` : ''}${prog.r && ex.kind === 'w' ? ` → <button class="link" data-act="useProg" ${k} data-k="r" data-v="${prog.r}">${prog.r}회로</button>` : ''}${prog.harder ? `<br>또는 다음 단계 <button class="link" data-act="swapHarder" data-i="${i}">${esc(prog.harder)}</button>` : ''}</div>` : ''}
    <div class="input ${ex.kind}">
      ${ex.kind === 'w' ? stepper('w', '무게', unit(), 'w') : ''}
      ${stepper('r', ex.kind === 't' ? '시간' : '횟수', ex.kind === 't' ? '초' : '회', ex.kind)}
    </div>
    ${setup}
    <div class="row2 opts">
      <button class="chip t-${d.type}" data-act="cycleType" ${k}>${SET_TYPES[d.type]} 세트</button>
      <select data-change="draftRpe" ${k} aria-label="RPE">${RPES.map((v) => `<option value="${v}" ${String(v) === String(d.rpe) ? 'selected' : ''}>${v ? `RPE ${v}` : '힘든 정도 -'}</option>`).join('')}</select>
    </div>
    ${ex.kind === 't'
      ? `<div class="row2"><button data-act="addSet" data-i="${i}">✓ 기록만</button><button class="primary" data-act="runTimed" data-i="${i}">▶ ${d.r}초 시작</button></div>`
      : `<button class="primary add" data-act="addSet" data-i="${i}">✓ 세트 완료</button>`}
  </section>`;
}

function workoutView(wo) {
  return `<div class="row"><div><p class="eyebrow">${fmtDate(wo.date)}</p><h1 class="hello">운동 중</h1></div><span class="pill" id="elapsed"></span></div>
    ${setupGuide(wo)}
    ${wo.entries.map((e, i) => entryCard(wo, e, i)).join('')}
    <button class="big ghost" data-act="addEntry">+ 종목 추가</button>
    <textarea data-change="woNote" placeholder="메모 (컨디션, 특이사항)">${esc(wo.note)}</textarea>
    <button class="big primary" data-act="finish">운동 끝내기</button>
    <button class="big danger" data-act="discard">이번 운동 버리기</button>`;
}

export function todayView() {
  const wo = active();
  return wo ? workoutView(wo) : home();
}

// ---------- 타이머 (매초 화면 일부만 갱신) ----------
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; g.gain.value = 0.2; o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.15);
    });
  } catch { /* 소리 못 내도 진동으로 충분 */ }
}

function startTimer(secs, mode, label, onDone) {
  Object.assign(timer, { end: Date.now() + secs * 1000, total: secs, mode, label, onDone });
  tick();
}

function tick() {
  const wo = active();
  const el = document.getElementById('elapsed');
  if (wo && el) el.textContent = `⏱ ${clock((Date.now() - new Date(wo.date)) / 1000)}`;
  const box = document.getElementById('timer');
  const left = (timer.end - Date.now()) / 1000;
  if (timer.end && left <= 0) {
    const done = timer.onDone;
    timer.end = 0;
    navigator.vibrate?.([300, 150, 300]);
    beep();
    if (done) done(); else toast('휴식 끝! 다음 세트 ㄱㄱ');
  }
  box.hidden = !timer.end;
  box.className = timer.mode;
  if (timer.end) {
    box.querySelector('span').textContent = timer.label;
    box.querySelector('b').textContent = clock(Math.ceil(left));
    box.querySelector('i').style.width = `${(left / timer.total) * 100}%`;
  }
}
setInterval(tick, 500);

async function syncWakeLock() {
  const want = !!active() && store.state.settings.wakeLock && document.visibilityState === 'visible';
  try {
    if (want && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}
document.addEventListener('visibilitychange', syncWakeLock);
export const afterRender = () => { tick(); syncWakeLock(); };

const clearDrafts = () => { for (const k in draft) delete draft[k]; };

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
  if (pr) { set.pr = true; toast(`🏆 새 기록! ${exName(e.exerciseId)} ${pr}`); navigator.vibrate?.(80); }
  e.sets.push(set);
  delete draft[e.exerciseId];
  const secs = ex?.rest || store.state.settings.rest;
  const allDone = e.target && e.sets.filter((x) => x.type !== 'w').length >= e.target.sets;
  if (secs > 0) startTimer(secs, 'rest', allDone ? '다음 종목까지' : '휴식', null);
  commit();
}

export const workoutActions = {
  startEmpty() { startWorkout(null); },
  startRoutine({ id }) { startWorkout(store.state.routines.find((r) => r.id === id)); },
  startRec({ ids }) { startWorkout(null, ids.split(',').filter(Boolean)); },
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
    render();
  },
  draft({ ex, k }, el) { draft[ex][k] = el.value; },
  draftRpe({ ex }, el) { draft[ex].rpe = el.value; },
  cycleType({ ex }) {
    const keys = Object.keys(SET_TYPES);
    draft[ex].type = keys[(keys.indexOf(draft[ex].type) + 1) % keys.length];
    render();
  },
  useProg({ ex, k, v }) { draft[ex][k] = Number(v); render(); },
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
  runTimed({ i }) {
    const e = active().entries[i];
    const secs = Number(draft[e.exerciseId].r);
    if (!(secs > 0)) return;
    startTimer(secs, 'work', exName(e.exerciseId), () => { toast('끝! 기록했어'); logSet(Number(i), { r: secs }); });
  },
  timerAdd({ d }) { if (timer.end) { timer.end += Number(d) * 1000; timer.total += Number(d); tick(); } },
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
    if (b < 0) return;
    [es[a], es[b]] = [es[b], es[a]]; commit();
  },
  addEntry() {
    const wo = active();
    openPicker((id) => { wo.entries.push({ exerciseId: id, sets: [] }); commit(); }, wo.entries.map((e) => e.exerciseId));
  },
  woNote(_, el) { active().note = el.value; commit(); },
  finish() {
    const s = store.state;
    const wo = active();
    wo.entries = wo.entries.filter((e) => e.sets.length);
    if (!wo.entries.length) {
      if (!confirm('기록한 세트가 없어. 이 운동을 지울까?')) return;
      s.workouts = s.workouts.filter((w) => w !== wo);
    } else {
      wo.finished = true;
      wo.end ??= new Date().toISOString();
      summaryId = wo.id;
    }
    timer.end = 0;
    clearDrafts();
    commit();
    window.scrollTo(0, 0);
  },
  discard() {
    if (!confirm('이번 운동 기록을 버릴까?')) return;
    store.state.workouts = store.state.workouts.filter((w) => w.finished);
    timer.end = 0;
    clearDrafts();
    commit();
  },
};
