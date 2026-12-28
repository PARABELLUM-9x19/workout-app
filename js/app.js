// 진입점: 화면 전환과 이벤트 연결
import { store, setRender, setAfterCommit, toast, foldOpen, refresh, commit, today } from './store.js';
import { sync, scheduleSync } from './sync.js';
import { KEY, load } from './db.js';
import { rotate } from './rotate.js';
import { switchToPpl, dedupePpl } from './ppl.js';
import { claim, check, setOnLost } from './single.js';
import { writeRemindMeta } from './remind.js';
import { scheduleDaily, scheduleNudges, checkApkUpdate } from './native.js';
import { pullHealth } from './health.js';
import { pickerOpen, pickerView, pickerActions } from './views/picker.js';
import { exInfoActions } from './views/exinfo.js';
import { todayView, workoutActions, afterRender } from './views/workout.js';
import { historyView, historyActions } from './views/history.js';
import { routinesView, routineEditView, routineActions } from './views/routines.js';
import { exercisesView, exerciseView, exerciseActions } from './views/exercises.js';
import { statsView, statsActions } from './views/stats.js';
import { meView, meActions } from './views/me.js';
import { setupActions } from './views/setup.js';
import { coachView, coachActions } from './views/coach.js';
import { intervalView, intervalActions } from './views/interval.js';
import { dietView, dietAddView, cookView, buildView, recipesView, pantryView, shopView, dietActions, queueImport } from './views/diet.js';
import { snapView, restoreView, sameView } from './keepview.js';
import * as jump from './jumplog.js';

const actions = { ...pickerActions, ...exInfoActions, ...workoutActions, ...historyActions, ...routineActions, ...exerciseActions, ...statsActions, ...meActions, ...setupActions, ...coachActions, ...intervalActions, ...dietActions };
const $main = document.getElementById('main');

const routes = {
  today: todayView, history: historyView, routines: routinesView, routine: routineEditView,
  stats: statsView, coach: coachView, me: meView, exercises: exercisesView, exercise: exerciseView, interval: intervalView, diet: dietView, dietadd: dietAddView, cook: cookView, recipes: recipesView, pantry: pantryView, shop: shopView, build: buildView,
};
const tabOf = { dietadd: 'diet', cook: 'diet', build: 'diet', recipes: 'diet', pantry: 'diet', shop: 'diet', interval: 'today', routine: 'me', exercises: 'me', exercise: 'me', history: 'me', stats: 'me', coach: 'me', routines: 'me' };

let drawn = null; // 마지막으로 그린 화면 (해시)
function render() {
  const [name, arg] = location.hash.slice(1).split('/');
  const route = routes[name] ? name : 'today';
  const html = pickerOpen() ? pickerView() : routes[route](arg);
  const same = drawn === location.hash, t = document.createElement('template');
  t.innerHTML = html;
  if (!same || !sameView($main, t.content)) {
    jump.mark('draw');
    const snap = same ? snapView($main) : null;
    $main.innerHTML = html;
    if (!same) { $main.classList.remove('enter'); void $main.offsetWidth; $main.classList.add('enter'); }
    if (snap) { const dy = restoreView($main, snap); if (dy) window.scrollBy(0, dy); }
  } else jump.mark('skip');
  drawn = location.hash;
  document.body.dataset.route = route;
  const tab = location.hash === '#me/fridge' ? 'diet' : tabOf[route] ?? route; // 식재료 설정은 식단에서 들어감
  document.body.dataset.tab = tab;
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.hash === `#${tab}`));
  afterRender();
}
setRender(render);
jump.start();

