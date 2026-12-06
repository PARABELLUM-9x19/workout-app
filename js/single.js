// 창 하나만 쓰기: 마지막으로 연 창이 주인. 이전 창은 저장·동기화를 멈추고 읽기 전용 (오래된 창이 예전 기록으로 덮어쓰는 것 막기)
// localStorage에 주인 창 id를 적어둠 → 다른 창은 storage 이벤트로 알고, 저장 직전·화면 다시 볼 때도 확인
const KEY = 'workout-app/active';
const me = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
let off = false, flushing = false, onLost = () => {};
const owner = () => (typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY));

// 이 창을 주인으로 (처음 열 때, '여기서 계속하기' 누를 때)
export function claim() { off = false; if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, me); }
export const setOnLost = (fn) => (onLost = fn);

// 아직 주인인지 확인. 다른 창이 가져갔으면 읽기 전용으로 바꿈
export function check() {
  if (flushing) return true;
  if (!off && owner() && owner() !== me) lose();
  return !off;
}

function lose() {
  // 입력하던 글자는 버리지 않고 저장한 뒤 멈춤 (blur → change → 저장). 이 창이 방금까지 주인이라 디스크 기록과 같음
  flushing = true;
  try { if (typeof document !== 'undefined') document.activeElement?.blur?.(); } finally { flushing = false; }
  off = true;
  onLost();
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === KEY) check(); });
  window.addEventListener('pageshow', check);
}
