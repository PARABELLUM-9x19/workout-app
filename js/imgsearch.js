// 재료 아이콘용 사진 찾기: 키 없이 되는 위키백과(한국어)·위키미디어 공용 사진 검색 → 고르면 emojify.js가 아이콘으로 만듦
const api = (host, params) => fetch(`https://${host}/w/api.php?${new URLSearchParams({ format: 'json', origin: '*', ...params })}`).then((r) => r.json());
const pagesOf = (d) => Object.values(d?.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

// 검색어 → 사진 주소 최대 15개 (위키백과 문서 대표 사진 먼저, 그다음 공용 사진은 영어 문서 이름으로 더 찾음)
export async function searchImages(q, fetcher = api) {
  q = String(q ?? '').trim();
  if (!q) return [];
  const wiki = await fetcher('ko.wikipedia.org', { action: 'query', generator: 'search', gsrsearch: q, gsrlimit: '6', prop: 'pageimages|langlinks', piprop: 'thumbnail', pithumbsize: '240', lllang: 'en' }).catch(() => null);
  const wp = pagesOf(wiki), en = wp.find((p) => p.langlinks?.[0]?.['*'])?.langlinks[0]['*'];
  const commons = await fetcher('commons.wikimedia.org', { action: 'query', generator: 'search', gsrsearch: `${en || q} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '12', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '240' }).catch(() => null);
  const urls = [...wp.map((p) => p.thumbnail?.source), ...pagesOf(commons).map((p) => p.imageinfo?.[0]?.thumburl)].filter(Boolean);
  return [...new Set(urls)].slice(0, 15);
}

