// 진입점: 화면 전환과 이벤트 연결
import { store, setRender, setAfterCommit, toast } from './store.js';
import { sync, scheduleSync } from './sync.js';
import { pickerOpen, pickerView, pickerActions } from './views/picker.js';
import { todayView, workoutActions, afterRender } from './views/workout.js';
import { historyView, historyActions } from './views/history.js';
import { routinesView, routineEditView, routineActions } from './views/routines.js';
import { exercisesView, exerciseView, exerciseActions } from './views/exercises.js';
import { statsView, statsActions } from './views/stats.js';
import { meView, meActions } from './views/me.js';
import { setupActions } from './views/setup.js';
import { coachView, coachActions } from './views/coach.js';
import { intervalView, intervalActions } from './views/interval.js';

const actions = { ...pickerActions, ...workoutActions, ...historyActions, ...routineActions, ...exerciseActions, ...statsActions, ...meActions, ...setupActions, ...coachActions, ...intervalActions };
const $main = document.getElementById('main');

const routes = {
  today: todayView, history: historyView, routines: routinesView, routine: routineEditView,
  stats: statsView, coach: coachView, me: meView, exercises: exercisesView, exercise: exerciseView, interval: intervalView,
};
const tabOf = { interval: 'today', routine: 'routines', exercises: 'me', exercise: 'me' };

function render() {
  const [name, arg] = location.hash.slice(1).split('/');
  const route = routes[name] ? name : 'today';
  $main.innerHTML = pickerOpen() ? pickerView() : routes[route](arg);
  const tab = tabOf[route] ?? route;
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.hash === `#${tab}`));
  afterRender();
}
setRender(render);

const run = (name, el, extra) => {
  try { actions[name]?.(el.dataset, extra ?? el); } catch (e) { console.error(e); toast(`오류: ${e.message}`); }
};
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('button[data-act]');
  if (el) { ev.preventDefault(); run(el.dataset.act, el); }
});
document.addEventListener('input', (ev) => { if (ev.target.dataset.input) run(ev.target.dataset.input, ev.target); });
document.addEventListener('change', (ev) => { if (ev.target.dataset.change) run(ev.target.dataset.change, ev.target); });
document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  run(ev.target.dataset.submit, ev.target, new FormData(ev.target));
  ev.target.reset?.();
});
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
render();

// 기록 동기화: 열 때, 다시 볼 때, 바뀐 뒤 4초
setAfterCommit(scheduleSync);
sync();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
window.addEventListener('online', () => sync());

// 브라우저가 저장 공간을 임의로 비우지 않게 요청
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