const run = (name, el, extra) => {
  try { actions[name]?.(el.dataset, extra ?? el); } catch (e) { console.error(e); toast(`오류: ${e.message}`); }
};
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('button[data-act]');
  if (el) { ev.preventDefault(); run(el.dataset.act, el); }
});
// 접은 묶음 펼침 상태 기억 (toggle은 버블링 안 돼서 capture)
document.addEventListener('toggle', (ev) => { const k = ev.target.dataset?.fold; if (k) foldOpen[ev.target.open ? 'add' : 'delete'](k); }, true);
document.addEventListener('input', (ev) => { if (ev.target.dataset.input) run(ev.target.dataset.input, ev.target); });
document.addEventListener('change', (ev) => { if (ev.target.dataset.change) run(ev.target.dataset.change, ev.target); });
document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  run(ev.target.dataset.submit, ev.target, new FormData(ev.target));
  ev.target.reset?.();
});
// 그래프 누르거나 끌면 가장 가까운 날짜 값 표시
function scrub(ev) {
  const svg = ev.target.closest?.('svg.chart[data-pts]');
  if (!svg) return;
  const pts = JSON.parse(svg.dataset.pts);
  const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
  const vx = ((ev.clientX - r.left) / r.width) * vb.width;
  const p = pts.reduce((a, b) => (Math.abs(b[0] - vx) < Math.abs(a[0] - vx) ? b : a));
  const g = svg.querySelector('.hover'); g.hidden = false;
  g.querySelector('line').setAttribute('x1', p[0]); g.querySelector('line').setAttribute('x2', p[0]);
  g.querySelector('circle').setAttribute('cx', p[0]); g.querySelector('circle').setAttribute('cy', p[1]);
  const tip = svg.nextElementSibling; tip.hidden = false;
  tip.textContent = `${p[2]} · ${p[3]}${svg.dataset.unit}`;
  tip.style.left = `${Math.min(Math.max((p[0] / vb.width) * 100, 12), 88)}%`;
}
document.addEventListener('pointerdown', scrub);
document.addEventListener('pointermove', (ev) => { if (ev.buttons || ev.pointerType === 'mouse') scrub(ev); });

// 다른 앱 공유 메뉴로 들어온 링크 (manifest share_target) → 레시피 가져오기
{
  const q = new URLSearchParams(location.search);
  if (q.has('url') || q.has('text')) {
    history.replaceState(null, '', `${location.pathname}#recipes`);
    const n = queueImport([q.get('url'), q.get('text'), q.get('title')].filter(Boolean).join(' '));
    setTimeout(() => toast(n ? '레시피 가져오기에 넣었어' : '링크가 없거나 이미 넣은 링크야'), 300);
  }
}

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
// 보던 화면 기억: 앱이 백그라운드에서 종료돼 다시 떠도 같은 화면·스크롤로 복귀 (6시간 넘으면 홈)
const VIEW_KEY = 'fitlog-lastview';
const saveView = () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify({ h: location.hash, y: window.scrollY, t: Date.now() })); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveView(); });
window.addEventListener('pagehide', saveView);
window.addEventListener('hashchange', saveView);
let restoreY = 0;
try {
  const v = JSON.parse(localStorage.getItem(VIEW_KEY) || 'null');
  if (v && !location.hash && !location.search && Date.now() - v.t < 6 * 3600e3) { history.replaceState(null, '', v.h || location.pathname); restoreY = v.h === '#build' ? 0 : v.y || 0; }
} catch {}
// 새로 연 창이 주인. 이전 창은 가림막 띄우고 저장·동기화 멈춤 → '여기서 계속하기' 누르면 최신 기록 불러와서 다시 주인
claim();
const $away = document.getElementById('away');
setOnLost(() => { $away.hidden = false; document.body.classList.add('away'); });
$away.querySelector('button').addEventListener('click', () => {
  claim();
  store.state = load();
  $away.hidden = true; document.body.classList.remove('away');
  render(); sync();
});
// 4주마다 고립 종목 교체 (열 때, 다시 볼 때)
const rotateNow = () => { const sw = switchToPpl(store.state); if (sw) toast('운동을 3분할 순환(밀기→당기기→하체)으로 바꿨어'); const dd = dedupePpl(store.state); return (rotate(store.state, today()) || sw || dd) && commit(); };
render();
if (restoreY) requestAnimationFrame(() => window.scrollTo(0, restoreY));
rotateNow();

// 기록 동기화: 열 때, 다시 볼 때, 바뀐 뒤 4초
setAfterCommit(() => { scheduleSync(); writeRemindMeta(store.state).catch(() => {}); scheduleDaily(store.state); scheduleNudges(store.state); });
writeRemindMeta(store.state).catch(() => {});
scheduleDaily(store.state);
scheduleNudges(store.state);
checkApkUpdate();
const pullHealthNow = () => pullHealth(store.state).then((c) => c && commit());
pullHealthNow();
sync();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && check()) { if (refresh()) render(); rotateNow(); sync(); pullHealthNow(); } });
window.addEventListener('storage', (e) => { if (e.key === KEY && refresh()) render(); }); // 다른 창에서 저장함
window.addEventListener('online', () => sync());

// 브라우저가 저장 공간을 임의로 비우지 않게 요청
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
