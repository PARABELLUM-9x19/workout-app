// 종목 고르기 화면 (운동 중 추가, 루틴 편집에서 공용)
import { PARTS, KINDS } from '../config.js';
import { store, esc, render, commit } from '../store.js';
import { uid, canDo, equipLabel } from '../db.js';
import { PART_COLOR } from '../target.js';
import { openExInfo } from './exinfo.js';
import { searchNames } from '../ingredients.js';

const p = { onPick: null, exclude: new Set(), q: '', part: '', mine: true, fav: false };
const favs = () => store.state.settings.favs ?? [];

export const pickerOpen = () => !!p.onPick;

export function openPicker(onPick, exclude = []) {
  Object.assign(p, { onPick, exclude: new Set(exclude), q: '', part: '', mine: true, fav: false });
  render();
  window.scrollTo(0, 0);
}

// 검색해서 고름: 치거나(초성 OK) 부위·즐겨찾기를 골라야 목록이 뜸. 아무것도 안 고르면 즐겨찾기만
function list() {
  const q = p.q.trim();
  const eq = store.state.settings.equipment, fv = new Set(favs());
  const base = store.state.exercises.filter((x) => !p.exclude.has(x.id) && (!p.mine || canDo(x, eq)) && (!p.part || x.part === p.part) && (!p.fav || fv.has(x.id)));
  const hint = '<p class="small muted">종목 이름을 쳐봐. 초성도 돼 (예: ㅂㅊㅍㄹㅅ). 부위를 골라도 돼.</p>';
  let items;
  if (q) items = searchNames(base, q).slice(0, 20);
  else if (p.part || p.fav) items = base.sort((a, b) => fv.has(b.id) - fv.has(a.id)); // 즐겨찾기 먼저 (나머진 원래 순서)
  else { items = base.filter((x) => fv.has(x.id)); if (!items.length) return hint; }
  if (!items.length) return p.fav && !fv.size ? '<p class="muted">즐겨찾기가 없어. 종목 옆 ☆를 눌러 담아봐.</p>' : q ? '<p class="muted">없어. 아래에서 새로 만들 수 있어.</p>' : '<p class="muted">없어.</p>';
  return (!q && !p.part && !p.fav ? hint : '') + items.map((x) => `<div class="pickrow"><button class="pick" data-act="pick" data-id="${x.id}">${esc(x.name)}<span class="muted small">${esc(x.part)} · ${esc(equipLabel(x))}</span></button>
    <button class="icon star ${fv.has(x.id) ? 'on' : ''}" data-act="pickFav" data-id="${x.id}" aria-label="즐겨찾기 ${fv.has(x.id) ? '빼기' : '담기'}" aria-pressed="${fv.has(x.id)}">${fv.has(x.id) ? '★' : '☆'}</button>
    <button class="icon" data-act="pickInfo" data-id="${x.id}" aria-label="${esc(x.name)} 상세">ⓘ</button></div>`).join('');
}

export function pickerView() {
  return `<div class="row"><h2>종목 추가</h2><button class="icon" data-act="closePicker" aria-label="닫기">✕</button></div>
    <input type="search" placeholder="종목 검색 (초성 OK)" data-input="pickQ" value="${esc(p.q)}" autocomplete="off">
    <div class="chips partstrip" role="group" aria-label="부위">
      <button class="chip ${!p.part && !p.fav ? 'on' : ''}" data-act="pickPart" data-part="">전체</button>
      <button class="chip ${p.fav ? 'on' : ''}" data-act="pickFavOnly">★ 즐겨찾기${favs().length ? ` ${favs().length}` : ''}</button>
      ${PARTS.map((x) => `<button class="chip ${p.part === x ? 'on' : ''}" data-act="pickPart" data-part="${x}"><i class="pdot" style="--c:${PART_COLOR[x] ?? '#8b95a1'}"></i>${x}</button>`).join('')}</div>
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
  pickPart({ part }) { p.part = part; if (!part) p.fav = false; render(); },
  pickFavOnly() { p.fav = !p.fav; render(); },
  pickFav({ id }) {
    const f = favs();
    store.state.settings.favs = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
    commit();
  },
  pickInfo({ id }) { openExInfo(id, (alt) => pickerActions.pick({ id: alt }), '추가', [...p.exclude]); },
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
