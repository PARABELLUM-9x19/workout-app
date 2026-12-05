import { UNIT, WEIGHT_STEP, DEFAULT_SET } from './config.js';
import { load, save, uid } from './db.js';
import { lastSets, exerciseHistory, weeklySummary, workoutVolume } from './stats.js';
import { toJSON, parseBackup, toCSV } from './backup.js';

let state = load();
const $main = document.getElementById('main');
const draft = {}; // 종목별 입력 중인 값 { [exerciseId]: { w, r } }
let statsExercise = null;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const exName = (id) => state.exercises.find((e) => e.id === id)?.name ?? '(삭제된 종목)';
const active = () => state.workouts.find((w) => !w.finished);
const fmtDate = (iso) => new Date(iso).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', weekday: 'short' });
const commit = () => { save(state); render(); };

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

// 입력 기본값: 이번 세션 마지막 세트 > 지난 세션 첫 세트 > 기본값
function draftFor(entry) {
  if (!draft[entry.exerciseId]) {
    const prev = entry.sets.at(-1) ?? lastSets(state, entry.exerciseId)?.[0] ?? DEFAULT_SET;
    draft[entry.exerciseId] = { w: prev.w, r: prev.r };
  }
  return draft[entry.exerciseId];
}

// ---------- 화면 ----------
const views = {
  today() {
    const wo = active();
    if (!wo) {
      return `<h2>운동 시작</h2>
        <button class="big primary" data-act="start">빈 운동 시작</button>
        ${state.routines.map((r) => `<button class="big" data-act="start" data-id="${r.id}">${esc(r.name)}</button>`).join('')}
        ${state.routines.length ? '' : '<p class="muted">루틴 탭에서 루틴을 만들면 여기서 바로 시작할 수 있어.</p>'}`;
    }
    const entries = wo.entries.map((e, i) => {
      const d = draftFor(e);
      const prev = lastSets(state, e.exerciseId);
      return `<section class="card">
        <div class="row"><h3>${esc(exName(e.exerciseId))}</h3><button class="icon" data-act="rmEntry" data-i="${i}" aria-label="종목 빼기">✕</button></div>
        ${prev ? `<p class="muted">지난번: ${prev.map((s) => `${s.w}×${s.r}`).join(', ')}</p>` : ''}
        <ol class="sets">${e.sets.map((s, j) => `<li>${s.w}${UNIT} × ${s.r}<button class="icon" data-act="rmSet" data-i="${i}" data-j="${j}" aria-label="세트 삭제">✕</button></li>`).join('')}</ol>
        <div class="input">
          <div class="stepper"><button data-act="step" data-ex="${e.exerciseId}" data-k="w" data-d="-${WEIGHT_STEP}">−</button>
            <input inputmode="decimal" data-ex="${e.exerciseId}" data-k="w" value="${d.w}"><span>${UNIT}</span>
            <button data-act="step" data-ex="${e.exerciseId}" data-k="w" data-d="${WEIGHT_STEP}">+</button></div>
          <div class="stepper"><button data-act="step" data-ex="${e.exerciseId}" data-k="r" data-d="-1">−</button>
            <input inputmode="numeric" data-ex="${e.exerciseId}" data-k="r" value="${d.r}"><span>회</span>
            <button data-act="step" data-ex="${e.exerciseId}" data-k="r" data-d="1">+</button></div>
          <button class="primary add" data-act="addSet" data-i="${i}">✓ 세트</button>
        </div>
      </section>`;
    }).join('');
    const used = new Set(wo.entries.map((e) => e.exerciseId));
    return `<h2>${fmtDate(wo.date)} 운동 중</h2>${entries}
      <select data-act="addEntry"><option value="">+ 종목 추가</option>
        ${state.exercises.filter((x) => !used.has(x.id)).map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}
      </select>
      <button class="big primary" data-act="finish">운동 끝내기</button>
      <button class="big danger" data-act="discard">이번 운동 버리기</button>`;
  },

  history() {
    const list = state.workouts.filter((w) => w.finished).sort((a, b) => b.date.localeCompare(a.date));
    if (!list.length) return '<h2>기록</h2><p class="muted">아직 끝낸 운동이 없어.</p>';
    return `<h2>기록</h2>${list.map((wo) => `<section class="card">
      <div class="row"><h3>${fmtDate(wo.date)}</h3><button class="icon" data-act="rmWorkout" data-id="${wo.id}" aria-label="기록 삭제">✕</button></div>
      ${wo.entries.map((e) => `<p>${esc(exName(e.exerciseId))} <span class="muted">${e.sets.map((s) => `${s.w}×${s.r}`).join(', ')}</span></p>`).join('')}
      <p class="muted">볼륨 ${workoutVolume(wo).toLocaleString()}${UNIT}</p></section>`).join('')}`;
  },

  routines() {
    return `<h2>루틴</h2>
      ${state.routines.map((r) => `<section class="card"><div class="row"><h3>${esc(r.name)}</h3>
        <button class="icon" data-act="rmRoutine" data-id="${r.id}" aria-label="루틴 삭제">✕</button></div>
        <p class="muted">${r.exerciseIds.map((id) => esc(exName(id))).join(' · ')}</p></section>`).join('')}
      <form class="card" data-form="routine"><h3>새 루틴</h3>
        <input name="name" placeholder="예: 상체 A" required>
        <div class="checks">${state.exercises.map((x) => `<label><input type="checkbox" name="ex" value="${x.id}">${esc(x.name)}</label>`).join('')}</div>
        <button class="primary">루틴 저장</button></form>
      <form class="card" data-form="exercise"><h3>종목 추가</h3>
        <input name="name" placeholder="종목 이름" required><input name="cat" placeholder="부위 (선택)">
        <button>추가</button></form>`;
  },

  stats() {
    const weeks = weeklySummary(state);
    const withData = state.exercises.filter((x) => exerciseHistory(state, x.id).length);
    if (!statsExercise || !withData.some((x) => x.id === statsExercise)) statsExercise = withData[0]?.id ?? null;
    const hist = statsExercise ? exerciseHistory(state, statsExercise) : [];
    return `<h2>통계</h2>
      <section class="card"><h3>주간 요약</h3><table>
        <tr><th>주 시작</th><th>운동</th><th>볼륨</th></tr>
        ${weeks.map((w, i) => `<tr><td>${i === 0 ? '이번 주' : w.start.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}</td><td>${w.count}회</td><td>${w.volume.toLocaleString()}${UNIT}</td></tr>`).join('')}
      </table></section>
      ${withData.length ? `<section class="card"><h3>종목별 추이</h3>
        <select data-act="statsEx">${withData.map((x) => `<option value="${x.id}" ${x.id === statsExercise ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        ${chart(hist.map((h) => h.e1rm))}
        <p class="muted">선: 추정 1RM (Epley). 최고 ${Math.max(...hist.map((h) => h.e1rm))}${UNIT}</p>
        <table><tr><th>날짜</th><th>탑세트</th><th>추정1RM</th></tr>
        ${hist.slice().reverse().slice(0, 10).map((h) => `<tr><td>${fmtDate(h.date)}</td><td>${h.top.w}×${h.top.r}</td><td>${h.e1rm}</td></tr>`).join('')}</table>
      </section>` : '<p class="muted">운동을 끝내면 종목별 추이가 여기 나와.</p>'}`;
  },

  settings() {
    const days = state.lastBackup ? Math.floor((Date.now() - new Date(state.lastBackup)) / 864e5) : null;
    return `<h2>백업</h2>
      <section class="card">
        <p>데이터는 이 기기 브라우저에만 저장돼. 기기를 바꾸거나 브라우저 데이터를 지우기 전에 백업해 둬.</p>
        <p class="${days === null || days > 7 ? 'warn' : 'muted'}">마지막 백업: ${days === null ? '없음' : `${days}일 전`}</p>
        <button class="big primary" data-act="exportJSON">백업 파일 받기 (JSON)</button>
        <button class="big" data-act="exportCSV">엑셀용 내보내기 (CSV)</button>
        <label class="big filebtn">백업 파일 불러오기<input type="file" accept="application/json,.json" data-act="import" hidden></label>
      </section>`;
  },
};

function chart(values) {
  if (values.length < 2) return '';
  const W = 300, H = 120, P = 8;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${P + (i * (W - 2 * P)) / (values.length - 1)},${H - P - ((v - min) * (H - 2 * P)) / span}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="추정 1RM 추이"><polyline points="${pts}" /></svg>`;
}

// ---------- 동작 ----------
const actions = {
  start({ id }) {
    const r = state.routines.find((x) => x.id === id);
    state.workouts.push({ id: uid(), date: new Date().toISOString(), routineId: id ?? null, finished: false,
      entries: (r?.exerciseIds ?? []).map((exerciseId) => ({ exerciseId, sets: [] })) });
    commit();
  },
  step({ ex, k, d }) {
    const cur = draft[ex];
    cur[k] = Math.max(0, Math.round((Number(cur[k]) + Number(d)) * 100) / 100);
    render();
  },
  addSet({ i }) {
    const e = active().entries[i];
    const { w, r } = draft[e.exerciseId];
    if (!(Number(r) > 0)) return;
    e.sets.push({ w: Number(w) || 0, r: Number(r) });
    commit();
  },
  rmSet({ i, j }) { active().entries[i].sets.splice(j, 1); commit(); },
  rmEntry({ i }) { active().entries.splice(i, 1); commit(); },
  finish() {
    const wo = active();
    wo.entries = wo.entries.filter((e) => e.sets.length);
    if (wo.entries.length) wo.finished = true;
    else state.workouts = state.workouts.filter((w) => w !== wo);
    for (const k in draft) delete draft[k];
    commit();
  },
  discard() {
    if (!confirm('이번 운동 기록을 버릴까?')) return;
    state.workouts = state.workouts.filter((w) => w.finished);
    for (const k in draft) delete draft[k];
    commit();
  },
  rmWorkout({ id }) {
    if (!confirm('이 기록을 삭제할까?')) return;
    state.workouts = state.workouts.filter((w) => w.id !== id);
    commit();
  },
  rmRoutine({ id }) { state.routines = state.routines.filter((r) => r.id !== id); commit(); },
  exportJSON() {
    state.lastBackup = new Date().toISOString();
    save(state);
    download(`workout-backup-${state.lastBackup.slice(0, 10)}.json`, toJSON(state), 'application/json');
    render();
  },
  exportCSV() { download('workout-sets.csv', '﻿' + toCSV(state), 'text/csv'); },
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('button[data-act]');
  if (el && actions[el.dataset.act]) { ev.preventDefault(); actions[el.dataset.act](el.dataset); }
});

document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset.ex && el.dataset.k) draft[el.dataset.ex][el.dataset.k] = el.value;
});

