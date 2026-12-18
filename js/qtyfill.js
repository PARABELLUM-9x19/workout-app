// 양이 없는 레시피(재료 양 전부 0) 자동 채우기: 앱이 AI에 한꺼번에 물어보고(recipe_qty), 답을 받으면 채움.
// 채운 건 r.qtyEst(추정), 못 채운 건 r.qtyFail → 레시피북 기본 목록에서 숨김 (검색·전체 칩에선 보임)
const nm = (s) => String(s ?? '').replace(/[\s()·]/g, '').toLowerCase();
const rid = (r) => String(r.id ?? r.title);
export const needQty = (r) => !r.linkOnly && !r.qtyAsk && !r.qtyFail && !!r.uses?.length && r.uses.every((u) => !+u.qty);

// 새로 물어볼 레시피를 10개씩 묶어 요청으로 만듦 (한 번 물은 건 r.qtyAsk로 표시해서 다시 안 물음)
export function qtyRequests(state, now = new Date(), per = 10) {
  const todo = (state.recipes ?? []).filter(needQty), out = [];
  for (let i = 0; i < todo.length; i += per) {
    const part = todo.slice(i, i + per), id = `rqty-${now.getTime().toString(36)}-${i / per}`;
    part.forEach((r) => { r.qtyAsk = id; });
    out.push({ id, type: 'recipe_qty', createdAt: now.toISOString(), status: 'queued',
      recipes: part.map((r) => ({ id: rid(r), title: r.title, servings: Number(r.servings) > 1 ? Number(r.servings) : 1, uses: r.uses.map((u) => u.name), steps: (r.steps ?? []).slice(0, 8) })) });
  }
  return out;
}

// result: { recipes: [{ id, uses: [{ name, qty, unit }] }] } (재료 양은 레시피 전체 기준 = 기존 uses와 같은 규칙)
export function applyQty(state, reqId, result) {
  const est = new Map((result?.recipes ?? []).map((x) => [String(x.id), x.uses ?? []]));
  let filled = 0;
  for (const r of state.recipes ?? []) {
    if (r.qtyAsk !== reqId) continue;
    const got = est.get(rid(r)) ?? [];
    for (const u of r.uses) {
      const e = got.find((g) => nm(g.name) === nm(u.name) && +g.qty > 0);
      if (e) { u.qty = +e.qty; if (e.unit) u.unit = e.unit; }
    }
    if (r.uses.some((u) => +u.qty > 0)) { r.qtyEst = true; filled++; } else r.qtyFail = true;
    delete r.qtyAsk;
  }
  return filled;
}
// 요청이 실패(형식 오류 등)하면 다시 물어볼 수 있게 표시 풀기
export function qtyRetry(state, reqId) { for (const r of state.recipes ?? []) if (r.qtyAsk === reqId) delete r.qtyAsk; }
