// 고른 사진(검색 결과·내 사진) → 3D 이모지 같은 재료 아이콘.
// 1) 제미나이 이미지 모델이 사진을 보고 Fluent 3D 이모지처럼 새로 그림 (키는 aiplan.js와 같은 것, 이 기기에만)
// 2) 키가 없거나 막히면(무료 키는 이미지 생성이 막혀 있을 수 있음) 앱에서 스티커로: 배경 지우고·색 단순하게·흰 테두리·그림자
//    스티커는 자리만 지키고, AI Horde(horde.js, 무료)가 그려오면 바꿈 (diet.js)
// 결과는 96px 투명 배경 그림(data URL). 재고·기억(비공개 동기화)에만 저장, 공개 레포엔 안 들어감
import { geminiKeys } from './aiplan.js';

export const IMG_MODELS = ['gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image', 'gemini-3.1-flash-image'];
const URL_OF = (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;
export const SIZE = 96;

export const emojiPrompt = (name) => `Redraw the main food in this photo${name ? ` (it is "${name}")` : ''} as ONE 3D emoji icon in the style of Microsoft Fluent 3D emoji:
soft glossy 3D render, simple rounded shapes, bright clean colors, gentle studio light, slightly from above.
Centered, filling about 80% of a square image. No text, no letters, no labels, no brand logos, no hands, no table.
Keep the container only if the food is normally in one (e.g. yogurt cup, bottle). Background: plain pure white (#FFFFFF), no background shadow.`;

// 응답에서 그림 한 장 꺼냄 (REST는 inlineData / inline_data 둘 다 옴)
export function pickImage(j) {
  for (const p of j?.candidates?.[0]?.content?.parts ?? []) {
    const d = p.inlineData ?? p.inline_data;
    if (!p.thought && d?.data) return { mime: d.mimeType ?? d.mime_type ?? 'image/png', data: d.data };
  }
  return null;
}

// image: { mime, data(base64) }. 모델·키 순서대로 시도. 성공 { mime, data, model, key }, 다 실패하면 throw (message에 마지막 상태)
export async function geminiEmoji(image, name, { keys = geminiKeys(), fetchImpl = fetch, timeout = 45000 } = {}) {
  if (!keys.length) throw new Error('제미나이 키 없음');
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: image.mime, data: image.data } }, { text: emojiPrompt(name) }] }],
    generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
  });
  let last = null;
  for (const model of IMG_MODELS) for (let i = 0; i < keys.length; i++) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), timeout);
    try {
      const res = await fetchImpl(URL_OF(model), { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': keys[i] }, body, signal: ac.signal });
      if (!res.ok) { last = new Error(`${res.status}`); if (res.status === 404) break; continue; } // 404: 그 모델이 없음 → 다른 키도 같음
      const img = pickImage(await res.json());
      if (img) return { ...img, model, key: i + 1 };
      last = new Error('그림 없음');
    } catch (e) { last = e; } finally { clearTimeout(t); }
  }
  throw last ?? new Error('제미나이 실패');
}

