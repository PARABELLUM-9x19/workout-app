// 앱 상태와 공용 화면 도우미
import { load, save } from './db.js';

export const store = { state: load() };
let renderFn = () => {};
export const setRender = (fn) => (renderFn = fn);
// 같은 폰에 앱이 두 군데(설치 앱 + 브라우저 탭 등) 떠 있으면, 오래 켜둔 쪽이 예전 기록을 그대로 저장·동기화해서
// 다른 쪽이 넣은 기록을 지워버림. 저장된 게 더 최신이면 그걸로 바꿔 끼움
export function refresh() {
  const disk = load();
  if ((disk.savedAt || '') <= (store.state.savedAt || '')) return false;
  store.state = disk;
  return true;
}
// 글자 입력 중엔 다시 그리지 않음 (동기화 등이 그리면 입력칸이 새로 생겨 키보드가 닫히고 화면이 밀려 엉뚱한 버튼이 눌림).
// 입력이 끝나면 그 뒤에 그림. 바로 그리면 막 누른 버튼이 사라져 클릭이 안 먹으니 잠깐 기다림
let deferred = false;
export const render = () => {
  const a = typeof document !== 'undefined' && document.activeElement;
  if (a?.matches?.('input:not([type=file]):not([type=checkbox]):not([type=radio]), textarea') && a.closest('#main')) {
    if (!deferred) { deferred = true; a.addEventListener('blur', () => setTimeout(() => { deferred = false; renderFn(); }, 300), { once: true }); }
    return;
  }
  renderFn();
};
let afterCommit = () => {};
export const setAfterCommit = (fn) => (afterCommit = fn);
export const commit = () => { save(store.state); renderFn(); afterCommit(); };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// AI 처리 카드 묶음: 평소엔 접고 건수·대기·확인 안 한 것만 보여줌. 펼친 상태는 다시 그려도 유지 (app.js toggle)
export const foldOpen = new Set();
export function aiFold(key, title, cards, { wait = 0, fresh = 0 } = {}) {
  if (!cards.length) return '';
  return `<details class="card ai-fold" data-fold="${key}" ${foldOpen.has(key) ? 'open' : ''}><summary><b>${title} ${cards.length}건</b>${wait ? `<span class="status warn"><i></i>대기 ${wait}</span>` : ''}${fresh ? `<span class="tag new">새 ${fresh}</span>` : ''}</summary>${cards.join('')}</details>`;
}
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

export function toast(msg, undo) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  if (undo) { // 되돌리기 버튼 달린 토스트는 조금 더 오래
    const b = document.createElement('button'); b.className = 'link'; b.textContent = '되돌리기';
    b.onclick = () => { el.classList.remove('show'); undo(); };
    el.append(' ', b);
  }
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), undo ? 6000 : 2600);
}

// 운동 기록 삭제: 확인 한 번 더 + 몇 초간 되돌리기. 수정 중이던 기록은 원래대로 돌려서 보관
export function removeWorkout(wo) {
  if (!confirm('이 날 운동 기록이 통째로 사라져. 삭제할까?')) return false;
  const s = store.state;
  if (wo.orig) { Object.assign(wo, wo.orig, { finished: true }); delete wo.orig; }
  const i = s.workouts.indexOf(wo);
  s.workouts.splice(i, 1);
  commit();
  toast('기록 삭제했어', () => { s.workouts.splice(Math.min(i, s.workouts.length), 0, wo); commit(); toast('되돌렸어'); });
  return true;
}

export function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// 시간축 추이 그래프: 2px 선 + 옅은 면, 가로 눈금 3개(왼쪽 값), 처음·끝 날짜, 마지막 점만 표시.
// 손가락으로 누르거나 끌면 그 날짜 값이 뜸 (app.js의 pointer 처리)
export function lineChart(points, unitLabel, { h = 150, empty = '기록이 2번 이상 쌓이면 그래프가 나와.' } = {}) {
  const pts = points.filter((p) => p.v != null && !Number.isNaN(p.v));
  if (pts.length < 2) return `<p class="muted small">${empty}</p>`;
  const W = 320, L = 34, R = 8, T = 10, B = 22;
  const ts = pts.map((p) => +new Date(p.t));
  let min = Math.min(...pts.map((p) => p.v)), max = Math.max(...pts.map((p) => p.v));
  const pad = (max - min) * 0.15 || Math.max(Math.abs(max) * 0.02, 0.5);
  min -= pad; max += pad;
  const t0 = Math.min(...ts), t1 = Math.max(...ts), tspan = t1 - t0 || 1;
  const x = (t) => L + ((t - t0) / tspan) * (W - L - R), y = (v) => T + (1 - (v - min) / (max - min)) * (h - T - B);
  const xy = pts.map((p, i) => [x(ts[i]), y(p.v)].map((n) => Math.round(n * 10) / 10));
  const nice = (v) => (Math.abs(max - min) < 5 ? Math.round(v * 10) / 10 : Math.round(v));
  const grid = [0, 0.5, 1].map((f) => { const v = min + (max - min) * f; return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${nice(v)}</text>`; }).join('');
  const md = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const [lx, ly] = xy.at(-1);
  const data = esc(JSON.stringify(pts.map((p, i) => [xy[i][0], xy[i][1], md(ts[i]), p.v])));
  return `<div class="chartbox"><svg viewBox="0 0 ${W} ${h}" class="chart" role="img" aria-label="${esc(unitLabel)} 추이, ${pts[0].v}에서 ${pts.at(-1).v}" data-pts="${data}" data-unit="${esc(unitLabel)}">
    <g class="grid">${grid}</g>
    <path class="area" d="M${xy[0][0]},${h - B} L${xy.map((p) => p.join(',')).join(' L')} L${lx},${h - B} Z"/>
    <polyline points="${xy.map((p) => p.join(',')).join(' ')}"/>
    <circle class="last" cx="${lx}" cy="${ly}" r="4"/>
    <g class="axis"><text x="${L}" y="${h - 6}">${md(t0)}</text><text x="${W - R}" y="${h - 6}" text-anchor="end">${md(t1)}</text></g>
    <g class="hover" hidden><line y1="${T}" y2="${h - B}"/><circle r="4"/></g></svg><div class="tip-pop" hidden></div></div>`;
}

// 작은 추이 선 (타일용): 축·눈금 없이 모양만
export function sparkline(values) {
  if (values.length < 2) return '<svg class="spark" viewBox="0 0 100 28"></svg>';
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(i * 100) / (values.length - 1)},${(24 - ((v - min) / span) * 20).toFixed(1)}`);
  return `<svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.join(' ')}"/></svg>`;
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
