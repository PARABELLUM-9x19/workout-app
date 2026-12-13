// 장보기 모드 (순수 함수): 마트에서 탭 한 번으로 담음 체크(got), 목록에 없던 거 바로 추가,
// '다 샀어' 때 고친 이름·양·단위·기한·보관대로 한 번에 재고에 넣고 장보기에선 완료(done).
import { changeStock } from './nutrition.js';

export const shopLeft = (shop = []) => shop.filter((x) => !x.done);
export const shopGot = (shop = []) => shopLeft(shop).filter((x) => x.got);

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
