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

export function snapView(root) {
  const list = keyed(root), open = new Map();
  let anchor = null;
  for (const { el, k } of list) {
    if (el.tagName === 'DETAILS') open.set(k, el.open);
    const r = el.getBoundingClientRect();
    if (r.bottom > 0 && (!anchor || Math.abs(r.top) < Math.abs(anchor.top))) anchor = { k, top: r.top };
  }
  return { open, anchor };
}

// 그린 뒤: 펼침 상태 되돌리고, 기억한 덩어리가 원래 높이에 오게 스크롤만큼 반환 (못 찾으면 0)
export function restoreView(root, snap) {
  let dy = 0;
  for (const { el, k } of keyed(root)) {
    if (el.tagName === 'DETAILS' && snap.open.has(k) && el.open !== snap.open.get(k)) el.open = snap.open.get(k);
    if (snap.anchor?.k === k) dy = el.getBoundingClientRect().top - snap.anchor.top;
  }
  return dy;
}
