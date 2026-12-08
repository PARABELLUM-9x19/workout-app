// 통계 탭 '몸 변화' 카드: 증가 속도 게이지, 지표 타일 4개(값·기간 변화·작은 추이), 고른 지표 큰 그래프
import { store, render, esc, lineChart, sparkline } from '../store.js';
import { weightTrend, trendText } from '../stats.js';

const METRICS = [['weight', '체중', 'kg'], ['muscle', '골격근량', 'kg'], ['fat', '체지방', '%'], ['waist', '허리', 'cm'],
  ['chest', '가슴', 'cm'], ['arm', '팔', 'cm'], ['thigh', '허벅지', 'cm'], ['hip', '엉덩이', 'cm'], ['calf', '종아리', 'cm']];
export const EXTRA = ['chest', 'arm', 'thigh', 'hip', 'calf']; // 부위 치수 (허리는 기존 waist 필드 그대로)
const RANGES = [[28, '4주'], [90, '3개월'], [0, '전체']];
const ui = { k: 'weight', days: 90 };
const r1 = (x) => Math.round(x * 10) / 10;

// 증가 속도 게이지: 목표 구간을 칠하고 지금 속도를 점으로
function paceGauge(t, goal) {
  const cut = goal === '체력';
  const lo = Math.min(t.lo, t.hi), hi = Math.max(t.lo, t.hi);
  const span = hi - lo;
  const a = Math.min(lo - span * 1.5, t.rate - span * 0.3), b = Math.max(hi + span * 1.5, t.rate + span * 0.3);
  const pct = (v) => ((v - a) / (b - a)) * 100;
  const state = t.verdict === 'ok' ? ['ok', '적정'] : (t.verdict === 'slow') !== cut ? ['warn', '느림'] : ['warn', '빠름'];
  const sign = t.rate > 0 ? '+' : '';
  const tail = trendText(t, goal).split('→ ')[1] ?? '';
  return `<div class="pace">
    <div class="row"><span class="muted small">${cut ? '체중 감소' : '체중 증가'} 속도 · 최근 4주</span><span class="status ${state[0]}"><i></i>${state[1]}</span></div>
    <p class="hero">${sign}${t.rate}<small> kg/주</small></p>
    <div class="gauge" role="img" aria-label="목표 ${lo}~${hi}kg/주, 지금 ${t.rate}kg/주">
      <span class="zone" style="left:${pct(lo)}%;width:${pct(hi) - pct(lo)}%"></span><span class="dot ${state[0]}" style="left:${pct(t.rate)}%"></span></div>
    <div class="gauge-l small muted"><span style="left:${pct(lo)}%">${lo}</span><span style="left:${pct(hi)}%">${hi}</span></div>
    <p class="small muted">목표 구간 ${lo}~${hi}kg/주 (체중의 ${cut ? '0.5~1%' : '0.25~0.5%'}). ${esc(tail)}</p></div>`;
}

export function bodyCard(s) {
  const body = s.body.slice().sort((a, b) => a.date.localeCompare(b.date));
  if (!body.length) return '';
  const since = ui.days ? Date.now() - ui.days * 864e5 : 0;
  const inRange = body.filter((b) => +new Date(b.date) >= since);
  const t = weightTrend(s.body, s.settings.goal);
  // 부위 치수는 한 번이라도 적은 것만 타일로
  const shown = METRICS.filter(([k]) => !EXTRA.includes(k) || body.some((b) => b[k] != null));
  if (!shown.some(([k]) => k === ui.k)) ui.k = 'weight';
  const tiles = shown.map(([k, name, u]) => {
    const all = body.filter((b) => b[k] != null);
    const vals = inRange.filter((b) => b[k] != null).map((b) => b[k]);
    const last = all.at(-1)?.[k];
    const d = vals.length >= 2 ? r1(vals.at(-1) - vals[0]) : null;
    return `<button class="tile ${ui.k === k ? 'on' : ''}" data-act="bodyMetric" data-k="${k}" ${last == null ? 'disabled' : ''}>
      <span class="small muted">${name}</span><b>${last ?? '–'}<small>${last == null ? '' : u}</small></b>
      <span class="small muted">${d == null ? '변화 없음' : `${d > 0 ? '▲' : d < 0 ? '▼' : ''} ${Math.abs(d)}${u}`}</span>${sparkline(vals)}</button>`;
  }).join('');
  const [, name, u] = METRICS.find(([k]) => k === ui.k);
  const pts = inRange.filter((b) => b[ui.k] != null).map((b) => ({ t: b.date, v: b[ui.k] }));
  return `<section class="card"><div class="row"><h3>몸 변화</h3>
      <div class="seg-s">${RANGES.map(([d, l]) => `<button class="${ui.days === d ? 'on' : ''}" data-act="bodyRange" data-d="${d}">${l}</button>`).join('')}</div></div>
    ${t ? paceGauge(t, s.settings.goal) : '<p class="muted small">체중을 1주 넘게 3번 이상 적으면 늘어나는 속도를 알려줘.</p>'}
    <div class="tiles">${tiles}</div>
    <p class="label">${name}</p>${lineChart(pts, u, { empty: '이 기간엔 기록이 2개 미만이야.' })}</section>`;
}

export const bodyActions = {
  bodyMetric({ k }) { ui.k = k; render(); },
  bodyRange({ d }) { ui.days = Number(d); render(); },
};
