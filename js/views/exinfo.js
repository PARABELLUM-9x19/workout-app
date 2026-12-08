// 종목 상세 바텀시트: 쓰는 근육 그림·이름, 대체 운동, 자세·자극 팁. #sheet(#main 밖)에 그려서 화면이 다시 그려져도 안 닫힘
import { store, esc, exById } from '../store.js';
import { alternatives, equipLabel } from '../db.js';
import { musclesOf } from '../exart.js';
import { muscleMap, MUSCLE_KO } from '../muscles.js';
import { GUIDES, videoLink } from '../guides.js';
import { CUES } from '../cues.js';

let pickFn = null; // 대체 운동을 눌렀을 때 할 일 (교체·추가). 없으면 목록만
let verb = '';

function body(ex) {
  const mus = musclesOf(ex);
  const names = (l) => l.map((m) => MUSCLE_KO[m] ?? m).join(' · ');
  return mus && mus[0].length
    ? `<div class="exi-mus">${muscleMap(...mus)}<div class="exi-names">
        <p><i class="dot main"></i><b>주동근</b> ${esc(names(mus[0]))}</p>
        ${mus[1].length ? `<p><i class="dot sub"></i><b>보조근</b> ${esc(names(mus[1]))}</p>` : ''}</div></div>`
    : '<p class="muted small">이 종목은 쓰는 근육 정보가 없어.</p>';
}

export function openExInfo(exId, onPick = null, label = '교체', skip = []) {
  const ex = exById(exId);
  if (!ex) return;
  pickFn = onPick; verb = label;
  const guide = GUIDES[ex.name], cue = CUES[ex.name];
  const alts = alternatives(ex, store.state.exercises, store.state.settings.equipment, 4, skip);
  const box = document.getElementById('sheet');
  box.innerHTML = `<button class="sheet-bg" data-act="noteClose" aria-label="닫기"></button>
    <div class="sheet exi" role="dialog" aria-modal="true" aria-labelledby="sheetT">
      <div class="row"><h3 id="sheetT">${esc(ex.name)}</h3><button class="icon" data-act="noteClose" aria-label="닫기">✕</button></div>
      <p class="muted small">${esc(ex.part)} · ${esc(equipLabel(ex))}</p>
      ${body(ex)}
      <p class="label">대체 운동 <span class="muted small">(같은 동작, 지금 장비로 가능한 것)</span></p>
      ${alts.length ? `<div class="chips wrap">${alts.map((x) => (pickFn ? `<button class="chip" data-act="exiPick" data-id="${x.id}">${esc(x.name)}<span class="muted small"> ${verb}</span></button>` : `<span class="chip">${esc(x.name)}</span>`)).join('')}</div>` : '<p class="muted small">지금 장비로 할 수 있는 대체 운동이 없어.</p>'}
      ${guide || cue ? `<div class="guide">${cue ? `<p class="cue"><b>자극 포인트</b> ${esc(cue[0])}</p><p class="cue warn"><b>흔한 실수</b> ${esc(cue[1])}</p>` : ''}${guide ? `<ul>${guide.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}<a href="${videoLink(ex.name)}" target="_blank" rel="noopener">▶ 영상으로 보기</a></div>` : '<p class="muted small">자세 팁은 아직 없어.</p>'}
    </div>`;
  box.hidden = false;
  document.body.classList.add('sheet-on');
}

function close() {
  const box = document.getElementById('sheet');
  box.hidden = true; box.innerHTML = ''; pickFn = null;
  document.body.classList.remove('sheet-on');
}

export const exInfoActions = {
  exInfo({ ex }) { openExInfo(ex); },
  exiPick({ id }) { const fn = pickFn; close(); fn?.(id); },
};
