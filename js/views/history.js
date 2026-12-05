// 기록 탭: 달력, 연속 기록, 운동 목록 (수정·삭제)
import { store, commit, esc, exName, exById, active, unit, fmtDate, fmtDur, go, toast, fmtSet } from '../store.js';
import { workoutVolume, weekStreak, working } from '../stats.js';

const view = { y: new Date().getFullYear(), m: new Date().getMonth() };

function calendar(days) {
  const first = new Date(view.y, view.m, 1);
  const pad = (first.getDay() + 6) % 7;
  const n = new Date(view.y, view.m + 1, 0).getDate();
  const t = new Date();
  const isToday = (d) => t.getFullYear() === view.y && t.getMonth() === view.m && t.getDate() === d;
  const cells = [...Array(pad).fill('<span></span>'),
    ...Array.from({ length: n }, (_, i) => `<span class="${days.has(i + 1) ? 'on' : ''} ${isToday(i + 1) ? 'now' : ''}">${i + 1}</span>`)];
  return `<div class="cal">${['월', '화', '수', '목', '금', '토', '일'].map((d) => `<b>${d}</b>`).join('')}${cells.join('')}</div>`;
}

export function historyView() {
  const s = store.state;
  const inMonth = s.workouts.filter((w) => { const d = new Date(w.date); return w.finished && d.getFullYear() === view.y && d.getMonth() === view.m; })
    .sort((a, b) => b.date.localeCompare(a.date));
  const days = new Set(inMonth.map((w) => new Date(w.date).getDate()));
  const routineName = (id) => (id === 'mini' ? '5분 미니' : id === 'interval' ? '인터벌' : s.routines.find((r) => r.id === id)?.name);
  const streak = weekStreak(s);
  return `<h1 class="hello">기록</h1>
    <section class="card">
      <div class="row"><button class="icon" data-act="month" data-d="-1" aria-label="이전 달"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>
        <h3>${view.y}년 ${view.m + 1}월 · ${inMonth.length}회</h3>
        <button class="icon" data-act="month" data-d="1" aria-label="다음 달"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button></div>
      ${calendar(days)}
      <p class="muted small">총 ${s.workouts.filter((w) => w.finished).length}회${streak ? ` · ${streak}주 연속` : ''}</p>
    </section>
    ${inMonth.map((wo) => `<section class="card">
      <div class="row"><h3>${fmtDate(wo.date)}${routineName(wo.routineId) ? ` <span class="muted small">${esc(routineName(wo.routineId))}</span>` : ''}</h3>
        <span>${wo.entries.length ? `<button class="icon" data-act="editWorkout" data-id="${wo.id}" aria-label="수정"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg></button>` : ''}
        <button class="icon" data-act="rmWorkout" data-id="${wo.id}" aria-label="삭제">✕</button></span></div>
      ${wo.entries.map((e) => `<p>${esc(exName(e.exerciseId))} <span class="muted small">${e.sets.map((x) => `${x.type === 'w' ? 'W' : ''}${fmtSet(exById(e.exerciseId), x, true)}${x.pr ? ' PR' : ''}`).join(', ')}</span></p>`).join('')}
      <p class="muted small">${wo.end ? `${fmtDur(new Date(wo.end) - new Date(wo.date))}${wo.entries.length ? ' · ' : ''}` : ''}${wo.entries.length ? `${wo.entries.reduce((n, e) => n + working(e.sets).length, 0)}세트` : ''}${workoutVolume(wo) ? ` · 볼륨 ${workoutVolume(wo).toLocaleString()}${unit()}` : ''}</p>
      ${wo.note ? `<p class="note">${esc(wo.note)}</p>` : ''}
    </section>`).join('') || '<p class="muted">이 달엔 기록이 없어.</p>'}`;
}

export const historyActions = {
  month({ d }) {
    const t = new Date(view.y, view.m + Number(d), 1);
    view.y = t.getFullYear(); view.m = t.getMonth();
    commit();
  },
  editWorkout({ id }) {
    if (active()) return toast('진행 중인 운동을 먼저 끝내줘');
    const wo = store.state.workouts.find((w) => w.id === id);
    wo.orig = structuredClone({ entries: wo.entries, note: wo.note }); // 수정 취소하면 되돌릴 원본
    wo.finished = false;
    go('#today');
    commit();
  },
  rmWorkout({ id }) {
    if (!confirm('이 기록을 삭제할까?')) return;
    store.state.workouts = store.state.workouts.filter((w) => w.id !== id);
    commit();
  },
};
