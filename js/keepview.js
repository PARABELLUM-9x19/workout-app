// 같은 화면을 다시 그려도 펼친 목록·보던 자리 유지.
// 동기화·AI 결과 확인이 15초마다 #main을 통째로 다시 그리는데, 그때 <details>가 접히고
// 그만큼 아래 내용이 올라가 화면이 들썩였음. 다시 그리기 전에 펼침 상태와 화면 맨 위 근처 덩어리를 기억했다가 맞춤
const SEL = 'section, details, form[data-submit], h1, h3';
// 숫자(개수)는 바뀌어도 같은 덩어리로 봄 ("못 가져온 링크 2개" = "못 가져온 링크 3개")
const label = (el) => (el.dataset?.fold || el.dataset?.submit || (el.querySelector?.('summary, h3, h1') ?? el).textContent || '').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 40);
function keyed(root) {
  const seen = new Map();
  return [...root.querySelectorAll(SEL)].map((el) => {
    const k = `${el.tagName}:${label(el)}`, n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    return { el, k: `${k}#${n}` };
  });
}

// 적다 만 입력칸 (이름 있는 것만). 다시 그려도 지워지지 않게 값·포커스를 기억했다가 되돌림
const fieldDirty = (el) => (el.type === 'checkbox' || el.type === 'radio' ? el.checked !== el.defaultChecked
  : el.tagName === 'SELECT' ? [...el.options].some((o) => o.selected !== o.defaultSelected)
  : el.value !== el.defaultValue);
const named = (root) => [...root.querySelectorAll('input[name], textarea[name], select[name]')].filter((el) => el.name && el.type !== 'file' && el.type !== 'hidden');
export function snapView(root) {
  const list = keyed(root), open = new Map();
  const fields = new Map(), act = globalThis.document?.activeElement;
  let focus = null;
  for (const el of named(root)) {
    const k = el.type === 'radio' ? `${el.name}=${el.value}` : el.name;
    if (fieldDirty(el)) fields.set(k, el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value);
    if (el === act) focus = { k, s: el.selectionStart, e: el.selectionEnd };
  }
  let anchor = null;
  for (const { el, k } of list) {
    if (el.tagName === 'DETAILS') open.set(k, el.open);
    const r = el.getBoundingClientRect();
    if (r.bottom > 0 && (!anchor || Math.abs(r.top) < Math.abs(anchor.top))) anchor = { k, top: r.top };
  }
  return { open, anchor, fields, focus };
}

// 그린 뒤: 펼침 상태 되돌리고, 기억한 덩어리가 원래 높이에 오게 스크롤만큼 반환 (못 찾으면 0)
export function restoreView(root, snap) {
  let dy = 0;
  for (const el of named(root)) {
    const k = el.type === 'radio' ? `${el.name}=${el.value}` : el.name;
    if (snap.fields?.has(k)) { if (el.type === 'checkbox' || el.type === 'radio') el.checked = snap.fields.get(k); else el.value = snap.fields.get(k); }
    if (snap.focus?.k === k) { el.focus({ preventScroll: true }); try { el.setSelectionRange(snap.focus.s, snap.focus.e); } catch {} }
  }
  for (const { el, k } of keyed(root)) {
    if (el.tagName === 'DETAILS' && snap.open.has(k) && el.open !== snap.open.get(k)) el.open = snap.open.get(k);
    if (snap.anchor?.k === k) dy = el.getBoundingClientRect().top - snap.anchor.top;
  }
  return dy;
}

// 다시 그릴 내용이 지금 화면과 똑같으면 아예 안 건드림 (동기화·AI 확인이 15초마다 그려도 화면·스크롤바가 가만히 있게).
// 입력칸에 적다 만 글자·고친 선택이 있으면 예전처럼 다시 그림
const dirty = (el) => (el.type === 'checkbox' || el.type === 'radio' ? el.checked !== el.defaultChecked
  : el.tagName === 'SELECT' ? [...el.options].some((o) => o.selected !== o.defaultSelected)
  : el.type !== 'file' && el.value !== el.defaultValue);
export function sameView(root, next) {
  const a = root.childNodes, b = next.childNodes;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!a[i].isEqualNode(b[i])) return false;
  return ![...root.querySelectorAll('input, textarea, select')].some(dirty);
}
