// 통계 탭: 부위 균형, 주간 추이, 종목별 추이, 체중
import { PARTS, WEEKLY_SET_TARGET } from '../config.js';
import { store, render, esc, unit, fmtDate, lineChart, bar, exById, fmtSet } from '../store.js';
import { exerciseHistory, weeklySummary, partSets, workoutVolume } from '../stats.js';

let statsEx = null;

export function statsView() {
  const s = store.state;
  const weeks = weeklySummary(s, 8);
  const maxSets = Math.max(1, ...weeks.map((w) => w.sets));
  const parts = partSets(s, 7);
  const lacking = PARTS.filter((p) => p !== '코어' && parts[p] < WEEKLY_SET_TARGET / 2);
  const withData = s.exercises.filter((x) => exerciseHistory(s, x.id).length);
  if (!withData.some((x) => x.id === statsEx)) statsEx = withData[0]?.id ?? null;
  const hist = statsEx ? exerciseHistory(s, statsEx) : [];
  const done = s.workouts.filter((w) => w.finished);
  const body = s.body.slice().sort((a, b) => a.date.localeCompare(b.date));
  const ex = statsEx && exById(statsEx);
  const label = ex?.kind === 'w' ? `추정 1RM ${unit()}` : ex?.kind === 't' ? '최고 시간(초)' : '최고 횟수';
  return `<h1 class="hello">통계</h1>
    <section class="card"><h3>최근 7일 부위 균형</h3><p class="muted small">주 ${WEEKLY_SET_TARGET}세트 이상이 근성장 권장치</p>
      ${PARTS.map((p) => `<div class="kv"><span>${p}</span>${bar((parts[p] / WEEKLY_SET_TARGET) * 100, parts[p] < WEEKLY_SET_TARGET / 2 ? 'low' : '')}<span class="small">${parts[p]}세트</span></div>`).join('')}
      ${done.length && lacking.length ? `<p class="warn small">부족: ${lacking.join(', ')}</p>` : ''}</section>
    <section class="card"><h3>주간 세트</h3>
      ${weeks.slice().reverse().map((w, i) => `<div class="kv"><span class="small">${i === weeks.length - 1 ? '이번 주' : w.start.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}</span>${bar((w.sets / maxSets) * 100)}<span class="small">${w.count}회 ${w.sets}세트</span></div>`).join('')}
      <p class="muted small">누적 ${done.length}회 · 총 볼륨 ${done.reduce((n, w) => n + workoutVolume(w), 0).toLocaleString()}${unit()}</p></section>
    ${withData.length ? `<section class="card"><h3>종목별 추이</h3>
      <select data-change="statsEx">${withData.map((x) => `<option value="${x.id}" ${x.id === statsEx ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      ${lineChart(hist.map((h) => h.best), label)}
      <table><tr><th>날짜</th><th>최고 세트</th><th>${label}</th></tr>
      ${hist.slice(-10).reverse().map((h) => `<tr><td>${fmtDate(h.date)}</td><td>${fmtSet(ex, h.top, true)}</td><td>${h.best}</td></tr>`).join('')}</table>
    </section>` : '<p class="muted">운동을 끝내면 종목별 추이가 여기 나와.</p>'}
    ${body.length ? `<section class="card"><h3>체중</h3>${lineChart(body.filter((b) => b.weight).map((b) => b.weight), 'kg')}</section>` : ''}`;
}

export const statsActions = {
  statsEx(_, el) { statsEx = el.value; render(); },
};
