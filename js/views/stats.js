// 통계 탭: 부위 균형, 주간 추이, 종목별 추이, 체중
import { PARTS, partMin, MUSCLES, volumeZone } from '../config.js';
import { store, render, esc, unit, fmtDate, lineChart, bar, exById, fmtSet } from '../store.js';
import { exerciseHistory, weeklySummary, partSets, muscleSets, workoutVolume, prBoard, monthSummary, compareLine, exerciseTrend } from '../stats.js';
import { bodyCard, bodyActions } from './bodycard.js';
import { weeklyReport } from '../report.js';
import { cardioMonth } from '../cardio.js';

let statsEx = null;
let exDays = 90;
const EX_RANGES = [[90, '3개월'], [365, '1년'], [0, '전체']];
export const reportUi = { offset: 0 };

export function statsView() {
  const s = store.state;
  const weeks = weeklySummary(s, 8);
  const maxSets = Math.max(1, ...weeks.map((w) => w.sets));
  const parts = partSets(s, 7);
  const mus = muscleSets(s, 7);
  const lacking = PARTS.filter((p) => p !== '코어' && parts[p] < partMin(p) / 2);
  const withData = s.exercises.filter((x) => exerciseHistory(s, x.id).length);
  if (!withData.some((x) => x.id === statsEx)) statsEx = withData[0]?.id ?? null;
  const hist = statsEx ? exerciseHistory(s, statsEx) : [];
  const done = s.workouts.filter((w) => w.finished);
  const ex = statsEx && exById(statsEx);
  const label = ex?.kind === 'w' ? `추정 1RM ${unit()}` : ex?.kind === 't' ? '최고 시간(초)' : '최고 횟수';
  const m0 = monthSummary(s, 0); const m1 = monthSummary(s, 1);
  const delta = (a, b) => (b ? `<span class="delta ${a >= b ? 'up' : 'down'}">${a >= b ? '▲' : '▼'} ${Math.abs(Math.round(((a - b) / b) * 100))}%</span>` : '');
  const prs = prBoard(s);
  const prLabel = (x) => (x.ex.kind === 'w' ? `${fmtSet(x.ex, x.top, true)} (1RM ${x.best})` : fmtSet(x.ex, x.top, true));
  const prList = (list) => `<ul class="prlist">${list.map((x) => `<li><span>${esc(x.ex.name)}<br><span class="muted small">${fmtDate(x.date)}</span></span><b class="small">${prLabel(x)}</b></li>`).join('')}</ul>`;
  return `<div class="subhead"><button class="icon" data-act="meBack" aria-label="뒤로"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1 class="hello">통계</h1></div>
    ${reportCard(s)}
    ${done.length ? `<section class="card"><h3>${m0.month}월 리포트</h3><p class="muted small">${m1.month}월 전체와 비교</p>
      <div class="row"><span>운동한 날</span><span><b>${m0.days}일</b> ${delta(m0.days, m1.days)}</span></div>
      <div class="row"><span>세트</span><span><b>${m0.sets}</b> ${delta(m0.sets, m1.sets)}</span></div>
      <div class="row"><span>볼륨</span><span><b>${m0.volume.toLocaleString()}${unit()}</b> ${delta(m0.volume, m1.volume)}</span></div>
      ${(() => { const c = compareLine(m0, monthSummary(s, 1, new Date(), new Date().getDate()), '지난달 같은 날'); return c ? `<p class="small cmp">${c.text}</p>` : ''; })()}
      ${m0.days > m1.days ? '<p class="small">지난달보다 더 자주 했어</p>' : ''}</section>` : ''}
    ${(() => { const c0 = cardioMonth(s, 0), c1 = cardioMonth(s, 1); if (!c0.count && !c1.count) return '';
      return `<section class="card"><h3>${m0.month}월 유산소</h3><p class="muted small">운동 앱 캡처로 넣은 자전거·러닝. 칼로리는 체중 기반 추정</p>
      <div class="row"><span>횟수</span><span><b>${c0.count}회</b></span></div>
      <div class="row"><span>거리</span><span><b>${c0.km}km</b> ${delta(c0.km, c1.km)}</span></div>
      <div class="row"><span>시간</span><span><b>${Math.floor(c0.sec / 3600)}시간 ${Math.floor((c0.sec % 3600) / 60)}분</b></span></div>
      ${c0.elev ? `<div class="row"><span>상승 고도</span><span><b>${c0.elev}m</b></span></div>` : ''}
      ${c0.kcal ? `<div class="row"><span>소모 칼로리(추정)</span><span><b>${c0.kcal.toLocaleString()}kcal</b></span></div>` : ''}</section>`; })()}
    ${prs.length ? `<section class="card"><h3>최고 기록</h3><p class="muted small">최근 갱신 순</p>${prList(prs.slice(0, 5))}${prs.length > 5 ? `<details class="more"><summary class="small muted">나머지 ${prs.length - 5}개 보기</summary>${prList(prs.slice(5))}</details>` : ''}</section>` : ''}
    <section class="card"><h3>최근 7일 부위 균형</h3><p class="muted small">보조 근육은 반 세트로 셈</p>
      ${MUSCLES.map((m) => { const z = volumeZone(mus[m]); return `<div class="kv"><span>${m}</span>${bar((mus[m] / 20) * 100, z.cls)}<span class="small">${mus[m]} ${z.label}</span></div>`; }).join('')}
      ${done.length && lacking.length ? `<p class="warn small">부족: ${lacking.join(', ')}</p>` : ''}</section>
    <section class="card"><h3>주간 세트</h3>
      ${weeks.slice().reverse().map((w, i) => `<div class="kv"><span class="small">${i === weeks.length - 1 ? '이번 주' : w.start.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}</span>${bar((w.sets / maxSets) * 100)}<span class="small">${w.count}회 ${w.sets}세트</span></div>`).join('')}
      <p class="muted small">누적 ${done.length}회 · 총 볼륨 ${done.reduce((n, w) => n + workoutVolume(w), 0).toLocaleString()}${unit()}</p></section>
    ${withData.length ? `<section class="card"><div class="row"><h3>종목별 추이</h3>
      <div class="seg-s">${EX_RANGES.map(([d, l]) => `<button class="${exDays === d ? 'on' : ''}" data-act="exRange" data-d="${d}">${l}</button>`).join('')}</div></div>
      <select data-change="statsEx">${withData.map((x) => `<option value="${x.id}" ${x.id === statsEx ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      ${(() => { const u = ex?.kind === 'w' ? unit() : ex?.kind === 't' ? '초' : '회'; const t = exerciseTrend(hist, ex?.kind ?? 'w', exDays);
        return `<div class="tiles"><div class="tile"><span class="small muted">${ex?.kind === 'w' ? '최고 무게' : '최고 기록'}</span><b>${t.best?.v ?? '–'}<small>${t.best ? u : ''}</small></b><span class="small muted">${t.best ? fmtDate(t.best.date) : '이 기간 기록 없음'}</span></div>
        <div class="tile"><span class="small muted">신기록(PR)</span><b>${t.prs}<small>번</small></b><span class="small muted">${t.delta == null ? '변화 없음' : `${t.delta > 0 ? '▲' : t.delta < 0 ? '▼' : ''} ${Math.abs(t.delta)}${u} (기간 시작 대비)`}</span></div></div>
        ${lineChart(t.pts.map((p) => ({ t: p.date, v: p.v })), ex?.kind === 'w' ? `최고 ${u}` : u, { empty: '이 기간엔 기록이 2개 미만이야.' })}`; })()}
      <table><tr><th>날짜</th><th>최고 세트</th><th>${label}</th></tr>
      ${hist.slice(-10).reverse().map((h) => `<tr><td>${fmtDate(h.date)}</td><td>${fmtSet(ex, h.top, true)}</td><td>${h.best}</td></tr>`).join('')}</table>
    </section>` : '<p class="muted">운동을 끝내면 종목별 추이가 여기 나와.</p>'}
    ${bodyCard(s)}`;
}

function reportCard(s) {
  const r = weeklyReport(s, reportUi.offset);
  const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
  const d = r.sets - r.prevSets;
  const tile = (label, val, sub) => `<div class="tile"><span class="small muted">${label}</span><b>${val}</b><span class="small muted">${sub}</span></div>`;
  return `<section class="card"><div class="row"><h3>주간 리포트 <span class="small muted">${md(r.start)}~</span></h3>
      <div class="seg-s">${[[0, '이번 주'], [1, '지난주']].map(([o, l]) => `<button class="${reportUi.offset === o ? 'on' : ''}" data-act="reportWeek" data-o="${o}">${l}</button>`).join('')}</div></div>
    <div class="tiles">
      ${tile('운동한 날', `${r.days}<small>/${r.elapsed}일</small>`, r.days >= r.elapsed ? '하루도 안 빠짐' : `${r.elapsed - r.days}일 빠짐`)}
      ${tile('세트', r.sets, r.prevSets ? `지난주보다 ${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}` : '지난주 기록 없음')}
      ${tile('신기록', r.prs, r.prs ? '갱신' : '이번엔 없음')}
      ${tile('체중', r.weight != null ? `${r.weight}<small>kg</small>` : '–', r.weightDelta != null ? `지난주 평균보다 ${r.weightDelta > 0 ? '+' : ''}${r.weightDelta}kg` : '평균 비교 기록 부족')}
    </div>
    ${r.cmp ? `<p class="small cmp" style="margin-top:12px">${r.cmp.text}</p>` : ''}
    ${r.protein ? `<p class="small" style="margin-top:12px">단백질 ${r.protein.target ? `목표(${r.protein.target}g) 채운 날 <b>${r.protein.hit}/${r.protein.logged}일</b> · ` : ''}평균 ${r.protein.avg}g <span class="muted">(식단 적은 날 기준)</span></p>` : '<p class="small muted" style="margin-top:12px">식단을 적으면 단백질 목표 달성도 같이 보여줘.</p>'}
    ${r.lacking.length ? `<p class="small warn">덜 한 근육: ${r.lacking.join(', ')}</p>` : r.sets ? '<p class="small muted">근육별 세트 고르게 채우는 중</p>' : ''}</section>`;
}

export const statsActions = {
  reportWeek({ o }) { reportUi.offset = Number(o); render(); },
  ...bodyActions,
  statsEx(_, el) { statsEx = el.value; render(); },
  exRange({ d }) { exDays = Number(d); render(); },
};
