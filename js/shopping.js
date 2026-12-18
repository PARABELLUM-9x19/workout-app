// 장보기 모드 (순수 함수): 마트에서 탭 한 번으로 담음 체크(got), 목록에 없던 거 바로 추가,
// '다 샀어' 때 고친 이름·양·단위·기한·보관대로 한 번에 재고에 넣고 장보기에선 완료(done).
import { changeStock } from './nutrition.js';
import { searchNames, defUnit } from './ingredients.js';
import { isLow } from './fridge.js';

const nm = (s) => String(s ?? '').replace(/[\s()·]/g, '').toLowerCase();
const openHas = (shop, name) => shop.some((x) => !x.done && nm(x.name) === nm(name));

// 살 것 고르는 후보: 가진 재료(냉장·냉동·실온) → 내 재료(라벨) → 전에 샀던 것. 이름 같으면 하나만, 가진 재료 단위·위치 우선
export function shopPool(state = {}) {
  const out = new Map();
  const put = (x, extra) => { const k = nm(x.name); if (k && !out.has(k)) out.set(k, { name: String(x.name).trim(), unit: x.unit || defUnit(x.name) || '개', ...extra }); };
  for (const x of state.pantry ?? []) put(x, { storage: x.storage, have: true, low: isLow(x) });
  for (const x of state.myIngr ?? []) put(x);
  for (const x of [...(state.shop ?? [])].reverse()) if (x.done) put(x, x.storage ? { storage: x.storage } : {});
  return [...out.values()];
}
// 검색어 있으면 이름 검색(초성 OK), 없으면 얼마 안 남은 것 → 전에 샀는데 지금 없는 것. 이미 살 것 목록에 있는 건 뺌
export function shopSuggest(state = {}, q = '', n = 12) {
  const shop = state.shop ?? [], pool = shopPool(state).filter((x) => !openHas(shop, x.name));
  if (String(q).trim()) return searchNames(pool, q).slice(0, n);
  return [...pool.filter((x) => x.low), ...pool.filter((x) => !x.have)].slice(0, n);
}
// 살 것 목록에 넣기 (가진 재료면 그 이름·단위·위치 그대로). 이미 안 산 채로 있으면 안 넣고 null. got: 장보기 모드에서 담은 채로
export function addToShop(shop, it, newId, got = false) {
  const name = String(it?.name ?? '').trim();
  if (!name || openHas(shop, name)) return null;
  const x = { id: newId(), name, qty: Number(it.qty) || 0, unit: it.unit || defUnit(name) || '개', ...(it.storage ? { storage: it.storage } : {}), ...(got ? { got: true } : {}) };
  shop.push(x);
  return x;
}
// '다 샀어'·'샀어 → 냉장고'에서 처음 고를 보관 위치: 목록에 적힌 위치 → 같은 이름 재고가 있는 위치 → null(이름으로 추정)
export const shopStorage = (x, pantry = []) => x.storage || pantry.find((y) => nm(y.name) === nm(x.name))?.storage || null;

export const shopLeft = (shop = []) => shop.filter((x) => !x.done);
export const shopGot = (shop = []) => shopLeft(shop).filter((x) => x.got);
// 나 탭 장보기 줄 한 줄 요약: 안 산 개수 + 앞 3개 이름
export function shopLine(shop = []) {
  const left = shopLeft(shop);
  if (!left.length) return '살 거 없음 · 눌러서 적기';
  return `살 거 ${left.length}개 · ${left.slice(0, 3).map((x) => x.name).join(', ')}${left.length > 3 ? ' …' : ''}`;
}

export function toggleGot(shop, id) {
  const x = shop.find((y) => y.id === id);
  if (!x || x.done) return null;
  x.got ? delete x.got : (x.got = true);
  return x;
}

// 마트에서 새로 집은 거: 담은 채로 추가. 같은 이름이 아직 안 산 채로 있으면 그걸 담음 처리
export function addOnSpot(shop, name, qty, unit, newId) {
  name = String(name ?? '').trim();
  if (!name) return null;
  const old = shop.find((x) => !x.done && x.name === name);
  if (old) { old.got = true; if (qty) { old.qty = qty; old.unit = unit || old.unit; } return old; }
  const x = { id: newId(), name, qty: Number(qty) || 0, unit: unit || '개', got: true };
  shop.push(x);
  return x;
}

// rows: [{ id, name, qty, unit, exp, storage }] → 양 있는 건 재고에 넣고, 모두 장보기에선 완료.
// 넣은 재료 이름·단위 목록을 돌려줌 (영양 추정용)
export function checkout(shop, pantry, rows, newId) {
  const added = [];
  for (const r of rows) {
    const x = shop.find((y) => y.id === r.id);
    if (!x || x.done) continue;
    const name = String(r.name ?? '').trim() || x.name, qty = Number(r.qty) || 0, unit = r.unit || x.unit || '개';
    if (qty > 0) { changeStock(pantry, name, qty, unit, newId, r.exp || undefined, r.storage || undefined); added.push({ name, unit }); }
    x.done = true;
    delete x.got;
  }
  return added;
}

// 상비 재료: state.keep = [{ name, unit, keep(평소 양), storage }]. 재고가 평소 양의 30% 아래로 떨어지면 살 것 목록에 자동으로 넣음 (이미 있으면 그대로)
// 새로 넣은 이름 목록을 돌려줌 (알림 한 줄용)
export function restock(state, newId) {
  const out = [];
  for (const k of state.keep ?? []) {
    const have = (state.pantry ?? []).filter((x) => nm(x.name) === nm(k.name) && x.unit === k.unit).reduce((a, x) => a + (Number(x.qty) || 0), 0);
    if (have >= k.keep * 0.3) continue;
    const added = addToShop((state.shop ??= []), { name: k.name, unit: k.unit, qty: Math.round((k.keep - have) * 100) / 100, storage: k.storage }, newId);
    if (added) out.push(k.name);
  }
  return out;
}
export function toggleKeep(state, x) {
  const ks = (state.keep ??= []), i = ks.findIndex((k) => nm(k.name) === nm(x.name));
  if (i >= 0) { ks.splice(i, 1); return false; }
  ks.push({ name: x.name, unit: x.unit, keep: Number(x.qty) || 0, ...(x.storage ? { storage: x.storage } : {}) });
  return true;
}
export const isKept = (state, x) => (state.keep ?? []).some((k) => nm(k.name) === nm(x.name));
