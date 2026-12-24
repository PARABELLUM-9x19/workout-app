// 내 장비·목표 입력 폼 (첫 실행 온보딩, 루틴 추천에서 공용)
import { EQUIPMENT, GOALS } from '../config.js';
import { store, commit, render, esc, exName, fmtTarget, exById, toast, go, today as todayKey } from '../store.js';
import { uid } from '../db.js';
import { fitToMinutes, FIT_OPTS } from '../stats.js';
import { generateRoutines, presetEquipment, EQ_PRESET } from '../generator.js';

let preview = null;
// 빠른 선택: 목표·장비·시간 칩만 고르면 기존 자동 생성(generator.js)으로 뽑음. 설정은 안 바꿈
const MIN_PRESET = [5, 30, 60, 90];
// 뽑은 루틴을 실제 예상 시간(준비·웜업·전환·휴식 포함)이 그 분에 맞도록 종목·세트 조정
const fitAll = (routines, minutes) => routines.map((r) => ({ ...r, items: fitToMinutes(store.state, r.items, minutes, FIT_OPTS[minutes]) }));
const genFit = (opts) => { const g = generateRoutines(store.state.exercises, { ...opts, minutes: opts.minutes === 5 ? 20 : opts.minutes === 90 ? 60 : opts.minutes }); return { ...g, routines: fitAll(g.routines, opts.minutes) }; };
const pre = { goal: null, eq: null, minutes: null };
const presetNow = () => {
  const st = store.state.settings;
  return { goal: pre.goal ?? st.goal, eq: pre.eq ?? (st.equipment.includes('덤벨') ? '덤벨' : '맨몸'), minutes: pre.minutes ?? (MIN_PRESET.includes(st.minutes) ? st.minutes : 60) };
};

export function presetCard() {
  const v = presetNow();
  const chips = (k, items) => `<div class="chips wrap">${items.map(([val, label]) => `<button class="chip ${String(v[k]) === String(val) ? 'on' : ''}" data-act="presetSet" data-k="${k}" data-v="${val}" aria-pressed="${String(v[k]) === String(val)}">${label}</button>`).join('')}</div>`;
  return `<section class="card"><h3>빠르게 루틴 뽑기</h3>
    <p class="label">목표</p>${chips('goal', Object.entries(GOALS).map(([k, g]) => [k, `${k} · ${g}`]))}
    <p class="label">장비</p>${chips('eq', Object.keys(EQ_PRESET).map((k) => [k, k]))}
    <p class="label">한 번에</p>${chips('minutes', MIN_PRESET.map((m) => [m, `${m}분`]))}
    <button class="primary big" data-act="presetGen">이대로 뽑기</button><p class="muted small">주 ${store.state.settings.days}회, ${{ split: '부위별 분할', ppl: '3분할 순환' }[store.state.settings.split] ?? '매일 전신'} 기준 (아래에서 바꿀 수 있어)</p></section>
    ${preview ? previewCard() : ''}`;
}

export function setupForm(title, intro, withPreview = true) {
  const st = store.state.settings;
  const radio = (name, vals, cur) => `<div class="seg">${vals.map(([v, label]) => `<label><input type="radio" name="${name}" value="${v}" ${String(v) === String(cur) ? 'checked' : ''}><span>${label}</span></label>`).join('')}</div>`;
  return `<form class="card" data-submit="genRoutines"><h3>${title}</h3>${intro ? `<p class="muted small">${intro}</p>` : ''}
    <p class="label">가지고 있는 장비 <span class="muted">(맨몸은 기본)</span></p>
    <div class="chips wrap">${EQUIPMENT.map((e) => `<label class="chipbox"><input type="checkbox" name="eq" value="${e}" ${st.equipment.includes(e) ? 'checked' : ''}><span>${e === '덤벨' ? '조절 덤벨' : e === '풀업바' ? '철봉(풀업바)' : e === '밴드' ? '고무 밴드(풀업 밴드)' : e}</span></label>`).join('')}</div>
    <p class="label">목표 <span class="muted">(벌크업 = 근육 크게, 스트렝스 = 중량 올리기, 커팅 = 지방 빼기)</span></p>${radio('goal', Object.entries(GOALS).map(([k, v]) => [k, v]), st.goal)}
    <p class="label">구성</p>${radio('split', [['full', '매일 전신 (종목 돌려가며)'], ['split', '부위별 분할'], ['ppl', '3분할 순환 (밀기·당기기·하체)']], st.split)}
    <p class="label">주 몇 회</p>${radio('days', [2, 3, 4, 5, 6, 7].map((d) => [d, `${d}회`]), st.days)}
    <p class="label">한 번에</p>${radio('minutes', MIN_PRESET.map((m) => [m, `${m}분`]), MIN_PRESET.includes(st.minutes) ? st.minutes : 60)}
    <button class="primary big">루틴 뽑기</button></form>
    ${withPreview && preview ? previewCard() : ''}`;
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
    preview = { ...genFit({ ...st, pastHist: store.state.pastHist }), goal: st.goal };
    if (!preview.routines.some((r) => r.items.length)) { preview = null; toast('이 장비로 만들 수 있는 루틴이 없어'); }
    commit();
    setTimeout(() => document.querySelector('.glow')?.scrollIntoView({ behavior: 'smooth' }), 50);
  },
  presetSet({ k, v }) { pre[k] = k === 'minutes' ? Number(v) : v; render(); },
  presetGen() {
    const st = store.state.settings, v = presetNow();
    preview = { ...genFit({ ...st, pastHist: store.state.pastHist, goal: v.goal, minutes: v.minutes, equipment: presetEquipment(v.eq, st.equipment) }), goal: v.goal };
    if (!preview.routines.some((r) => r.items.length)) { preview = null; toast('이 장비로 만들 수 있는 루틴이 없어'); }
    render();
    setTimeout(() => document.querySelector('.glow')?.scrollIntoView({ behavior: 'smooth' }), 50);
  },
  dropPreview() { preview = null; commit(); },
  savePreview() {
    const s = store.state;
    const goal = preview.goal ?? s.settings.goal, tag = GOALS[goal]?.replace(/ \S+$/, '') ?? goal;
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
