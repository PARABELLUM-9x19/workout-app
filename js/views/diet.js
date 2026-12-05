// 식단 탭: 하루 칼로리·단백질·탄수·지방 합계 vs 목표, 끼니별 기록, 음식 추가(검색·자주 먹은 것·직접 입력)
import { store, commit, render, esc, toast, go, today, fmtDate } from '../store.js';
import { uid } from '../db.js';
import { FOODS, foodFromRow } from '../foods.js';
import { nutritionTargets, mealsOn, dayTotals, frequentFoods } from '../nutrition.js';

const SLOTS = ['아침', '점심', '저녁', '간식'];
const ui = { day: null, q: '' };
const day = () => ui.day ?? today();
const shift = (d, n) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const n1 = (x) => Math.round(x * 10) / 10;

function macro(label, eaten, goal, u = 'g') {
  const pct = goal ? Math.min(100, (eaten / goal) * 100) : 0;
  return `<div class="macro"><span class="small muted">${label}</span><b>${Math.round(eaten)}<small>${goal ? ` / ${goal}${u}` : u}</small></b><div class="bar ${goal && eaten > goal * 1.1 ? 'over' : ''}"><i style="width:${pct}%"></i></div></div>`;
}

export function dietView() {
  const s = store.state;
  const d = day();
  const meals = mealsOn(s, d);
  const tot = dayTotals(meals);
  const tg = nutritionTargets(s);
  const left = tg ? tg.kcal - tot.kcal : null;
  const hero = tg
    ? `<div class="row"><span class="small muted">${left >= 0 ? '남은 칼로리' : '목표 초과'}</span><span class="small muted">목표 ${tg.kcal.toLocaleString()}kcal</span></div>
       <p class="hero">${Math.abs(left).toLocaleString()}<small> kcal</small></p>
       <div class="bar"><i style="width:${Math.min(100, (tot.kcal / tg.kcal) * 100)}%"></i></div>
       <p class="small muted">먹은 ${tot.kcal.toLocaleString()}kcal · ${esc(tg.why)}</p>`
    : `<p class="hero">${tot.kcal.toLocaleString()}<small> kcal</small></p><p class="small muted">나 탭에서 체중을 적으면 하루 목표를 계산해줘.</p>`;
  return `<div class="row"><h1 class="hello">식단</h1>
      <div class="daynav"><button class="icon" data-act="dietDay" data-d="-1" aria-label="전날"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>
      <span class="small">${d === today() ? '오늘' : fmtDate(`${d}T12:00:00`)}</span>
      <button class="icon" data-act="dietDay" data-d="1" aria-label="다음날" ${d >= today() ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button></div></div>
    <section class="card pace">${hero}
      <div class="macros">${macro('단백질', tot.p, tg?.p)}${macro('탄수화물', tot.c, tg?.c)}${macro('지방', tot.f, tg?.f)}</div></section>
    ${SLOTS.map((slot) => { const ms = meals.filter((m) => m.slot === slot); const t = dayTotals(ms); return `<section class="card meal">
      <div class="row"><h3>${slot} ${ms.length ? `<span class="muted small">${t.kcal}kcal · 단백질 ${Math.round(t.p)}g</span>` : ''}</h3>
        <button class="chip" data-act="dietOpenAdd" data-slot="${slot}">+ 추가</button></div>
      ${ms.map((m) => `<div class="food-row"><div><span>${esc(m.name)}</span><span class="small muted">${esc(m.serving ?? '')}${m.qty !== 1 ? ` × ${m.qty}` : ''} · ${Math.round(m.kcal * m.qty)}kcal · 단 ${n1(m.p * m.qty)}g</span></div>
        <span class="qty"><button class="icon" data-act="dietQty" data-id="${m.id}" data-d="-0.5" aria-label="줄이기">−</button><button class="icon" data-act="dietQty" data-id="${m.id}" data-d="0.5" aria-label="늘리기">+</button><button class="icon" data-act="dietRm" data-id="${m.id}" aria-label="삭제">✕</button></span></div>`).join('')}
    </section>`; }).join('')}
    <p class="muted small">기본 음식표는 평균 근사값이야. 포장 제품은 라벨 값을 직접 넣으면 정확해.</p>`;
}

