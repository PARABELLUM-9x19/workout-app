// 회복 색 + 활동 링 (애플 피트니스·짐워크 #오운완 링 참고). 근육 그림은 js/muscles.js
export const recColor = (pct) => (pct >= 80 ? 'var(--acc)' : pct >= 50 ? 'var(--warn)' : 'var(--danger)');

// 활동 링 (애플 피트니스·짐워크 #오운완 링 참고). rings: [{v, max, color}]
export function rings(list, size = 112) {
  const c = size / 2, w = 11, gap = 3;
  return `<svg class="rings" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">${list.map((r, i) => {
    const rad = c - w / 2 - i * (w + gap), len = 2 * Math.PI * rad, f = Math.min(1, r.max ? r.v / r.max : 0);
    return `<circle cx="${c}" cy="${c}" r="${rad}" fill="none" stroke="${r.color}" stroke-opacity=".18" stroke-width="${w}"/>
      <circle cx="${c}" cy="${c}" r="${rad}" fill="none" stroke="${r.color}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${len * f} ${len}" transform="rotate(-90 ${c} ${c})"/>`;
  }).join('')}</svg>`;
}
