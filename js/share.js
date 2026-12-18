// 다른 앱(인스타 등)에서 공유한 링크, 인스타 저장 목록 내보내기 → 레시피 가져오기 요청
export const normUrl = (u) => {
  try {
    const x = new URL(u);
    if (/(^|\.)instagram\.com$/.test(x.hostname)) {
      const m = x.pathname.match(/^\/(?:[^/]+\/)?(p|reel|reels|tv)\/([\w-]+)/);
      if (m) return `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/`;
    }
    x.hash = '';
    for (const k of [...x.searchParams.keys()]) if (/^(utm_|igsh|si$|fbclid)/.test(k)) x.searchParams.delete(k);
    return x.toString();
  } catch { return null; }
};

// 아무 글에서나 링크만 뽑음 (공유 텍스트, 저장 목록 JSON·HTML 모두)
export function extractUrls(text, onlyInsta = false) {
  const out = [];
  for (const m of String(text ?? '').matchAll(/https?:\/\/[^\s"'<>\\]+/g)) {
    const u = normUrl(m[0].replace(/[).,]+$/, ''));
    if (!u || out.includes(u)) continue;
    if (onlyInsta && !/instagram\.com\/(p|reel|tv)\//.test(u)) continue;
    out.push(u);
  }
  return out;
}

// 이미 요청했거나 레시피북에 있는 링크는 뺌 (못 가져온 링크는 캡션 붙여 다시 보낼 수 있게 둠)
export function newUrls(state, urls) {
  const seen = new Set([
    ...(state.aiReqs ?? []).filter((r) => r.type === 'import' && r.status !== 'cancel' && !needsCaption(r)).flatMap((r) => {
      const failed = new Set((r.result?.failed ?? []).map((f) => f.url));
      return (r.urls ?? []).filter((u) => !failed.has(u));
    }),
    ...(state.recipes ?? []).map((r) => r.source).filter(Boolean),
  ]);
  return [...new Set(urls)].filter((u) => !seen.has(u));
}

// 요청 하나에 링크 10개까지. photo=스크린샷도 같이 보냄(링크 없어도 됨)
export function importRequests(urls, uid, now = new Date(), text = '', photo = 0) {
  const out = [];
  const one = urls.length <= 1;
  for (let i = 0; i < Math.max(urls.length, photo || (text && !urls.length) ? 1 : 0); i += 10) out.push({ id: uid(), type: 'import', urls: urls.slice(i, i + 10), ...(text && one ? { text: String(text).slice(0, 6000) } : {}), ...(photo && one ? { photo: true, ...(photo > 1 ? { photos: photo } : {}) } : {}), createdAt: now.toISOString(), status: 'queued' });
  return out;
}

// 링크 말고 캡션·댓글 글(링크 뺀 20자 이상)이나 스크린샷이 있어야 AI가 읽을 수 있음 (인스타는 서버에서 못 읽음)
export const hasContent = (r) => !!r.photo || String(r.text ?? '').replace(/https?:\/\/\S+/g, '').trim().length >= 20;
export const STALE_MS = 12 * 3600e3;
export const needsCaption = (r, now = Date.now()) => r.type === 'import' && (r.status === 'queued' || r.status === 'sent') && !hasContent(r) && now - Date.parse(r.createdAt) >= STALE_MS;

// 직접 입력 재료: 한 줄에 "이름 양 단위" (예: 닭가슴살 200 g, 계란 2개). 양 없으면 0
export function parseUses(text) {
  return String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*([^\d\s]*)$/);
    return m ? { name: m[1].trim(), qty: Number(m[2]), unit: m[3] || '개' } : { name: l, qty: 0, unit: '개' };
  });
}

// 결과 레시피를 레시피북에 넣음 (같은 링크면 건너뜀). 넣은 개수 반환
export function addImported(state, result, uid) {
  const book = (state.recipes ??= []);
  let n = 0;
  for (const r of result?.recipes ?? []) {
    if (r.source && book.some((x) => x.source === r.source)) continue;
    book.push({ ...r, id: uid(), imported: true });
    n++;
  }
  return n;
}