// ---------- 음식 추가 화면 ----------
const enc = (f) => esc(JSON.stringify({ name: f.name, serving: f.serving ?? '', kcal: f.kcal, p: f.p, c: f.c, f: f.f }));
const row = (f, mine) => `<button class="pick" data-act="dietAdd" data-food="${enc(f)}">${esc(f.name)}${mine ? ' <span class="tag">내 메뉴</span>' : ''}<span class="muted small">${esc(f.serving ?? '')} · ${Math.round(f.kcal)}kcal · 단 ${f.p} 탄 ${f.c} 지 ${f.f}</span></button>`;

function results() {
  const s = store.state;
  const q = ui.q.trim();
  const mine = s.foods ?? [];
  if (!q) {
    const freq = frequentFoods(s).filter((f) => !mine.some((m) => m.name === f.name)); // 내 메뉴는 아래에 따로
    return `${freq.length ? `<p class="label">자주 먹은 것</p>${freq.map((f) => row(f)).join('')}` : ''}
      ${mine.length ? `<p class="label">내 메뉴</p>${mine.map((f) => row(f, true)).join('')}` : ''}
      ${!freq.length && !mine.length ? '<p class="muted small">음식 이름으로 검색해봐. 닭가슴살, 햇반, 김밥…</p>' : ''}`;
  }
  const hit = (n) => n.replace(/\s/g, '').includes(q.replace(/\s/g, ''));
  const a = mine.filter((f) => hit(f.name)).map((f) => row(f, true));
  const b = FOODS.map(foodFromRow).filter((f) => hit(f.name) && !mine.some((m) => m.name === f.name)).map((f) => row(f));
  return [...a, ...b].join('') || '<p class="muted small">기본 음식표엔 없어. 아래에서 직접 넣어줘 (라벨 보고 넣으면 다음부턴 검색돼).</p>';
}

export function dietAddView(slot) {
  slot = decodeURIComponent(slot ?? '');
  if (!SLOTS.includes(slot)) slot = '간식';
  ui.slot = slot;
  return `<div class="row"><h2>${slot}에 추가</h2><button class="icon" data-act="dietBack" aria-label="닫기">✕</button></div>
    <input type="search" placeholder="음식 검색" data-input="dietQ" value="${esc(ui.q)}" autocomplete="off">
    <div id="dietList">${results()}</div>
    <form class="card" data-submit="dietManual"><h3>직접 입력</h3>
      <div class="row2"><input name="name" placeholder="이름" required><input name="serving" placeholder="분량 (예: 1팩)"></div>
      <div class="grid4"><input name="kcal" inputmode="decimal" placeholder="kcal" required><input name="p" inputmode="decimal" placeholder="단백질g"><input name="c" inputmode="decimal" placeholder="탄수g"><input name="f" inputmode="decimal" placeholder="지방g"></div>
      <label class="check"><input type="checkbox" name="save" checked> 내 메뉴로 저장 (다음부터 검색됨)</label>
      <button class="primary big">추가</button></form>`;
}

function addMeal(food) {
  const s = store.state;
  s.meals ??= [];
  s.meals.push({ id: uid(), date: day(), slot: ui.slot, qty: 1, ...food });
  ui.q = '';
  toast(`${food.name} 추가`);
  go('#diet');
  commit();
}

export const dietActions = {
  dietDay({ d }) { const n = shift(day(), Number(d)); ui.day = n >= today() ? null : n; render(); },
  dietOpenAdd({ slot }) { ui.q = ''; go(`#dietadd/${encodeURIComponent(slot)}`); },
  dietBack() { ui.q = ''; go('#diet'); },
  dietQ(_, el) { ui.q = el.value; document.getElementById('dietList').innerHTML = results(); },
  dietAdd(_, el) { addMeal(JSON.parse(el.dataset.food)); },
  dietManual(_, f) {
    const num = (k) => Math.max(0, Number(f.get(k)) || 0);
    const food = { name: String(f.get('name')).trim(), serving: String(f.get('serving') || '').trim(), kcal: num('kcal'), p: num('p'), c: num('c'), f: num('f') };
    if (!food.name) return toast('이름을 넣어줘');
    const s = store.state;
    if (f.get('save')) { s.foods ??= []; s.foods = s.foods.filter((x) => x.name !== food.name); s.foods.push({ id: uid(), ...food }); }
    addMeal(food);
  },
  dietQty({ id, d }) {
    const m = store.state.meals.find((x) => x.id === id);
    m.qty = Math.max(0.5, Math.round((m.qty + Number(d)) * 10) / 10);
    commit();
  },
  dietRm({ id }) { store.state.meals = store.state.meals.filter((x) => x.id !== id); commit(); },
};
