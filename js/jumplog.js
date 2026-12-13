// 화면이 혼자 들썩일 때 원인 찍기: 주소 끝에 ?jump 붙여 열면 왼쪽 아래 작은 칸에 기록.
// 손 안 댔는데 스크롤이 움직이거나 페이지 높이가 바뀌면, 그 직전에 무슨 일(다시 그림·건너뜀)이 있었는지 같이 적음
export const on = typeof location !== 'undefined' && /[?&]jump\b/.test(location.search);
const lines = [];
let box = null, lastInput = 0, lastY = 0, lastH = 0, lastEv = { what: '', t: 0 };

const now = () => Math.round(performance.now());
export function why(dt, what) { return dt < 600 ? what : '?'; }
function add(s) {
  const d = new Date(), hms = `${d.getMinutes()}:${String(d.getSeconds()).padStart(2, '0')}`;
  lines.push(`${hms} ${s}`);
  if (lines.length > 40) lines.shift();
  if (box) box.querySelector('pre').textContent = lines.slice(-8).join('\n');
}
// render()가 부름: 'draw' = 다시 그림, 'skip' = 똑같아서 안 건드림
export function mark(what) { if (on) { lastEv = { what, t: now() }; if (what === 'draw') add('다시 그림'); } }

export function start() {
  if (!on || box) return;
  box = document.createElement('div');
  box.id = 'jumplog';
  box.innerHTML = '<pre></pre><button type="button" aria-label="기록 복사">📋</button>';
  document.body.append(box);
  box.querySelector('button').onclick = () => navigator.clipboard?.writeText(lines.join('\n')).then(() => add('복사함'));
  for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => { lastInput = now(); }, { passive: true, capture: true });
  lastY = scrollY; lastH = document.documentElement.scrollHeight;
  addEventListener('scroll', () => {
    const dy = Math.round(scrollY - lastY);
    lastY = scrollY;
    if (Math.abs(dy) > 1 && now() - lastInput > 600) add(`스크롤 ${dy > 0 ? '+' : ''}${dy} ← ${why(now() - lastEv.t, lastEv.what)}`);
  }, { passive: true });
  new ResizeObserver(() => {
    const h = document.documentElement.scrollHeight;
    if (h !== lastH) { add(`높이 ${lastH}→${h} ← ${why(now() - lastEv.t, lastEv.what)}`); lastH = h; }
  }).observe(document.body);
  add('기록 시작');
}
