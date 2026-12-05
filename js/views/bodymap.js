// 근육 회복 지도 (앞·뒤 실루엣, 부위별 색) — 플랜핏·짐워크식 부위 분석 화면 참고
// 왼쪽 반만 그리고 좌우 대칭으로 복사, 가운데 근육은 따로
const ARM = '<path d="M22 59C25 54 30 52 33 53C33 62 31 72 27 77C24 77 21 74 20 70C20 66 21 62 22 59Z"/><path d="M20 80C23 78 27 79 28 81C27 90 24 100 21 106C18 106 16 104 16 101C16 93 17 86 20 80Z"/>';
const DELT = '<path d="M36 38C29 37 23 40 21 47C20 51 21 55 23 57C26 52 30 49 35 48Z"/>';
const CALF = '<path d="M39 152C42 150 46 151 47 153C47 165 46 178 44 186L41 186C39 176 38 163 39 152Z"/>';
const SHAPES = {
  front: {
    어깨: [DELT],
    가슴: ['<path d="M37 40C42 39 47 39 49 40L49 56C44 58 39 57 36 53C35 48 35 44 37 40Z"/>'],
    팔: [ARM],
    코어: ['', '<path d="M41 60C46 59 54 59 59 60C60 72 59 86 57 97C53 99 47 99 43 97C41 86 40 72 41 60Z"/>'],
    하체: ['<path d="M38 104C43 103 47 104 49 106L48 142C45 146 41 146 39 142C37 130 36 116 38 104Z"/>' + CALF],
  },
  back: {
    어깨: [DELT],
    등: ['', '<path d="M36 40C42 38 58 38 64 40C66 52 62 66 56 80L44 80C38 66 34 52 36 40Z"/>'],
    팔: [ARM],
    코어: ['', '<path d="M44 82L56 82C57 88 57 92 56 96L44 96C43 92 43 88 44 82Z"/>'],
    하체: ['<path d="M38 98C43 96 48 97 49 99L49 114C45 117 40 116 37 112C36 107 36 102 38 98Z"/><path d="M38 118C43 117 47 118 49 120L48 146C45 149 41 149 39 146C37 136 37 126 38 118Z"/>' + CALF],
  },
};
const sym = ([half = '', center = '']) => `${half}<g transform="matrix(-1 0 0 1 100 0)">${half}</g>${center}`;
// 몸 바탕 (머리·목·골반·손발)
const BASE = '<circle cx="50" cy="17" r="10"/><path d="M45 27h10l1 9H44z"/><path d="M41 98h18l-2 8H43z"/><ellipse cx="18" cy="111" rx="3.5" ry="5"/><ellipse cx="82" cy="111" rx="3.5" ry="5"/><path d="M40 187h5l1 5h-7z"/><path d="M60 187h-5l-1 5h7z"/>';

export const recColor = (pct) => (pct >= 80 ? 'var(--acc)' : pct >= 50 ? 'var(--warn)' : 'var(--danger)');

export function bodyMap(recovery) {
  const pct = Object.fromEntries(recovery.map((r) => [r.part, r.pct]));
  const fig = (side, label) => `<figure><svg viewBox="0 0 100 200" aria-hidden="true"><g fill="var(--surface2)">${BASE}</g>
    ${Object.entries(SHAPES[side]).map(([p, d]) => { const v = pct[p] ?? 100; return `<g fill="${recColor(v)}" fill-opacity="${v >= 80 ? 0.38 : 0.95}">${sym(d)}</g>`; }).join('')}</svg><figcaption>${label}</figcaption></figure>`;
  return `<div class="bodymap">${fig('front', '앞')}${fig('back', '뒤')}</div>`;
}

// 활동 링 (애플 피트니스·짐워크 #오운완 링 참고). rings: [{v, max, color}]
export function rings(list, size = 112) {
  const c = size / 2, w = 11, gap = 3;
  return `<svg class="rings" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">${list.map((r, i) => {
    const rad = c - w / 2 - i * (w + gap), len = 2 * Math.PI * rad, f = Math.min(1, r.max ? r.v / r.max : 0);
    return `<circle cx="${c}" cy="${c}" r="${rad}" fill="none" stroke="${r.color}" stroke-opacity=".18" stroke-width="${w}"/>
      <circle cx="${c}" cy="${c}" r="${rad}" fill="none" stroke="${r.color}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${len * f} ${len}" transform="rotate(-90 ${c} ${c})"/>`;
  }).join('')}</svg>`;
}
