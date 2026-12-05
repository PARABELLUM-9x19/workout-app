// 앱 상태와 공용 화면 도우미
import { load, save } from './db.js';

export const store = { state: load() };
let renderFn = () => {};
export const setRender = (fn) => (renderFn = fn);
export const render = () => renderFn();
let afterCommit = () => {};
export const setAfterCommit = (fn) => (afterCommit = fn);
export const commit = () => { save(store.state); renderFn(); afterCommit(); };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const exById = (id) => store.state.exercises.find((e) => e.id === id);
export const exName = (id) => exById(id)?.name ?? '(삭제된 종목)';
export const active = () => store.state.workouts.find((w) => !w.finished);
export const unit = () => store.state.settings.unit;
export const go = (hash) => { location.hash = hash; };

export const fmtDate = (iso) => new Date(iso).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', weekday: 'short' });
export const fmtDur = (ms) => {
  const m = Math.floor(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`;
};
export const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
export const today = () => {
  const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10);
};

export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2600);
}

export function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function lineChart(values, label) {
  if (values.length < 2) return '<p class="muted">기록이 2번 이상 쌓이면 그래프가 나와.</p>';
  const W = 300, H = 110, P = 8;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const xy = values.map((v, i) => [P + (i * (W - 2 * P)) / (values.length - 1), H - P - ((v - min) * (H - 2 * P)) / span]);
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(label)}">
    <polyline points="${xy.map((p) => p.join(',')).join(' ')}" />
    ${xy.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5" />`).join('')}</svg>
    <div class="row muted small"><span>${min}</span><span>${label}</span><span>${max}</span></div>`;
}

export const bar = (pct, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;

// 세트 표시: 종목 기록 방식에 맞게
export function fmtSet(ex, s, short = false) {
  const kind = ex?.kind ?? 'w';
  if (kind === 't') return `${s.r}초`;
  if (kind === 'r') return s.w ? `${s.r}회 +${s.w}` : `${s.r}회`;
  return short ? `${s.w}×${s.r}` : `${s.w}${unit()} × ${s.r}`;
}
export const fmtTarget = (ex, t) => `${t.sets}세트 × ${t.reps}${ex?.kind === 't' ? '초' : '회'}`;
