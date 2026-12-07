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
    ...(state.aiReqs ?? []).filter((r) => r.type === 'import').flatMap((r) => {
      const failed = new Set((r.result?.failed ?? []).map((f) => f.url));
      return (r.urls ?? []).filter((u) => !failed.has(u));
    }),
    ...(state.recipes ?? []).map((r) => r.source).filter(Boolean),
  ]);
  return [...new Set(urls)].filter((u) => !seen.has(u));
}

// 요청 하나에 링크 10개까지
export function importRequests(urls, uid, now = new Date(), text = '') {
  const out = [];
  for (let i = 0; i < urls.length; i += 10) out.push({ id: uid(), type: 'import', urls: urls.slice(i, i + 10), ...(text && urls.length === 1 ? { text: text.slice(0, 2000) } : {}), createdAt: now.toISOString(), status: 'queued' });
  return out;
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
