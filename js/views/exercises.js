// 종목 관리: 목록(부위·내 장비 필터), 상세(추이, 최고 기록, 메모, 휴식 시간)
import { PARTS, KINDS } from '../config.js';
import { store, commit, render, esc, exById, unit, fmtDate, lineChart, go, fmtSet } from '../store.js';
import { uid, canDo, equipLabel } from '../db.js';
import { exerciseHistory, bestOf } from '../stats.js';
import { searchNames } from '../ingredients.js';

const f = { part: '', mine: true, q: '' };
const metric = (x) => (x.kind === 'w' ? `추정 1RM ${unit()}` : x.kind === 't' ? '최고 시간(초)' : '최고 횟수');

// 검색해서 고름: 치거나(초성 OK) 부위를 골라야 목록이 뜸
function exList() {
  const eq = store.state.settings.equipment, q = f.q.trim();
  const list = store.state.exercises.filter((x) => (!f.part || x.part === f.part) && (!f.mine || canDo(x, eq)));
  if (!q && !f.part) return `<p class="small muted">${list.length}개 중에서 이름을 쳐서 찾아. 초성도 돼 (예: ㅅㅋㅌ). 부위를 골라도 돼.</p>`;
  const xs = q ? searchNames(list, q).slice(0, 20) : list;
  return xs.map((x) => `<button class="pick" data-act="openEx" data-id="${x.id}">${esc(x.name)}<span class="muted small">${esc(x.part)} · ${esc(equipLabel(x))}${x.note ? ' · 메모' : ''}</span></button>`).join('') || '<p class="small muted">없어. 아래에서 새로 만들 수 있어.</p>';
}
export function exercisesView() {
  return `<div class="row"><h1 class="hello">종목</h1><button class="icon" data-act="goMe" aria-label="닫기">✕</button></div>
    <input type="search" placeholder="종목 검색 (초성 OK)" data-input="exQ" value="${esc(f.q)}" autocomplete="off">
    <div class="chips">${['', ...PARTS].map((v) => `<button class="chip ${f.part === v ? 'on' : ''}" data-act="exFilter" data-v="${v}">${v || '전체'}</button>`).join('')}</div>
    <label class="check"><input type="checkbox" data-change="exMine" ${f.mine ? 'checked' : ''}> 내 장비로 가능한 것만</label>
    <div id="exList">${exList()}</div>
    <form class="card" data-submit="addExercise"><h3>새 종목</h3>
      <input name="name" placeholder="종목 이름" required>
      <div class="row2"><select name="part">${PARTS.map((x) => `<option>${x}</option>`).join('')}</select>
      <select name="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <button class="primary">추가</button></form>`;
}

export function exerciseView(id) {
  const x = exById(id);
  if (!x) return '<p>종목을 못 찾았어.</p>';
  const hist = exerciseHistory(store.state, id);
  const best = bestOf(store.state, id);
  return `<div class="row"><h1 class="hello">${esc(x.name)}</h1><button class="icon" data-act="goExercises" aria-label="닫기">✕</button></div>
    <p class="muted">${esc(x.part)} · ${esc(equipLabel(x))} · ${KINDS[x.kind]}${x.harder ? ` · 다음 단계: ${esc(x.harder)}` : ''}</p>
    ${best.any ? `<section class="card"><div class="stats3">${x.kind === 'w'
      ? `<div><b>${best.w}</b><span>최고 무게</span></div><div><b>${Math.round(best.e1rm * 10) / 10}</b><span>추정 1RM</span></div>`
      : `<div><b>${best.r}</b><span>${x.kind === 't' ? '최고 초' : '최고 횟수'}</span></div>`}<div><b>${hist.length}</b><span>세션</span></div></div></section>` : ''}
    <section class="card"><h3>${metric(x)} 추이</h3>${lineChart(hist.map((h) => ({ t: h.date, v: h.best })), x.kind === 'w' ? unit() : x.kind === 't' ? '초' : '회')}
      <table>${hist.slice(-8).reverse().map((h) => `<tr><td>${fmtDate(h.date)}</td><td>${fmtSet(x, h.top, true)}</td><td>${h.best}</td></tr>`).join('')}</table></section>
    <section class="card"><h3>메모</h3>
      <textarea data-change="exNote" data-id="${id}" placeholder="자세 팁, 주의할 점 등">${esc(x.note)}</textarea>
      <label>휴식 시간(초, 비우면 기본값) <input type="number" inputmode="numeric" min="0" data-change="exRest" data-id="${id}" value="${x.rest ?? ''}"></label>
      <div class="row2"><select data-change="exPart" data-id="${id}">${PARTS.map((p) => `<option ${p === x.part ? 'selected' : ''}>${p}</option>`).join('')}</select>
        <select data-change="exKind" data-id="${id}">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${k === x.kind ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    </section>
    <button class="big danger" data-act="rmExercise" data-id="${id}">종목 삭제</button>`;
}

export const exerciseActions = {
  goMe() { go('#me'); },
  goExercises() { go('#exercises'); },
  openEx({ id }) { go(`#exercise/${id}`); },
  exFilter({ v }) { f.part = v; render(); },
  exMine(_, el) { f.mine = el.checked; render(); },
  exQ(_, el) { f.q = el.value; document.getElementById('exList').innerHTML = exList(); },
  addExercise(_, fd) {
    store.state.exercises.push({ id: uid(), name: fd.get('name').trim(), part: fd.get('part'), needs: [], kind: fd.get('kind'), pattern: null, harder: null, note: '', custom: true });
    commit();
  },
  exNote({ id }, el) { exById(id).note = el.value.trim(); commit(); },
  exRest({ id }, el) { const x = exById(id); if (el.value === '') delete x.rest; else x.rest = Math.max(0, Number(el.value)); commit(); },
  exPart({ id }, el) { exById(id).part = el.value; commit(); },
  exKind({ id }, el) { exById(id).kind = el.value; commit(); },
  rmExercise({ id }) {
    const s = store.state;
    const used = s.workouts.some((w) => w.entries.some((e) => e.exerciseId === id));
    if (!confirm(used ? '기록이 있는 종목이야. 지우면 기록에 "(삭제된 종목)"으로 보여. 지울까?' : '이 종목을 지울까?')) return;
    s.exercises = s.exercises.filter((x) => x.id !== id);
    s.routines.forEach((r) => { r.items = r.items.filter((i) => i.exerciseId !== id); });
    go('#exercises');
    commit();
  },
};
