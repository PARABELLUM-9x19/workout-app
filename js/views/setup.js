// 내 장비·목표 입력 폼 (첫 실행 온보딩, 루틴 추천에서 공용)
import { EQUIPMENT, GOALS } from '../config.js';
import { store, commit, esc, exName, fmtTarget, exById, toast, go, today as todayKey } from '../store.js';
import { uid } from '../db.js';
import { generateRoutines } from '../generator.js';

let preview = null;

export function setupForm(title, intro) {
  const st = store.state.settings;
  const radio = (name, vals, cur) => `<div class="seg">${vals.map(([v, label]) => `<label><input type="radio" name="${name}" value="${v}" ${String(v) === String(cur) ? 'checked' : ''}><span>${label}</span></label>`).join('')}</div>`;
  return `<form class="card" data-submit="genRoutines"><h3>${title}</h3>${intro ? `<p class="muted small">${intro}</p>` : ''}
    <p class="label">가지고 있는 장비 <span class="muted">(맨몸은 기본)</span></p>
    <div class="chips wrap">${EQUIPMENT.map((e) => `<label class="chipbox"><input type="checkbox" name="eq" value="${e}" ${st.equipment.includes(e) ? 'checked' : ''}><span>${e === '덤벨' ? '조절 덤벨' : e === '밴드' ? '고무 밴드(풀업 밴드)' : e}</span></label>`).join('')}</div>
    <p class="label">목표 <span class="muted">(벌크업 = 근육 크게, 스트렝스 = 중량 올리기, 커팅 = 지방 빼기)</span></p>${radio('goal', Object.entries(GOALS).map(([k, v]) => [k, v]), st.goal)}
    <p class="label">구성</p>${radio('split', [['full', '매일 전신 (종목 돌려가며)'], ['split', '부위별 분할']], st.split)}
    <p class="label">주 몇 회</p>${radio('days', [2, 3, 4, 5, 6, 7].map((d) => [d, `${d}회`]), st.days)}
    <p class="label">한 번에</p>${radio('minutes', [20, 30, 45, 60].map((m) => [m, `${m}분`]), st.minutes)}
    <button class="primary big">루틴 뽑기</button></form>
    ${preview ? previewCard() : ''}`;
}

function previewCard() {
  return `<section class="card glow"><h3>추천 루틴</h3><p class="muted small">${esc(preview.reason)}</p>
    ${preview.routines.map((r) => `<div class="pv"><b>${esc(r.name)}</b>
      ${r.items.map((i) => `<div class="row small"><span>${esc(exName(i.exerciseId))}</span><span class="muted">${fmtTarget(exById(i.exerciseId), i)}</span></div>`).join('')}</div>`).join('')}
    <div class="row2"><button data-act="dropPreview">다시 고르기</button><button class="primary" data-act="savePreview">이 루틴 저장</button></div></section>`;
}

export const setupActions = {
  genRoutines(_, f) {
    const st = store.state.settings;
    Object.assign(st, { equipment: f.getAll('eq'), goal: f.get('goal'), days: Number(f.get('days')), minutes: Number(f.get('minutes')), split: f.get('split') || 'full' });
    preview = generateRoutines(store.state.exercises, st);
    if (!preview.routines.some((r) => r.items.length)) { preview = null; toast('이 장비로 만들 수 있는 루틴이 없어'); }
    commit();
    setTimeout(() => document.querySelector('.glow')?.scrollIntoView({ behavior: 'smooth' }), 50);
  },
  dropPreview() { preview = null; commit(); },
  savePreview() {
    const s = store.state;
    const tag = GOALS[s.settings.goal]?.replace(/ \S+$/, '') ?? s.settings.goal;
    for (const r of preview.routines) s.routines.push({ id: uid(), name: `${r.name} · ${tag}`, items: r.items });
    s.settings.onboarded = true;
    s.settings.rotatedAt = todayKey(); delete s.settings.rotateNote; // 새 루틴은 오늘부터 4주 셈
    toast(`루틴 ${preview.routines.length}개 저장됨`);
    preview = null;
    go('#today');
    commit();
  },
  skipSetup() { store.state.settings.onboarded = true; commit(); },
};
