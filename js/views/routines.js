// 루틴 탭: 목록, 편집, 복사, 기본 템플릿
import { store, commit, esc, exName, exById, go, fmtTarget, bar } from '../store.js';
import { MUSCLES, volumeZone } from '../config.js';
import { planVolume, routineLoad } from '../stats.js';
import { uid } from '../db.js';
import { openPicker } from './picker.js';
import { startWorkout } from './workout.js';
import { setupForm, presetCard } from './setup.js';

const find = (id) => store.state.routines.find((r) => r.id === id);

export function routinesView() {
  const s = store.state;
  const days = s.settings.days;
  const vol = planVolume(s, s.routines, days);
  return `<div class="subhead"><button class="icon" data-act="meBack" aria-label="뒤로"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1 class="hello">루틴</h1></div>
    ${s.routines.length ? `<section class="card"><h3>주 ${days}회 돌리면 근육별 주간 세트</h3>
      <p class="muted small">루틴 ${s.routines.length}개를 번갈아 할 때 예상치. 보조로 쓰이는 근육은 반 세트로 셈 (벤치프레스 → 삼두·전면어깨 0.5)</p>
      ${MUSCLES.filter((m) => vol[m]).map((m) => { const z = volumeZone(vol[m]); return `<div class="kv"><span>${m}</span>${bar((vol[m] / 20) * 100, z.cls)}<span class="small">${vol[m]} ${z.label}</span></div>`; }).join('')}
    </section>` : ''}
    ${s.routines.map((r) => { const l = routineLoad(s, r, s.settings.rest); return `<section class="card">
      <div class="row"><h3>${esc(r.name)} <span class="muted small">${l.sets}세트 · 약 ${l.minutes}분</span></h3><span>
        <button class="icon" data-act="copyRoutine" data-id="${r.id}" aria-label="복사">⧉</button>
        <button class="icon" data-act="rmRoutine" data-id="${r.id}" aria-label="삭제">✕</button></span></div>
      <p class="muted small">${r.items.map((i) => `${esc(exName(i.exerciseId))} ${i.sets}×${i.reps}${exById(i.exerciseId)?.kind === 't' ? '초' : ''}`).join(' · ') || '종목 없음'}</p>
      <div class="row2"><button data-act="editRoutine" data-id="${r.id}">편집</button><button class="tint" data-act="startRoutine" data-id="${r.id}">시작</button></div>
    </section>`; }).join('')}
    <button class="big ghost" data-act="newRoutine">+ 직접 만들기</button>
    ${presetCard()}
    ${setupForm('장비·목표로 루틴 추천받기', '가진 장비로 할 수 있는 운동만 골라서 짜줘.', false)}`;
}

// 세트·목표 횟수: 운동 화면처럼 −/+ (가운데 숫자는 직접 입력도 됨)
const itemStepper = (id, i, k, label, suffix, v) => `<div class="stepper"><button data-act="itemStep" data-id="${id}" data-i="${i}" data-k="${k}" data-d="-1" aria-label="${label} 줄이기">−</button>
  <div class="num"><input type="number" inputmode="numeric" min="1" data-change="itemField" data-id="${id}" data-i="${i}" data-k="${k}" value="${v}" aria-label="${label}"><span>${suffix}</span></div>
  <button data-act="itemStep" data-id="${id}" data-i="${i}" data-k="${k}" data-d="1" aria-label="${label} 늘리기">+</button></div>`;

export function routineEditView(id) {
  const r = find(id);
  if (!r) return '<p>루틴을 못 찾았어.</p>';
  return `<div class="row"><h1 class="hello">루틴 편집</h1><button class="icon" data-act="back" aria-label="닫기">✕</button></div>
    <input data-change="routineName" data-id="${r.id}" value="${esc(r.name)}" aria-label="루틴 이름">
    ${r.items.map((it, i) => `<section class="card">
      <div class="row"><h3>${esc(exName(it.exerciseId))}</h3><span>
        <button class="icon" data-act="moveItem" data-id="${r.id}" data-i="${i}" data-d="-1" aria-label="위로">↑</button>
        <button class="icon" data-act="moveItem" data-id="${r.id}" data-i="${i}" data-d="1" aria-label="아래로">↓</button>
        <button class="icon" data-act="rmItem" data-id="${r.id}" data-i="${i}" aria-label="빼기">✕</button></span></div>
      <div class="input two">${itemStepper(r.id, i, 'sets', '세트', '세트', it.sets)}${itemStepper(r.id, i, 'reps', '목표', exById(it.exerciseId)?.kind === 't' ? '초' : '회', it.reps)}</div>
    </section>`).join('')}
    <button class="big" data-act="addItem" data-id="${r.id}">+ 종목 추가</button>
    <button class="big primary" data-act="back">완료</button>`;
}

export const routineActions = {
  newRoutine() {
    const r = { id: uid(), name: `루틴 ${store.state.routines.length + 1}`, items: [] };
    store.state.routines.push(r);
    go(`#routine/${r.id}`);
    commit();
  },
  editRoutine({ id }) { go(`#routine/${id}`); },
  back() { go('#routines'); },
  copyRoutine({ id }) {
    const r = find(id);
    store.state.routines.push({ ...structuredClone(r), id: uid(), name: `${r.name} 복사본` });
    commit();
  },
  rmRoutine({ id }) {
    if (!confirm(`${find(id).name} 루틴을 지울까? (기록은 남아)`)) return;
    store.state.routines = store.state.routines.filter((r) => r.id !== id);
    commit();
  },
  startRoutine({ id }) { startWorkout(find(id)); },
  routineName({ id }, el) { find(id).name = el.value.trim() || find(id).name; commit(); },
  itemField({ id, i, k }, el) { find(id).items[i][k] = Math.max(1, Number(el.value) || 1); commit(); },
  itemStep({ id, i, k, d }) {
    const it = find(id).items[i], t = k === 'reps' && exById(it.exerciseId)?.kind === 't';
    it[k] = Math.max(1, it[k] + Number(d) * (t ? 5 : 1));
    commit();
  },
  moveItem({ id, i, d }) {
    const it = find(id).items, a = Number(i), b = a + Number(d);
    if (b < 0 || b >= it.length) return;
    [it[a], it[b]] = [it[b], it[a]]; commit();
  },
  rmItem({ id, i }) { find(id).items.splice(i, 1); commit(); },
  addItem({ id }) {
    const r = find(id);
    openPicker((exerciseId) => { r.items.push({ exerciseId, sets: 3, reps: exById(exerciseId)?.kind === 't' ? 30 : 10 }); commit(); }, r.items.map((i) => i.exerciseId));
  },
};