document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.dataset.act === 'addEntry' && el.value) {
    active().entries.push({ exerciseId: el.value, sets: [] });
    commit();
  } else if (el.dataset.act === 'statsEx') {
    statsExercise = el.value; render();
  } else if (el.dataset.act === 'import' && el.files[0]) {
    try {
      const data = parseBackup(await el.files[0].text());
      if (confirm(`운동 ${data.workouts.length}개짜리 백업이야. 지금 데이터를 이걸로 바꿀까?`)) { state = data; commit(); }
    } catch (e) { alert(`불러오기 실패: ${e.message}`); }
    el.value = '';
  }
});

document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  if (ev.target.dataset.form === 'routine') {
    const ids = f.getAll('ex');
    if (!ids.length) return alert('종목을 하나 이상 골라줘');
    state.routines.push({ id: uid(), name: f.get('name').trim(), exerciseIds: ids });
  } else {
    state.exercises.push({ id: uid(), name: f.get('name').trim(), cat: f.get('cat').trim() });
  }
  commit();
});

// ---------- 탭 ----------
function render() {
  const tab = location.hash.slice(1) || 'today';
  $main.innerHTML = (views[tab] ?? views.today)();
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.hash === `#${tab}`));
}
window.addEventListener('hashchange', render);
render();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
