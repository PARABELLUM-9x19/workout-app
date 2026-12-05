// 종목 고르기 화면 (운동 중 추가, 루틴 편집에서 공용)
import { PARTS, KINDS } from '../config.js';
import { store, esc, render, commit } from '../store.js';
import { uid, canDo, equipLabel } from '../db.js';

const p = { onPick: null, exclude: new Set(), q: '', part: '', mine: true };

export const pickerOpen = () => !!p.onPick;

export function openPicker(onPick, exclude = []) {
  Object.assign(p, { onPick, exclude: new Set(exclude), q: '', part: '', mine: true });
  render();
  window.scrollTo(0, 0);
}

function list() {
  const q = p.q.trim().toLowerCase();
  const eq = store.state.settings.equipment;
  const items = store.state.exercises.filter((x) => !p.exclude.has(x.id) && (!p.mine || canDo(x, eq)) && (!p.part || x.part === p.part) && (!q || x.name.toLowerCase().includes(q)));
  if (!items.length) return '<p class="muted">없어. 아래에서 새로 만들 수 있어.</p>';
  return items.map((x) => `<button class="pick" data-act="pick" data-id="${x.id}">${esc(x.name)}<span class="muted small">${esc(x.part)} · ${esc(equipLabel(x))}</span></button>`).join('');
}

export function pickerView() {
  return `<div class="row"><h2>종목 추가</h2><button class="icon" data-act="closePicker" aria-label="닫기">✕</button></div>
    <input type="search" placeholder="검색" data-input="pickQ" value="${esc(p.q)}">
    <div class="chips">${['', ...PARTS].map((x) => `<button class="chip ${p.part === x ? 'on' : ''}" data-act="pickPart" data-part="${x}">${x || '전체'}</button>`).join('')}</div>
    <label class="check"><input type="checkbox" data-change="pickMine" ${p.mine ? 'checked' : ''}> 내 장비로 가능한 것만</label>
    <div id="pickList">${list()}</div>
    <form class="card" data-submit="newExercise"><h3>새 종목 만들기</h3>
      <input name="name" placeholder="종목 이름" required>
      <div class="row2"><select name="part">${PARTS.map((x) => `<option ${x === p.part ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <select name="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <button class="primary">만들고 추가</button></form>`;
}

export const pickerActions = {
  closePicker() { p.onPick = null; render(); },
  pickPart({ part }) { p.part = part; render(); },
  pickMine(_, el) { p.mine = el.checked; render(); },
  pickQ(_, el) { p.q = el.value; document.getElementById('pickList').innerHTML = list(); },
  pick({ id }) { const fn = p.onPick; p.onPick = null; fn(id); },
  newExercise(_, f) {
    const x = { id: uid(), name: f.get('name').trim(), part: f.get('part'), needs: [], kind: f.get('kind'), pattern: null, harder: null, note: '', custom: true };
    store.state.exercises.push(x);
    commit();
    pickerActions.pick({ id: x.id });
  },
};
