// 통계 탭: 부위 균형, 주간 추이, 종목별 추이, 체중
import { PARTS, WEEKLY_SET_TARGET, MUSCLES, volumeZone } from '../config.js';
import { store, render, esc, unit, fmtDate, lineChart, bar, exById, fmtSet } from '../store.js';
import { exerciseHistory, weeklySummary, partSets, muscleSets, workoutVolume, prBoard, monthSummary, weightTrend, trendText } from '../stats.js';

let statsEx = null;
const BODY_METRICS = [['weight', '체중', 'kg'], ['fat', '체지방', '%'], ['muscle', '골격근량', 'kg'], ['waist', '허리', 'cm']];

export function statsView() {
  const s = store.state;
  const weeks = weeklySummary(s, 8);
  const maxSets = Math.max(1, ...weeks.map((w) => w.sets));
  const parts = partSets(s, 7);
  const mus = muscleSets(s, 7);
  const lacking = PARTS.filter((p) => p !== '코어' && parts[p] < WEEKLY_SET_TARGET / 2);
  const withData = s.exercises.filter((x) => exerciseHistory(s, x.id).length);
  if (!withData.some((x) => x.id === statsEx)) statsEx = withData[0]?.id ?? null;
  const hist = statsEx ? exerciseHistory(s, statsEx) : [];
  const done = s.workouts.filter((w) => w.finished);
  const body = s.body.slice().sort((a, b) => a.date.localeCompare(b.date));
  const ex = statsEx && exById(statsEx);
  const label = ex?.kind === 'w' ? `추정 1RM ${unit()}` : ex?.kind === 't' ? '최고 시간(초)' : '최고 횟수';
  const m0 = monthSummary(s, 0); const m1 = monthSummary(s, 1);
  const delta = (a, b) => (b ? `<span class="delta ${a >= b ? 'up' : 'down'}">${a >= b ? '▲' : '▼'} ${Math.abs(Math.round(((a - b) / b) * 100))}%</span>` : '');
  const prs = prBoard(s);
  const trend = weightTrend(s.body, s.settings.goal);
  const prLabel = (x) => (x.ex.kind === 'w' ? `${fmtSet(x.ex, x.top, true)} (1RM ${x.best})` : fmtSet(x.ex, x.top, true));
  return `<h1 class="hello">통계</h1>
    ${done.length ? `<section class="card"><h3>${m0.month}월 리포트</h3><p class="muted small">${m1.month}월 전체와 비교</p>
      <div class="row"><span>운동한 날</span><span><b>${m0.days}일</b> ${delta(m0.days, m1.days)}</span></div>
      <div class="row"><span>세트</span><span><b>${m0.sets}</b> ${delta(m0.sets, m1.sets)}</span></div>
      <div class="row"><span>볼륨</span><span><b>${m0.volume.toLocaleString()}${unit()}</b> ${delta(m0.volume, m1.volume)}</span></div>
      ${m0.days > m1.days ? '<p class="small">지난달보다 더 자주 했어</p>' : ''}</section>` : ''}
    ${prs.length ? `<section class="card"><h3>최고 기록</h3><ul class="prlist">${prs.map((x) => `<li><span>${esc(x.ex.name)}<br><span class="muted small">${fmtDate(x.date)}</span></span><b class="small">${prLabel(x)}</b></li>`).join('')}</ul></section>` : ''}
    <section class="card"><h3>최근 7일 부위 균형</h3><p class="muted small">주 8~15세트 권장, 19세트부터 효율 뚝. 보조 근육은 반 세트로 셈</p>
      ${MUSCLES.map((m) => { const z = volumeZone(mus[m]); return `<div class="kv"><span>${m}</span>${bar((mus[m] / 20) * 100, z.cls)}<span class="small">${mus[m]} ${z.label}</span></div>`; }).join('')}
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
    ${body.length ? `<section class="card"><h3>몸 변화</h3>
      ${trend ? `<p class="small ${trend.verdict === 'ok' ? '' : 'warn'}">${esc(trendText(trend, s.settings.goal))}</p>` : '<p class="muted small">체중을 1주 넘게 3번 이상 적으면 늘어나는 속도를 알려줘.</p>'}
      ${BODY_METRICS.map(([k, name, u]) => { const v = body.filter((b) => b[k]).map((b) => b[k]); return v.length ? `<p class="label">${name} <span class="muted small">${v.at(-1)}${u}</span></p>${lineChart(v, u)}` : ''; }).join('')}
    </section>` : ''}`;
}

export const statsActions = {
  statsEx(_, el) { statsEx = el.value; render(); },
};