// ---------- 그림 다루기 (순수 함수: RGBA 배열) ----------
const dist = (d, i, c) => Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]);
// 가장자리 평균색
export function edgeColor(d, w, h) {
  const s = [0, 0, 0]; let n = 0;
  const add = (x, y) => { const i = (y * w + x) * 4; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; };
  for (let x = 0; x < w; x++) { add(x, 0); add(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { add(0, y); add(w - 1, y); }
  return s.map((v) => v / n);
}
// 배경 지우기: 가장자리에서 시작해 배경색과 비슷한(색 차이 합 < tol) 이어진 칸만 투명하게. 지운 비율 반환
export function floodBg(d, w, h, tol = 60, bg = edgeColor(d, w, h)) {
  const seen = new Uint8Array(w * h), st = [];
  const push = (x, y) => { const k = y * w + x; if (!seen[k] && dist(d, k * 4, bg) < tol) { seen[k] = 1; st.push(k); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  let n = 0;
  while (st.length) {
    const k = st.pop(), x = k % w, y = (k / w) | 0; n++;
    d[k * 4 + 3] = 0;
    if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
  }
  return n / (w * h);
}
// 색 단순하게: 채널마다 lv단계 + 채도 조금 올림 (스티커 느낌)
export function posterize(d, lv = 6, sat = 1.25) {
  const q = 255 / (lv - 1);
  for (let i = 0; i < d.length; i += 4) {
    const m = (d[i] + d[i + 1] + d[i + 2]) / 3;
    for (let c = 0; c < 3; c++) d[i + c] = Math.round(Math.min(255, Math.max(0, m + (d[i + c] - m) * sat)) / q) * q;
  }
}

// ---------- 브라우저 ----------
const loadImg = (src) => new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = no; im.src = src; });
const canvas = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
// 사진(주소·파일) → 가운데 정사각 캔버스 n px
export async function squareOf(src, n = 384) {
  const u = typeof src === 'string' ? src : URL.createObjectURL(src);
  try {
    const im = await loadImg(u), c = canvas(n), m = Math.min(im.width, im.height);
    c.getContext('2d').drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, n, n);
    return c;
  } finally { if (typeof src !== 'string') URL.revokeObjectURL(u); }
}
const out = (c) => { const w = c.toDataURL('image/webp', 0.82); return w.startsWith('data:image/webp') ? w : c.toDataURL('image/png'); };
// 사진 그대로 작은 아이콘(원본 칩용, 예전과 같은 JPEG)
export const rawIcon = (sq, n = 64) => { const c = canvas(n); c.getContext('2d').drawImage(sq, 0, 0, n, n); return c.toDataURL('image/jpeg', 0.72); };

// 그려온 그림(흰 배경: 제미나이 {mime,data} 또는 호드 base64 webp·주소) → 흰 배경 지워 96px
export async function cleanEmoji(pic) {
  const src = typeof pic === 'string' ? (pic.startsWith('http') ? pic : `data:image/webp;base64,${pic}`) : `data:${pic.mime};base64,${pic.data}`;
  const im = await loadImg(src), c = canvas(SIZE), g = c.getContext('2d');
  const m = Math.min(im.width, im.height);
  g.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, SIZE, SIZE);
  const id = g.getImageData(0, 0, SIZE, SIZE);
  floodBg(id.data, SIZE, SIZE, 45, [255, 255, 255]);
  g.putImageData(id, 0, 0);
  return out(c);
}

// 앱 스티커: 배경 지우기(잘 안 지워지면 둥근 네모로) → 색 단순 → 흰 테두리·그림자
export function sticker(sq) {
  const n = 80, pad = (SIZE - n) / 2, src = canvas(n), g = src.getContext('2d');
  g.drawImage(sq, 0, 0, n, n);
  const id = g.getImageData(0, 0, n, n), keep = new Uint8ClampedArray(id.data);
  const cut = floodBg(id.data, n, n, 70);
  if (cut < 0.08 || cut > 0.85) { // 배경이 복잡하거나 다 지워짐 → 둥근 네모로 자름
    id.data.set(keep);
    const r = 18;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = Math.max(r - x, x - (n - 1 - r), 0), dy = Math.max(r - y, y - (n - 1 - r), 0);
      if (dx * dx + dy * dy > r * r) id.data[(y * n + x) * 4 + 3] = 0;
    }
  }
  posterize(id.data);
  g.putImageData(id, 0, 0);
  const white = canvas(n), wg = white.getContext('2d');
  wg.drawImage(src, 0, 0); wg.globalCompositeOperation = 'source-in'; wg.fillStyle = '#fff'; wg.fillRect(0, 0, n, n);
  const c = canvas(SIZE), o = c.getContext('2d');
  o.save(); o.shadowColor = 'rgba(0,0,0,.35)'; o.shadowBlur = 4; o.shadowOffsetY = 2;
  for (let a = 0; a < 16; a++) o.drawImage(white, pad + Math.cos(a / 8 * Math.PI) * 3, pad + Math.sin(a / 8 * Math.PI) * 3);
  o.restore();
  o.drawImage(src, pad, pad);
  return out(c);
}

// 한 번에: 사진 → { img: 아이콘, alt: 원본 사진 작은 것, by: 'gemini' | 'sticker', why?: 제미나이 안 된 이유,
//   horde?: 스티커일 때 AI Horde에 맡길 512px 사진(base64) }
export async function makeIcon(src, name, opts = {}) {
  const sq = await squareOf(src, 512), alt = rawIcon(sq);
  try {
    const g = await geminiEmoji({ mime: 'image/jpeg', data: sq.toDataURL('image/jpeg', 0.85).split(',')[1] }, name, opts);
    return { img: await cleanEmoji(g), alt, by: 'gemini' };
  } catch (e) {
    return { img: sticker(sq), alt, by: 'sticker', why: e?.message || '', horde: sq.toDataURL('image/webp', 0.8).split(',')[1] }; // webp 못 만드는 폰은 png
  }
}
