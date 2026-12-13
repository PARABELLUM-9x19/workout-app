// 식단 탭: 하루 칼로리·단백질·탄수·지방 합계 vs 목표, 끼니별 기록, 음식 추가(검색·자주 먹은 것·직접 입력)
import { store, commit, render, esc, toast, go, today, fmtDate, aiFold, foldOpen } from '../store.js';
import { uid } from '../db.js';
import { FOODS, foodFromRow } from '../foods.js';
import { renameStock, nutritionTargets, mealMenus, mealAt, mealProtein, mealsOn, dayTotals, waterTarget, waterOn, vitaminOn, vitaminStreak, foodWaterOn, estWater, mealWater, mealEff, isSoup, brothFields, workedOn, frequentFoods, aiShownOn, changeStock, undoNote, swapText, expDays, expiringSoon, editMeal, removeMeal, scaleMealStock, mealUses, remakeMeal } from '../nutrition.js';
import { sendAiRequest, syncOn, sync, runAiNow, aiRun } from '../sync.js';
import { resize } from '../photos.js';
import { geminiKeys } from '../aiplan.js';
import { searchImages } from '../imgsearch.js';
import { makeIcon, cleanEmoji } from '../emojify.js';
import { hordeSubmit, hordeCancel, pollJobs, loadJobs, saveJobs, POLL } from '../horde.js';
import { foodIcon, emojiIcon } from '../foodicon.js';
import { geminiNutri, mergeEst, fillMeals, mealUnknowns, geminiLabel, geminiRecheck, recheckDue, LABEL_UNITS } from '../nutriai.js';
import { shopLeft, toggleGot, checkout, shopPool, shopSuggest, addToShop, shopStorage } from '../shopping.js';
import { shelvesOf, STORAGES, storageOf, warnable, guessStorage, shelfOf, lookOf, ICON_GROUPS, fillOf, isLow, expLevel } from '../fridge.js';
import { extractUrls, newUrls, importRequests, hasContent, needsCaption, parseUses } from '../share.js';
import { previewDeduct, gramsOf, item, totals, recipeItems, mineItems, labelIngr, searchIngr, searchRecipes, matcher, cookable, stillMissing, bookIngrs, isStaple, sameIngr, pantryMatch, rankPantry, searchPantry, swapCandidates, searchNames, swapItem, myIngrOf, INGREDIENTS, stepOf as ingStep, findIngr, deductPantry, scaleUses, scaleQty, unitOpts, unitGuess, convertUnit, UNIT_LABEL, catOf, groupByCat, stockItems, setCat, setIcon, forgetCat, forgetLink, similarStock, notSame } from '../ingredients.js';

const SLOTS = ['아침', '점심', '저녁', '간식'];
const ui = { stg: 'fridge', ck: null, serv: {}, day: null, q: '', rq: '', rn: 20, fav: false, all: false, meal: null, talk: false, b: null, edit: null, link: null, bookOrder: null };
const pickedMeal = () => ui.meal ?? mealAt();
const day = () => ui.day ?? today();
const shift = (d, n) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const n1 = (x) => Math.round(x * 10) / 10;

function macro(label, eaten, goal, u = 'g') {
  const pct = goal ? Math.min(100, (eaten / goal) * 100) : 0;
  return `<div class="macro"><span class="small muted">${label}</span><b>${Math.round(eaten)}<small>${goal ? ` / ${goal}${u}` : u}</small></b><div class="bar ${goal && eaten > goal * 1.1 ? 'over' : ''}"><i style="width:${pct}%"></i></div></div>`;
}

// 요리(재료 조정) 중이던 화면: 앱이 꺼져도 6시간 안이면 식단 탭 위에서 "이어서 할까요?" 물어봄
const COOK_KEY = 'fitlog-cooking';
const saveCook = () => { try { ui.b ? localStorage.setItem(COOK_KEY, JSON.stringify({ t: Date.now(), b: ui.b })) : localStorage.removeItem(COOK_KEY); } catch {} };
const cookSaved = () => { if (ui.b) return null; try { const v = JSON.parse(localStorage.getItem(COOK_KEY)); return v && Date.now() - v.t < 6 * 3600e3 ? v : null; } catch { return null; } };
const cookAsk = () => { const v = cookSaved(); return v ? `<section class="card"><p><b>${esc(v.b.title || '재료로 만들기')}</b> 하던 중이었어. 이어서 할까요?</p>
  <div class="row2"><button class="primary" data-act="cookResume">이어서 하기</button><button class="ghost" data-act="cookDrop">버리기</button></div></section>` : ''; };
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
  return `${cookAsk()}<div class="row"><h1 class="hello">식단</h1>
      <div class="daynav"><button class="icon" data-act="dietDay" data-d="-1" aria-label="전날"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>
      <span class="small">${d === today() ? '오늘' : fmtDate(`${d}T12:00:00`)}</span>
      <button class="icon" data-act="dietDay" data-d="1" aria-label="다음날" ${d >= today() ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button></div></div>
    <h2 class="sec">오늘 목표·수분·비타민</h2>
    <section class="card pace">${hero}
      <div class="macros">${macro('단백질', tot.p, tg?.p)}${macro('탄수화물', tot.c, tg?.c)}${macro('지방', tot.f, tg?.f)}</div></section>
    ${waterCard(d)}
    ${vitaminCard(d)}
    <h2 class="sec">끼니 기록</h2>
    ${SLOTS.map((slot) => { const ms = meals.filter((m) => m.slot === slot); const t = dayTotals(ms); return `<section class="card meal">
      <div class="row"><h3>${slot} ${ms.length ? `<span class="muted small">${t.kcal}kcal</span>` : ''}</h3>
        <button class="chip" data-act="dietOpenAdd" data-slot="${slot}">+ 추가</button></div>
      ${ms.length ? `<p class="small muted meal-macros">단백질 ${Math.round(t.p)}g · 탄수 ${Math.round(t.c)}g · 지방 ${Math.round(t.f)}g</p>` : ''}
      ${ms.map((m) => `<div class="food-row ${ui.edit === m.id ? 'open' : ''}"><button class="food-main" data-act="dietEdit" data-id="${m.id}" aria-expanded="${ui.edit === m.id}"><span class="pk-name">${esc(m.name)}${m.qty !== 1 ? ` <span class="muted">× ${m.qty}</span>` : ''}${m.unk?.length ? ' <span class="tag">영양 모름</span>' : m.est ? ' <span class="tag">추정</span>' : ''}</span><span class="pk-nut">${Math.round(m.kcal * mealEff(m))}kcal · 단백질 ${n1(m.p * mealEff(m))}g · 수분 ${Math.round(mealWater(m))}ml</span>${m.serving ? `<span class="pk-sub">${esc(m.serving)}</span>` : ''}</button>
        <span class="qty"><button class="icon" data-act="dietQty" data-id="${m.id}" data-d="-0.5" aria-label="줄이기">−</button><button class="icon" data-act="dietQty" data-id="${m.id}" data-d="0.5" aria-label="늘리기">+</button><button class="icon" data-act="dietRm" data-id="${m.id}" aria-label="삭제">✕</button></span></div>${ui.edit === m.id ? mealEditor(m) : ''}`).join('')}
    </section>`; }).join('')}
    ${aiResults()}
    ${talkCard()}
    <p class="muted small">기본 음식표는 평균 근사값이야. 포장 제품은 라벨 값을 직접 넣으면 정확해.</p>${mealFillLater(meals)}`;
}

// 항목 눌러서 고치기: 끼니 옮기기 + 이름·영양·양. AI가 넣은 것도 똑같이
const BROTH = [['건더기만', 0], ['1/3', 1 / 3], ['절반', 0.5], ['다 먹음', 1]];
function mealEditor(m) {
  const v = (x) => (x ? Math.round(x * 10) / 10 : '');
  return `<form class="food-edit" data-submit="dietSave" data-id="${m.id}">
    <p class="small muted label">끼니 옮기기</p>
    <div class="chips">${SLOTS.map((x) => `<label class="chipbox"><input type="radio" name="slot" value="${x}" ${m.slot === x ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div>
    <label>이름 <input name="name" value="${esc(m.name)}" required></label>
    <div class="row2"><label>양 <input name="serving" value="${esc(m.serving ?? '')}" placeholder="예: 1그릇, 200g"></label><label>수량 × <input name="qty" inputmode="decimal" value="${m.qty ?? 1}"></label></div>
    <p class="small muted label">1인분(×1) 기준 · kcal / 단백질 / 탄수 / 지방 g</p>
    <div class="grid4"><input name="kcal" inputmode="decimal" value="${v(m.kcal)}" placeholder="kcal" aria-label="kcal"><input name="p" inputmode="decimal" value="${v(m.p)}" placeholder="단백질" aria-label="단백질 g"><input name="c" inputmode="decimal" value="${v(m.c)}" placeholder="탄수" aria-label="탄수화물 g"><input name="f" inputmode="decimal" value="${v(m.f)}" placeholder="지방" aria-label="지방 g"></div>
    ${isSoup(m) ? `<p class="small muted label">국물 얼마나 먹었어? (국물 몫만 줄어)</p>
    <div class="chips">${BROTH.map(([l, x]) => `<label class="chipbox"><input type="radio" name="brothEaten" value="${x}" ${Math.abs((m.brothEaten ?? 1) - x) < 0.05 ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>` : ''}
    <div class="row2"><button type="button" class="ghost" data-act="dietEdit" data-id="${m.id}">닫기</button><button class="primary">저장</button></div>
    <button type="button" class="tint big" data-act="dietRemake" data-id="${m.id}">재료로 고치기 · 가진 재료에서 골라 바꾸기 ›</button>
  </form>`;
}

// ---------- AI: 사진 분석 결과 ----------
const reqs = (type) => (store.state.aiReqs ?? []).filter((r) => r.type === type);
// 사진·말로 적기 결과를 한 묶음으로 접어 둠. 보고 있는 날 것만 (대기 중은 늘)
const dayReqs = (type) => reqs(type).filter((r) => aiShownOn(r, day()));
function aiResults() {
  const notes = noteShown(() => true);
  const list = [...dayReqs('photo').filter((r) => !r.applied), ...notes];
  const wait = list.filter((r) => r.status === 'sent' || r.status === 'queued').length;
  const fresh = dayReqs('photo').filter((r) => !r.applied && r.status !== 'sent').length + notes.filter((r) => r.status !== 'sent' && r.status !== 'queued' && !r.read).length;
  return aiFold('diet', 'AI 반영 내역', [...photoResults(), ...noteResults()], { wait, fresh });
}
function photoResults() {
  return dayReqs('photo').filter((r) => !r.applied).map((r) => {
    if (r.status === 'sent') return `<section class="card"><div class="row"><b>사진 분석 대기 중</b><span class="status warn"><i></i>${r.slot}</span></div><p class="small muted">${aiRun.busy ? '제미나이가 보는 중 (1~2분)' : '안 왔으면 밤 10시 예약 처리 때 와'}</p><div class="row2">${aiRun.busy ? '' : '<button class="ghost" data-act="aiRefresh">바로 처리</button>'}<button class="ghost" data-act="aiDismiss" data-id="${r.id}">취소</button></div></section>`;
    if (r.status === 'error' || !r.result?.items?.length) return `<section class="card"><b>사진 분석 실패</b><p class="small muted">${esc(r.result?.note || '결과를 못 읽었어. 다시 찍거나 직접 입력해줘.')}</p><button class="ghost" data-act="aiDismiss" data-id="${r.id}">닫기</button></section>`;
    const items = r.result.items;
    const t = dayTotals(items.map((x) => ({ ...x, qty: 1 })));
    return `<section class="card"><div class="row"><b>사진 분석 결과 · ${r.slot}</b><span class="small muted">${t.kcal}kcal · 단 ${Math.round(t.p)}g</span></div>
      <p class="small muted">사진만 보고 추정한 값이라 양·조리법에 따라 20~30% 틀릴 수 있어. 고칠 건 추가한 뒤 수량으로 맞춰.</p>
      ${items.map((x) => `<div class="food-row"><div><span>${esc(x.name)}</span><span class="small muted">${esc(x.serving ?? '')} · ${Math.round(x.kcal)}kcal · 단 ${x.p}g${x.confidence ? ` · 확신 ${({ high: '높음', mid: '보통', low: '낮음' })[x.confidence] ?? x.confidence}` : ''}</span></div></div>`).join('')}
      ${r.result.note ? `<p class="small muted">${esc(r.result.note)}</p>` : ''}
      <div class="row2"><button class="ghost" data-act="aiDismiss" data-id="${r.id}">버리기</button><button class="primary" data-act="aiApply" data-id="${r.id}">${r.slot}에 다 추가</button></div></section>`;
  });
}

// ---------- 말로 적기: 장보기·먹은 것·남은 것 → AI가 재고·식단에 반영 ----------
const UNITS = ['개', 'g', 'kg', '팩', '봉', 'ml', 'L', '장', '줌'];
const fmtQ = (x) => (x.qty ? `${Math.round(x.qty * 100) / 100}${x.unit}` : '');
// 반영 내역은 지금 기록 기준 (옮기거나 고친 값 그대로, 지운 건 빠짐)
const noteMeals = (d) => d.meals.map((id) => (store.state.meals ?? []).find((m) => m.id === id)).filter(Boolean)
  .map((m) => `${esc(m.name)} ${Math.round(m.kcal * mealEff(m))}kcal(${m.slot}${m.date !== day() ? ` ${m.date.slice(5)}` : ''})`).join(', ');
// ✕로 못 돌려놓는 재고 변화 (장본 것 +, 여러 음식이 같이 깎은 것): 이게 남았을 때만 되돌리기 링크
const undoLeft = (r) => { const d = r.done ?? { pantry: [], meals: [] }; const one = d.meals.length === 1 && r.from !== 'pantry'; return d.pantry.filter((x) => !(one && x.qty < 0)); };
const noteShown = (only) => dayReqs('note').filter((r) => !r.seen && only(r));
function noteResults(only = () => true) {
  return noteShown(only).map((r) => {
    if (r.status === 'sent' || r.status === 'queued') return `<section class="card"><div class="row"><b>${r.slot ? `${r.slot} 계산 중` : '알아듣는 중'}</b><span class="status warn"><i></i>${aiRun.busy ? '처리 중' : '대기 중'}</span></div><p class="small muted">“${esc(r.text)}” · ${aiRun.busy ? '제미나이가 읽는 중 (1~2분)' : '안 왔으면 밤 10시 예약 처리 때 반영돼'} · <button class="link small" data-act="aiCancel" data-id="${r.id}">보내기 취소</button></p>${aiRun.busy ? '' : '<button class="ghost" data-act="aiRefresh">바로 처리</button>'}</section>`;
    if (r.status === 'error') return `<section class="card"><div class="row"><b>못 알아들었어</b><button class="link small" data-act="aiCancel" data-id="${r.id}">닫기</button></div><p class="small muted">“${esc(r.text)}” · 다시 적어줘</p></section>`;
    const d = r.done ?? { pantry: [], meals: [] };
    return `<section class="card"><div class="row"><b>반영됨 ✓</b><span class="small muted">“${esc(r.text.slice(0, 24))}${r.text.length > 24 ? '…' : ''}”</span></div>
      ${r.result?.reply ? `<p class="small">${esc(r.result.reply)}</p>` : ''}
      ${d.pantry.length ? `<p class="small muted">재고: ${d.pantry.map((x) => `${esc(x.name)} ${x.qty > 0 ? '+' : ''}${fmtQ(x)}`).join(', ')}</p>` : ''}
      ${d.back?.length ? `<p class="small muted">식단 지울 때 돌려놓은 재고: ${d.back.map((x) => `${esc(x.name)} ${fmtQ({ ...x, qty: -x.qty })}`).join(', ')}</p>` : ''}
      ${d.meals.length ? `<p class="small muted">식단: ${noteMeals(d) || '다 지웠어'}${d.meals.length === 1 && r.from !== 'pantry' && noteMeals(d) && d.pantry.some((x) => x.qty < 0) ? ' · ✕로 지우면 재고도 돌아와' : ''}</p>` : ''}
      ${undoLeft(r).length ? `<button class="link small" data-act="aiUndo" data-id="${r.id}">이 기록 통째로 되돌리기</button>` : ''}</section>`;
  });
}
// 반영 내역을 펼치면 새 배지 끔 (r.read). r.seen은 숨김(취소·되돌림)
addEventListener('toggle', (ev) => {
  const k = ev.target.dataset?.fold;
  if (!ev.target.open || (k !== 'diet' && k !== 'pantry')) return;
  const xs = noteShown((r) => k === 'diet' || r.from === 'pantry').filter((r) => r.status === 'done' && !r.read);
  if (!xs.length) return;
  for (const r of xs) r.read = true;
  commit();
}, true);

function talkCard() {
  const s = store.state;
  const pantry = s.pantry ?? [], shop = (s.shop ?? []).filter((x) => !x.done);
  return `<form class="card" data-submit="aiNote"><div class="row"><h3>말로 적기</h3><span class="small"><a href="#pantry">식재료 ${pantry.length} · 장보기 ${shop.length} ›</a></span></div>
    <p class="small muted label">먹은 건 어느 끼니에 넣을까? (문장에 끼니를 적으면 그게 우선)</p>
    <div class="chips">${SLOTS.map((m) => `<button type="button" class="chip ${pickedMeal() === m ? 'on' : ''}" data-act="recipeMeal" data-v="${m}">${m}</button>`).join('')}</div>
    <textarea name="text" placeholder="예: 닭가슴살 2kg 샀어 / 제육덮밥 먹음 / 계란 이제 5개 남음" required></textarea>
    <button class="primary big">보내기</button>
    <p class="small muted">장보기·먹은 것·남은 양을 아무렇게나 적으면 재고랑 식단에 알아서 반영해.</p>
    <button type="button" class="ghost big" data-act="aiRecipe">식재료로 ${pickedMeal()} 레시피 추천받기</button></form>`;
}

// ---------- 물 ----------
function waterCard(d) {
  const s = store.state;
  const ml = waterOn(s, d), total = waterTarget(s, d), food = foodWaterOn(s, d);
  const got = food + ml; // 게이지 전체 = 총 수분 목표, 음식 수분이 먼저 차 있고 마신 물이 그 위로 쌓임
  const pct = (v) => Math.min(100, (v / total) * 100);
  const fp = pct(food), dp = Math.min(100 - fp, pct(ml));
  const fc = Math.min(8, Math.round((food / total) * 8)), cups = Math.min(8, Math.round((got / total) * 8));
  const left = Math.max(0, total - got);
  return `<section class="card water"><div class="row"><span class="small muted">수분</span><span class="small muted">총 ${(total / 1000).toFixed(1)}L${workedOn(s, d) ? ' (운동한 날 +0.5L)' : ''}${left ? ` · 마실 물 ${left.toLocaleString()}ml 남음` : ' · 다 채웠어'}</span></div>
    <div class="row"><p class="hero">${got.toLocaleString()}<small> / ${total.toLocaleString()}ml</small></p>
      <span class="drops" aria-label="${cups}/8">${Array.from({ length: 8 }, (_, i) => `<i class="${i < fc ? 'food' : i < cups ? 'on' : ''}"></i>`).join('')}</span></div>
    <div class="bar water-bar"><i class="food" style="width:${fp}%"></i><i style="width:${dp}%"></i></div>
    <div class="water-legend small"><span><i class="food"></i>음식 ${food.toLocaleString()}ml</span><span><i></i>마신 물 ${ml.toLocaleString()}ml</span></div>
    <div class="water-btns">${[150, 250, 500].map((v) => `<button class="tint" data-act="water" data-ml="${v}">+${v}</button>`).join('')}<button class="icon" data-act="waterUndo" aria-label="마지막 기록 취소" ${ml ? '' : 'disabled'}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg></button></div>
    <p class="small muted">총 목표(체중×33ml)는 음식 수분까지 친 양이야. 먹은 음식마다 든 수분(국물·과일은 많고 고기·견과는 적음)이 먼저 차고, 마신 물이 그 위로 채워져.</p>
  </section>`;
}

function vitaminCard(d) {
  const s = store.state, on = vitaminOn(s, d), st = vitaminStreak(s, d);
  const dots = Array.from({ length: 7 }, (_, i) => { const x = shift(d, i - 6); return `<i class="${vitaminOn(s, x) ? 'on' : ''}" title="${x}"></i>`; }).join('');
  return `<section class="card vit"><div class="vit-info"><span class="small muted">비타민</span><span class="vit-dots" aria-label="최근 7일">${dots}</span><span class="small muted">${st ? `연속 ${st}일` : '아직 연속 없음'}</span></div>
    <button class="${on ? 'tint done' : 'tint'}" data-act="vitamin" aria-pressed="${on}">${on ? '먹었어 ✓' : '먹었어?'}</button></section>`;
}

// ---------- 레시피 ----------
// 카드별 인분 (화면에서만 기억, 0.5~10). 원본 재료가 여러 인분이면 기본값을 전체 인분으로 둠
const servOf = (src, i) => ui.serv[`${src}:${i}`] ?? (recipeOf(src, i)?.mine ? 1 : Math.max(1, Number(recipeOf(src, i)?.servings) || 1));
const favBtn = (r, i) => `<button class="ghost" data-act="recipeFav" data-i="${i}" aria-pressed="${!!r.fav}">${r.fav ? '★ 즐겨찾기' : '☆ 즐겨찾기'}</button>`;


// 레시피북 카드 재료 색: 냉장고 기준. ok=충분(또는 양념·양 모름), low=조금 부족, none=없음
const baseU = (q, u) => (u === 'kg' ? [q * 1000, 'g'] : u === 'L' ? [q * 1000, 'ml'] : [q, u]);
// 이름이 같은 종류(다진마늘·냉동 마늘·통마늘…)는 냉장·냉동·실온 가리지 않고 전부 합쳐서 봄
const stockMatches = (name) => (store.state.pantry ?? []).filter((y) => pantryMatch(y, name));
function stockOf(u, n = 1) {
  if (isStaple(u.name)) return 'ok';
  const xs = stockMatches(u.name);
  if (!xs.length) return 'none';
  if (!+u.qty) return 'ok';
  const [nq, nu] = baseU(+u.qty * n, u.unit);
  const have = xs.every((x) => baseU(+x.qty, x.unit)[1] === nu) ? xs.reduce((t, x) => t + baseU(+x.qty, x.unit)[0], 0)
    : xs.reduce((t, x) => t + gramsOf(x.qty, x.unit, findIngr(x.name)), 0) / (gramsOf(1, nu, findIngr(u.name)) || 1);
  return have < nq * 0.999 ? 'low' : 'ok';
}
function bookStock(uses, n) {
  const st = uses.filter((u) => !isStaple(u.name)).map((u) => [u, stockOf(u, n)]);
  if (!st.length) return '';
  const lack = st.filter(([, k]) => k !== 'ok');
  if (!lack.length) return '<p class="small"><b class="ok">만들 수 있어 ✓</b> <span class="muted">식재료에 다 있어</span></p>';
  const none = lack.filter(([, k]) => k === 'none').map(([u]) => u.name), low = lack.filter(([, k]) => k === 'low').map(([u]) => u.name);
  return `<p class="small">${none.length ? `<span class="stk-none">없음 ${esc(none.join(', '))}</span> ` : ''}${low.length ? `<span class="stk-low">조금 부족 ${esc(low.join(', '))}</span>` : ''}</p>`;
}
// 재고랑 안 이어진 재료에 비슷한 이름 재고가 있으면 묻기: 같아 → 그 제품에 연결 기억, 아니 → 다시 안 물음
const simAsk = (name) => { const x = similarStock(store.state, name); return x ? `<p class="small sim-ask">${esc(name)} → <b>${esc(x.name)}</b>랑 같은 거야? <button class="chip" data-act="simYes" data-id="${x.id}" data-name="${esc(name)}">같아</button> <button class="chip" data-act="simNo" data-id="${x.id}" data-name="${esc(name)}">아니</button></p>` : ''; };
// '양?' 눌러 바로 입력: 내 정량(1인분)에 저장
function openQty(i, name) {
  const r = store.state.recipes[Number(i)], box = document.getElementById('sheet');
  const u = (r.mine ?? r.uses ?? []).find((x) => x.name === name);
  if (!u) return;
  const opts = unitOpts(name, u.unit || 'g');
  box.innerHTML = `<button class="sheet-bg" data-act="noteClose" aria-label="닫기"></button>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetT">
      <div class="row"><h3 id="sheetT">${esc(name)} 양</h3><button class="icon" data-act="noteClose" aria-label="닫기">✕</button></div>
      <form data-submit="qtySave"><input type="hidden" name="i" value="${i}"><input type="hidden" name="name" value="${esc(name)}">
        <label class="small muted">1인분 기준 <input name="qty" type="number" inputmode="decimal" step="any" min="0.01" required autofocus></label>
        <label class="small muted">단위 <select name="unit">${opts.map((o) => `<option ${o === (u.unit || 'g') ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
        <button class="primary">저장</button></form></div>`;
  box.hidden = false;
  document.body.classList.add('sheet-on');
}

function recipeCard(r, i, src) {
  if (r.linkOnly) return `<section class="card"><div class="row"><h3>${esc(r.title)}</h3><span class="small muted">링크만</span></div>
    <p class="small muted">레시피가 영상에만 있어. 원본에서 봐줘.</p>
    <div class="row2"><a class="big ghost center" href="${esc(r.source)}" target="_blank" rel="noopener">원본 보기</a>${favBtn(r, i)}</div></section>`;
  const saved = (store.state.recipes ?? []).some((x) => x.title === r.title);
  const n = servOf(src, i);
  const mine = src === 'book' && r.mine;
  const missing = scaleUses(stillMissing(r.missing, store.state.pantry), n);
  const baseUses = mine ? (r.mine ?? []) : recipeItems(r).map(({ name, qty, unit }) => ({ name, qty, unit }));
  const uses = scaleUses(baseUses, n);
  const m = (v) => Math.round(v * n * 10) / 10;
  const fk = `rcard-${src}-${r.id ?? i}`;
  const asks = [...new Set([...(src === 'book' ? uses.filter((u) => stockOf(u, n) === 'none').map((u) => u.name) : []), ...missing.map((u) => (typeof u === 'string' ? u : u.name))])].map(simAsk).join('');
  return `<section class="card recipe-card"><details class="recipe-fold" data-fold="${fk}" ${foldOpen.has(fk) ? 'open' : ''}><summary><div class="row"><h3>${esc(r.title)}</h3><span class="small muted">${r.minutes ? `${r.minutes}분` : ''}</span></div>
    <div class="small muted recipe-macro">${Math.round(r.kcal * n)}kcal · 단 ${m(r.p)}g · 탄 ${m(r.c)}g · 지 ${m(r.f)}g</div></summary><div class="recipe-detail">
    <div class="serv"><button class="icon" data-act="recipeServ" data-src="${src}" data-i="${i}" data-d="-1" aria-label="인분 줄이기" ${n <= 0.5 ? 'disabled' : ''}>−</button><b>${n}인분</b><button class="icon" data-act="recipeServ" data-src="${src}" data-i="${i}" data-d="1" aria-label="인분 늘리기" ${n >= 10 ? 'disabled' : ''}>＋</button>
      <span class="small muted">전체 ${n}인분 기준</span></div>
    ${src === 'book' && r.note ? `<p class="small rnote"><b>메모</b> ${esc(r.note)}</p>` : ''}
    ${src === 'book' && uses.length ? bookStock(uses, n) : ''}
    ${uses.length ? `<p class="small">${mine ? '<b>내 정량</b>' : '쓰는 재료'}: ${uses.map((u) => { const c = src === 'book' ? ` stk-${stockOf(u, n)}` : '', nm = `<button class="ingredient-link ${c.trim()}" data-act="stockLinkOpen" data-name="${esc(u.name)}">${esc(u.name)}</button>`; return +u.qty ? `${nm} ${fmtQ(u)}` : `${nm} <button class="link warn" data-act="qtyOpen" data-i="${i}" data-name="${esc(u.name)}">양?</button>`; }).join(', ')}</p>
      ${src === 'book' && uses.some((u) => !+u.qty) ? `<p class="small muted">양?을 눌러 바로 적어 둬. 다음부터 숫자로 떠.</p>` : ''}` : ''}
    ${asks}
    ${(r.swaps ?? []).length ? `<p class="small">대체: ${r.swaps.map((x) => esc(swapText(x))).join(', ')}</p>` : ''}
    ${missing.length ? `<p class="small warn">없는 재료: ${missing.map((u) => { const name = typeof u === 'string' ? u : u.name; const label = typeof u === 'string' ? u : `${u.name} ${fmtQ(u)}`; return `<button class="ingredient-link" data-act="stockLinkOpen" data-name="${esc(name)}">${esc(label)}</button>`; }).join(', ')} <button class="link" data-act="shopFrom" data-src="${src}" data-i="${i}" data-n="${n}">장보기에 추가</button></p>` : ''}
    ${r.tags?.length ? `<div class="chips wrap">${r.tags.map((t) => `<span class="rchip">${esc(t)}</span>`).join('')}</div>` : ''}
    ${r.source ? `<p class="small"><a href="${esc(r.source)}" target="_blank" rel="noopener">원본 보기</a></p>` : ''}
    ${src === 'book' ? `<details data-fold="rnote-${r.id ?? i}" ${foldOpen.has(`rnote-${r.id ?? i}`) ? 'open' : ''}><summary class="small">메모·정량 적기</summary>
      <textarea data-change="recipeNote" data-i="${i}" placeholder="예: 소금 반 스푼 줄임, 180도 12분이 딱">${esc(r.note ?? '')}</textarea>
      <button class="ghost" data-act="bOpen" data-src="book" data-i="${i}" data-fix="1">${mine ? '내 정량 고치기' : '재료 정량 적기 (1인분)'}</button>
      <p class="small muted">영상에만 나온 양(1스푼 등)을 적어 두면 다음부터 카드에 바로 떠.</p></details>` : ''}
    <details><summary class="small">만드는 법</summary><ol class="small">${(r.steps ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ol></details>
    <div class="row2">${src === 'book' ? favBtn(r, i) : `<button class="ghost" data-act="recipeSave" data-src="${src}" data-i="${i}" ${saved ? 'disabled' : ''}>${saved ? '저장됨' : '레시피북에 저장'}</button>`}
      <button data-act="bOpen" data-src="${src}" data-i="${i}" data-n="${n}">${n === 1 ? '먹었어 · 양 조정' : `전체 먹었어 · 양 조정`}</button></div></div></details></section>`;
}

export function recipesView() {
  const s = store.state;
  const all = reqs('recipe');
  const latest = all.filter((r) => r.status === 'done').at(-1);
  const waiting = all.some((r) => r.status === 'sent');
  const book = s.recipes ?? [];
  return `<div class="row"><h1 class="hello">레시피</h1><button class="icon" data-act="dietBack" aria-label="닫기">✕</button></div>
    ${waiting ? '<p class="small muted">재고로 추천 요청 중이야. 1~2분 뒤 여기 떠.</p>' : ''}
    ${latest ? `<p class="label">최근 추천${latest.meal ? ` · ${latest.meal}` : ''}</p>${(latest.result?.recipes ?? []).map((r, i) => recipeCard(r, i, latest.id)).join('')}` : ''}
    <p class="label">레시피북 ${book.length}개</p>
    ${book.length ? `<input type="search" placeholder="초성·재료로 검색 (예: ㄷㄱㅅㅅ, 계란 두부)" data-input="recipeQ" value="${esc(ui.rq)}" autocomplete="off">
      <div class="chips"><button class="chip ${ui.fav ? 'on' : ''}" data-act="recipeFavOnly" data-v="fav">★ 즐겨찾기 ${book.filter((r) => r.fav).length}</button><button class="chip ${ui.all ? 'on' : ''}" data-act="recipeFavOnly" data-v="all">전체 ${book.length}</button></div>` : ''}
    <div id="bookList">${bookList()}</div>
    ${importCard()}`;
}

// 검색 결과만 따로: 입력 중엔 이것만 다시 그려야 한글 조합(ㅍ+ㅏ→파)이 안 끊김
function linkRes() {
  const { name, q } = ui.link;
  const isLinked = (x) => (x.recipeAliases ?? []).includes(name);
  const linked = (store.state.pantry ?? []).filter(isLinked).map((x) => ({ x }));
  const hits = searchPantry(store.state.pantry, q); // 초성·단어 맞는 것 먼저, 그다음 글자 겹치는 것
  const candidates = [...hits, ...rankPantry(store.state.pantry, q).map(({ x }) => x).filter((x) => !hits.includes(x))].filter((x) => !isLinked(x)).slice(0, 12).map((x) => ({ x }));
  return `${linked.length ? `<p class="small label">현재 연결</p>${linked.map(({ x }) => `<div class="row"><span>${esc(x.name)}</span><button class="ghost" data-act="stockLinkRemove" data-id="${x.id}" data-name="${esc(name)}">연결 해제</button></div>`).join('')}` : ''}
      ${!q.trim() ? '<p class="small muted">가진 재료 이름을 쳐봐. 초성도 돼.</p>' : candidates.length ? `<div class="chips wrap">${candidates.map(({ x }) => `<button class="chip" data-act="stockLinkSave" data-id="${x.id}">${STORAGES.find((z) => z[0] === storageOf(x))[2]} ${esc(x.name)} · ${fmtQ(x)}</button>`).join('')}</div>` : '<p class="small muted">겹치는 이름이 없어. 검색어를 바꿔봐.</p>'}`;
}
function stockLinkSheet() {
  if (!ui.link) return;
  const { name, q } = ui.link, box = document.getElementById('sheet');
  box.innerHTML = `<button class="sheet-bg" data-act="noteClose" aria-label="닫기"></button>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetT">
      <div class="row"><h3 id="sheetT">${esc(name)} 연결</h3><button class="icon" data-act="noteClose" aria-label="닫기">✕</button></div>
      <p class="small muted">가진 재료(냉장·냉동·실온)에서 찾아서 골라. 고른 재료만 다음부터 이 이름과 연결돼.</p>
      <input type="search" data-input="stockLinkQ" value="${esc(q)}" placeholder="재료 이름 검색" autocomplete="off">
      <div id="linkRes">${linkRes()}</div>
    </div>`;
  box.hidden = false; document.body.classList.add('sheet-on');
}
function closeLinkSheet() {
  ui.link = null;
  const box = document.getElementById('sheet'); box.hidden = true; box.innerHTML = '';
  document.body.classList.remove('sheet-on');
}
// 재료 조정 화면: 재료 이름 누르면 검색창이 뜸. 쳐서(초성 OK) 지금 냉장고(냉장·냉동·실온)에 있는 재료를 골라 바꿔 끼움
function swapList() {
  const sw = ui.swap, x = ui.b?.items[sw?.i];
  if (!x) return '';
  const my = store.state.myIngr ?? [], q = sw.q.trim();
  if (!q) return '<p class="small muted">가진 재료 이름을 쳐봐. 초성도 돼 (예: ㅍㄹㅌ).</p>';
  const { rows, same } = swapCandidates(store.state.pantry, q, x.name);
  const stg = (y) => STORAGES.find((z) => z[0] === storageOf(y));
  if (!rows.length) return same.length
    ? `<p class="small muted">가진 재료 중 ‘${esc(q)}’는 지금 넣은 ${esc(x.name)}(${[...new Set(same.map((y) => stg(y)[1]))].join('·')})뿐이야.</p>`
    : `<p class="small muted">냉장·냉동·실온 다 봤는데 ‘${esc(q)}’ 없어.</p>`;
  const kcal = (y) => { const z = swapItem(x, y.name, my); return z.per ? ` · ${Math.round(z.per.kcal * z.qty)}kcal` : ''; };
  return rows.slice(0, 12).map((y) => `<button class="chip" data-act="bSwap" data-id="${y.id}">${stg(y)[2]} ${esc(y.name)}${kcal(y)}</button>`).join('');
}
function swapSheet() {
  const x = ui.b?.items[ui.swap?.i];
  if (!x) return;
  const box = document.getElementById('sheet');
  box.innerHTML = `<button class="sheet-bg" data-act="noteClose" aria-label="닫기"></button>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetT">
      <div class="row"><h3 id="sheetT">${esc(x.name)} 대신</h3><button class="icon" data-act="noteClose" aria-label="닫기">✕</button></div>
      <p class="small muted">가진 재료(냉장·냉동·실온)에서 넣을 걸 찾아. 양(${fmtN(x.qty)}${esc(x.unit)})은 그대로, 영양은 고른 재료 기준이야.${ui.b.src ? ' 다음부터 이 레시피 이름도 고른 재료로 알아봐.' : ''}</p>
      <input type="search" data-input="bSwapQ" value="${esc(ui.swap.q)}" placeholder="가진 재료 검색 (초성 OK)" autocomplete="off" autofocus>
      <div id="swapList" class="chips wrap">${swapList()}</div>
    </div>`;
  box.hidden = false; document.body.classList.add('sheet-on');
  box.querySelector('[data-input="bSwapQ"]')?.focus?.();
}
function closeSwap() {
  ui.swap = null;
  const box = document.getElementById('sheet'); box.hidden = true; box.innerHTML = '';
  document.body.classList.remove('sheet-on');
}

// 레시피북: 기본은 접어 둠. 검색(초성·여러 재료)하거나 즐겨찾기·전체를 누를 때만 목록. 20개씩
// 순서: 많이 맞은 것 → 즐겨찾기 → 냉장고 재료로 만들 수 있는 비율
function bookList() {
  const book = store.state.recipes ?? [];
  if (!book.length) return '<p class="muted small">마음에 드는 추천을 저장하면 여기 모여.</p>';
  const q = ui.rq.trim();
  const hit = searchRecipes(book, q, store.state.pantry ?? []).filter(({ r }) => !ui.fav || r.fav);
  const sig = book.map((r) => r.id ?? r.title).join('|');
  if (ui.bookOrder?.sig !== sig) {
    const ids = book.map((r, i) => String(r.id ?? `${r.title}:${i}`));
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    ui.bookOrder = { sig, rank: new Map(ids.map((id, i) => [id, i])) };
  }
  const rank = (x) => ui.bookOrder.rank.get(String(x.r.id ?? `${x.r.title}:${x.i}`)) ?? x.i;
  hit.sort((a, b) => q ? b.hits - a.hits || !!b.r.fav - !!a.r.fav || b.have - a.have || rank(a) - rank(b) : rank(a) - rank(b));
  return (hit.slice(0, ui.rn).map(({ r, i }) => recipeCard(r, i, 'book')).join('') || (ui.fav && !q ? '<p class="muted small">☆ 즐겨찾기를 누르면 여기 모여.</p>' : '<p class="muted small">찾는 레시피가 없어.</p>'))
    + (hit.length > ui.rn ? `<button class="big ghost" data-act="recipeMore">더 보기 (${hit.length - ui.rn}개 남음)</button>` : '');
}

// 못 가져온 링크: 레시피북에 들어왔거나, 캡션 붙여 다시 보낸 중이거나, ✕로 뺀 건 숨김
function failedLinks(imp, wait) {
  const busy = new Set(wait.flatMap((r) => r.urls ?? [])), have = new Set((store.state.recipes ?? []).map((x) => x.source));
  return imp.filter((r) => r.status === 'done').flatMap((r) => r.result?.failed ?? []).filter((f) => !f.hide && !have.has(f.url) && !busy.has(f.url));
}

// 인스타 등에서 공유한 링크 → 레시피북. 인스타는 서버에서 못 읽어서 캡션·댓글 글이나 스크린샷을 같이 줘야 정리돼
function importCard() {
  const imp = reqs('import');
  const wait = imp.filter((r) => r.status === 'queued' || r.status === 'sent');
  const stuck = wait.filter((r) => needsCaption(r));
  const pending = wait.filter((r) => !stuck.includes(r)).reduce((n, r) => n + Math.max(r.urls.length, 1), 0);
  const failed = failedLinks(imp, wait);
  const link = (u) => (/^https?:/.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https:\/\/(www\.)?/, ''))}</a>` : esc(u));
  return `<section class="card"><h3>레시피 가져오기</h3>
    <p class="small muted">인스타는 서버가 못 읽어. 링크랑 같이 <b>캡션이나 댓글을 복사해서 붙여넣거나</b> 레시피가 보이는 <b>스크린샷</b>을 올려줘. 그러면 바로 레시피북에 정리돼.</p>
    ${pending ? `<p class="small">가져오는 중 ${pending}개${syncOn() ? '' : ' · 나 탭에서 동기화를 연결해야 보내져'}</p>` : ''}
    ${stuck.length ? `<p class="small warn">캡션이나 댓글이 필요해 ${stuck.length}개</p>${stuck.map((r) => `<form data-submit="importFix" data-id="${r.id}" class="stack"><p class="small">${link(r.urls[0] ?? '')}</p><textarea name="text" rows="3" placeholder="캡션·댓글 붙여넣기"></textarea><div class="row-in"><input type="file" name="shot" accept="image/*"><button>다시 보내기</button></div></form>`).join('')}` : ''}
    ${failed.length ? `<details><summary class="small warn">못 가져온 링크 ${failed.length}개</summary>${failed.slice(-10).map((f) => `<div class="imp-fail"><span class="small">${link(f.url)}</span>
      <div class="chips">${/^https?:/.test(f.url) ? `<a class="chip" href="${esc(f.url)}" target="_blank" rel="noopener">↗ 열기</a>` : ''}<button class="chip" data-act="importRetry" data-url="${esc(f.url)}">📋 캡션 붙이기</button><button class="chip" data-act="importDrop" data-url="${esc(f.url)}" aria-label="목록에서 빼기">✕</button></div></div>`).join('')}</details>` : ''}
    <form data-submit="importLink" class="stack" id="impForm">
      <input name="url" inputmode="url" placeholder="링크 (없어도 돼)">
      <textarea name="text" rows="3" placeholder="캡션·댓글 붙여넣기 (여러 번 이어 붙여도 돼)"></textarea>
      <div class="row-in"><input type="file" name="shot" accept="image/*"><button>가져오기</button></div>
    </form>
    <label class="small">인스타 저장 목록 한 번에 (내보내기 파일 saved_posts.json) <input type="file" accept=".json,.html,application/json,text/html" data-change="importSaved"></label>
    <details><summary class="small">직접 입력해서 레시피 추가</summary>
      <form data-submit="recipeAdd" class="stack">
        <input name="title" placeholder="이름 (예: 닭가슴살 덮밥)" required>
        <textarea name="uses" rows="4" placeholder="재료 (한 줄에 하나, 1인분 기준)&#10;닭가슴살 150 g&#10;밥 1 공기&#10;계란 1 개"></textarea>
        <textarea name="steps" rows="3" placeholder="만드는 법 (한 줄에 한 단계)"></textarea>
        <button>레시피북에 저장</button>
      </form>
    </details>
  </section>`;
}

// 링크+캡션·댓글 글+스크린샷 하나를 요청으로. 스크린샷이 있으면 바로 올림. 같은 링크로 캡션 기다리던 옛 요청은 취소(old)
async function sendImport(url, text, file, old) {
  if (!url && !file && text.length < 20) return toast('링크나 캡션·댓글, 스크린샷 중 하나는 넣어줘');
  if (url && !old && !newUrls(store.state, [url]).length) return toast('이미 넣은 링크야. 위 "캡션이 필요해"에서 붙여줘');
  const req = importRequests(url ? [url] : [], uid, new Date(), text, !!file)[0];
  if (file) {
    if (!syncOn()) return toast('나 탭에서 자동 동기화를 먼저 연결해줘 (스크린샷은 내 비공개 레포로 보내져)');
    toast('보내는 중…');
    try { await sendAiRequest(req, await resize(file, 1600)); } catch (e) { return toast(`보내기 실패: ${e.message}`); }
    req.status = 'sent';
  }
  if (old) old.status = 'cancel';
  (store.state.aiReqs ??= []).push(req);
  commit(); sync();
  toast(hasContent(req) ? '보냈어. 바로 정리할게' : '링크만 넣었어. 캡션·댓글이 있어야 정리돼');
  if (hasContent(req)) runAiNow();
}

// 링크들을 요청 큐에 넣음 (이미 있는 링크는 무시). 넣은 개수 반환
export function queueImport(text, onlyInsta = false) {
  const urls = newUrls(store.state, extractUrls(text, onlyInsta));
  if (urls.length) {
    (store.state.aiReqs ??= []).push(...importRequests(urls, uid, new Date(), urls.length === 1 ? String(text) : ''));
    commit();
    sync();
  }
  return urls.length;
}

// ---------- 냉장고·장보기 ----------
const stepOf = (u) => ({ g: 100, ml: 100, kg: 0.5, L: 0.5 })[u] ?? 1;
// 소비기한 표시: 지남·오늘·3일 이내는 빨갛게
const expTag = (d) => (d == null ? '' : d < 0 ? `<span class="small warn">기한 ${-d}일 지남</span>` : d === 0 ? '<span class="small warn">오늘까지</span>' : d <= soonN() ? `<span class="small warn">D-${d}</span>` : `<span class="small muted">D-${d}</span>`);
const soonN = () => store.state.settings.soonDays ?? 3;
const expShort = (d) => (d == null ? '' : d < 0 ? '지남' : d === 0 ? '오늘' : `D-${d}`);
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
addEventListener('hashchange', (ev) => { if (new URL(ev.newURL).hash === '#recipes') ui.bookOrder = null; });
// 냉장·냉동·실온 좌우 스와이프 (가로로 50px 넘게, 세로보다 많이 움직였을 때만)
let swipe0 = null;
addEventListener('touchstart', (ev) => { const t = ev.target.closest?.('[data-swipe="stg"]'); swipe0 = t && ev.touches.length === 1 ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null; }, { passive: true });
addEventListener('touchend', (ev) => {
  const a = swipe0; swipe0 = null;
  if (!a || !ev.changedTouches[0]) return;
  const dx = ev.changedTouches[0].clientX - a.x, dy = ev.changedTouches[0].clientY - a.y;
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  const ks = STORAGES.map((o) => o[0]), i = ks.indexOf(ui.stg) + (dx < 0 ? 1 : -1);
  if (i >= 0 && i < ks.length) { ui.stg = ks[i]; render(); }
}, { passive: true });

// 남은 양 링 (0~1), 조금 남으면 주황
const ring = (f, low) => `<svg class="ft-ring ${low ? 'low' : ''}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9" stroke-dasharray="${(f * 56.55).toFixed(1)} 56.55" transform="rotate(-90 12 12)"/></svg>`;
// 기한: 지남·내일까지 빨강 테두리, 임박 기준(설정) 안이면 주황 테두리, 2주 안이면 D-n 글자만
const expCls = (x, d) => (warnable(x) ? expLevel(d, soonN()) : 'none');
const expBadge = (x, d) => (warnable(x) && d != null && d <= 14 ? `<span class="ft-exp">${expShort(d)}</span>` : '');
function fridgeTile({ x, d }) {
  const low = isLow(x);
  return `<button class="ft ${expCls(x, d)} ${low ? 'low' : ''}" data-act="fridgePick" data-id="${x.id}" aria-label="${esc(x.name)} ${fmtQ(x)} ${expShort(d)}">
    <span class="ft-top"><span class="ft-ic" aria-hidden="true">${icoHtml(x)}</span>${ring(fillOf(x), low)}</span>
    <span class="ft-name">${esc(x.name)}</span><span class="ft-bot"><span class="ft-q">${fmtQ(x)}</span>${expBadge(x, d)}</span></button>`;
}
// 같은 대분류 묶음 한 칸: 누르면 제품 목록 팝업
function groupTile(g) {
  const units = new Set(g.items.map(({ x }) => x.unit)), wx = g.items.find(({ x }) => warnable(x))?.x;
  const q = units.size === 1 ? fmtQ({ qty: g.items.reduce((t, { x }) => t + (Number(x.qty) || 0), 0), unit: g.x.unit }) : '';
  return `<button class="ft grp ${wx ? expCls(wx, g.d) : 'none'}" data-act="fridgeGroup" data-c="${esc(g.cat)}" aria-label="${esc(g.cat)} ${g.items.length}종 ${expShort(g.d)}">
    <span class="ft-top"><span class="ft-ic" aria-hidden="true">${icoHtml(g.x)}</span><span class="ft-n">${g.items.length}종</span></span>
    <span class="ft-name">${esc(g.cat)}</span><span class="ft-bot"><span class="ft-q">${q}</span>${wx ? expBadge(wx, g.d) : ''}</span></button>`;
}
const icoHtml = (x) => (x.img ? `<img class="ico-img${drawingStk.has(x.img) ? ' drawing' : ''}" src="${x.img}" alt="">` : foodIcon(x.name, lookOf(x)[1], !!x.icon));
// ---------- AI Horde: 스티커로 자리 지키고 이모지 그림 기다림 (창 닫아도, 앱 다시 열어도 이어서 확인) ----------
let drawingStk = new Set(loadJobs().map((j) => j.stk)), hordeTimer = null; // 그리는 중인 스티커 → 아이콘이 반짝임
const typing = () => document.activeElement?.matches?.('input:not([type=file]):not([type=checkbox]):not([type=radio]), textarea, select');
const hordeLoop = () => { if (!hordeTimer && loadJobs().length) hordeTimer = setTimeout(hordeTick, POLL); };
async function hordeTick() {
  if (typing()) { hordeTimer = null; hordeLoop(); return; } // 입력 중엔 화면 안 바꿈 → 다음 바퀴에
  const { left, done } = await pollJobs(loadJobs());
  const ids = new Set([...left, ...done.map((d) => d.job)].map((j) => j.id));
  saveJobs([...left, ...loadJobs().filter((j) => !ids.has(j.id))]); // 확인하는 사이 새로 맡긴 건 남김
  drawingStk = new Set(loadJobs().map((j) => j.stk)); hordeTimer = null;
  let changed = false;
  for (const d of done) {
    const x = (store.state.pantry ?? []).find((y) => y.img === d.job.stk); // 그새 아이콘 바꿨으면 안 덮음
    if (!x) continue;
    if (d.state === 'done') {
      try { setIcon(store.state, x.name, { img: await cleanEmoji(d.img), alt: x.alt }); changed = true; toast(`${x.name} 이모지로 바꿈`); }
      catch { toast(`${x.name} 이모지 그림을 못 읽었어. 스티커 그대로`); }
    } else toast(`${x.name} 이모지는 못 그렸어 (${d.why}). 스티커 그대로`);
  }
  if (done.length) { if (changed) commit(); else render(); refreshStock(); }
  hordeLoop();
}
async function startHorde(name, webp64, stk) {
  const old = loadJobs().filter((j) => j.name === name);
  old.forEach((j) => hordeCancel(j.id));
  try {
    const id = await hordeSubmit(webp64);
    saveJobs([...loadJobs().filter((j) => j.name !== name), { name, id, t: Date.now(), stk }]);
    drawingStk = new Set(loadJobs().map((j) => j.stk));
    toast(`${name} 스티커로 먼저 바꿨어. 🎨 이모지 그리는 중`);
    hordeLoop();
  } catch (e) { toast(`스티커로 만들었어 (이모지 그림 맡기기 실패: ${e?.message || '인터넷'})`); }
}
hordeLoop();
// 냉장고 칸 팝업(#sheet): 수량 −/+·직접 입력, 기한, 다 먹음. #main 밖이라 재고가 바뀌어 화면이 다시 그려져도 안 닫힘
let stockSheet = null, stockEditing = false, groupSheet = null;
const secOpen = new Set(); // 식재료 화면에서 '전체 N개'로 펼친 칸
// 아이콘 사진 찾기 (칸 팝업 안): { id, q: 검색어, busy, urls }
let icoFind = null, icoMake = null; // icoMake: 사진 → 이모지 만드는 중인 재고 id
async function runFind(id, q) {
  icoFind = { id, q, busy: true, urls: [] }; refreshStock();
  let urls = [];
  try { urls = await searchImages(q); } catch { /* 인터넷 없음 등 → 못 찾았어 */ }
  if (icoFind?.id !== id || icoFind.q !== q) return;
  icoFind = { id, q, busy: false, urls }; refreshStock();
}
const icoFindHtml = (x) => {
  if (icoFind?.id !== x.id) return '';
  const f = icoFind;
  return `<div class="ico-find"><div class="row2"><input type="search" value="${esc(f.q)}" data-change="icoFindQ" data-id="${x.id}" aria-label="사진 찾을 말" maxlength="30" autocomplete="off"><a class="chip" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(f.q)}" target="_blank" rel="noopener">구글 이미지 ↗</a></div>
    <div class="ico-res">${f.busy ? '<span class="small muted">찾는 중…</span>' : f.urls.length ? f.urls.map((u) => `<button class="ico-r" data-act="icoUse" data-id="${x.id}" data-u="${esc(u)}" aria-label="이 사진으로"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join('') : '<span class="small muted">못 찾았어. 다른 말로 찾아봐.</span>'}</div>
    <p class="small muted">구글에서 고른 사진은 길게 눌러 저장한 뒤 📷 사진으로 넣어.</p></div>`;
};
// 고른 사진(주소·파일) → 제미나이 3D 이모지, 안 되면 스티커로 자리 지키고 AI Horde가 그려오면 바꿈. 원본 사진은 옆 칩으로 바꿔 쓸 수 있게 alt에
async function toIcon(id, src, fail) {
  const x0 = store.state.pantry.find((y) => y.id === id); if (!x0 || icoMake) return;
  const name = x0.name;
  icoMake = id; icoFind = null; refreshStock();
  try {
    const r = await makeIcon(src, name);
    setIcon(store.state, name, { img: r.img, alt: r.alt }); commit();
    if (r.by === 'gemini') toast(`${name} 이모지로 바꿈`);
    else if (r.horde) await startHorde(name, r.horde, r.img); // 무료 AI Horde가 그려오면 바꿈
    else toast(`제미나이 그림이 안 돼서 스티커로 만들었어${r.why ? ` (${r.why})` : ''}`);
  } catch { toast(fail); }
  icoMake = null; refreshStock();
}
// 대분류 묶음 팝업: 제품별 양·기한, 누르면 그 제품 팝업
const groupItems = (cat) => (store.state.pantry ?? []).filter((x) => storageOf(x) === (ui.stg ?? 'fridge') && sameIngr(catOf(x), cat))
  .map((x) => ({ x, d: expDays(x.exp, today()) })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9) || a.x.name.localeCompare(b.x.name));
function openGroup(cat) {
  const xs = groupItems(cat), box = document.getElementById('sheet');
  if (xs.length < 2) { if (xs.length) { groupSheet = null; openStock(xs[0].x.id); } else closeStock(); return; }
  groupSheet = cat; stockSheet = null; stockEditing = false;
  box.innerHTML = `<button class="sheet-bg" data-act="noteClose" aria-label="닫기"></button>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetT">
      <div class="row"><h3 id="sheetT">${foodIcon(cat, lookOf({ name: cat })[1])} ${esc(cat)} <span class="small muted">${xs.length}종</span></h3><button class="icon" data-act="noteClose" aria-label="닫기">✕</button></div>
      <p class="small muted">레시피에 ${esc(cat)} 나오면 기한 빠른 것부터 빠져.</p>
      ${xs.map(({ x, d }) => `<button class="pick food" data-act="fridgePick" data-id="${x.id}"><span class="pk-name">${icoHtml(x)} ${esc(x.name)} ${warnable(x) ? expTag(d) : ''}</span><span class="pk-nut">${fmtQ(x)}</span></button>`).join('')}
    </div>`;
  box.hidden = false;
  document.body.classList.add('sheet-on');
}
// 대분류 칸: 치면(초성 OK) 냉장고 대분류·영양표 재료 이름이 칩으로 뜸
function catSug(id, q) {
  if (!q.trim()) return '';
  const opts = [...new Set([...(store.state.pantry ?? []).map(catOf).filter(Boolean), ...INGREDIENTS.map((y) => y.name)])];
  return searchNames(opts, q, (c) => c).filter((c) => c !== q.trim()).slice(0, 8)
    .map((c) => `<button class="chip" data-act="stockCatPick" data-id="${id}" data-v="${esc(c)}">${esc(c)}</button>`).join('');
}
let catTimer = null;
function openStock(id) {
  const x = store.state.pantry.find((y) => y.id === id), box = document.getElementById('sheet');
  if (!x) { closeStock(); return; }
  stockSheet = id;
  const d = expDays(x.exp, today()), st = stepOf(x.unit), cat = catOf(x), auto = typeof x.cat !== 'string';
  const back = groupSheet && groupItems(groupSheet).length > 1 ? `<button class="chip" data-act="fridgeGroup" data-c="${esc(groupSheet)}">‹ ${esc(groupSheet)} 목록</button>` : '';
  box.innerHTML = `<button class="sheet-bg" data-act="noteClose" aria-label="닫기"></button>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetT">${back}
      <div class="row">${stockEditing ? `<input id="stockN" class="stock-name" value="${esc(x.name)}" aria-label="재료 이름" data-change="stockName" data-id="${x.id}" maxlength="30">` : `<h3 id="sheetT">${icoHtml(x)} ${esc(x.name)} ${warnable(x) ? expTag(d) : ''} <button class="icon" data-act="stockEditName" aria-label="이름 수정">✏️</button></h3>`}<button class="icon" data-act="noteClose" aria-label="닫기">✕</button></div>
      <label class="small muted" for="stockQ">수량 (${esc(x.unit)})</label>
      <div class="qty"><button class="icon" data-act="stock" data-id="${x.id}" data-d="-${st}" aria-label="줄이기">−</button>
        <input id="stockQ" type="number" inputmode="decimal" step="any" min="0" value="${x.qty}" data-change="stockQty" data-id="${x.id}" aria-label="${esc(x.name)} 수량">
        <button class="icon" data-act="stock" data-id="${x.id}" data-d="${st}" aria-label="늘리기">+</button></div>
      <label class="small muted">대분류 ${auto ? (cat ? '(자동)' : '') : '<button type="button" class="chip" data-act="stockCatAuto" data-id="' + x.id + '">자동으로</button>'}<input type="search" value="${esc(cat)}" placeholder="없음 (예: 요거트)" data-input="stockCatQ" data-change="stockCat" data-id="${x.id}" aria-label="${esc(x.name)} 대분류" maxlength="20" autocomplete="off"></label>
      <div id="catSug" class="chips wrap"></div>
      <p class="small muted">레시피에 대분류 이름이 나오면 이 재료에서 빠져. 비우면 묶지 않아.</p>
      <label class="small muted">칸 <select data-change="stockShelf" data-id="${x.id}" aria-label="${esc(x.name)} 칸">${shelvesOf(storageOf(x)).map(([k, l, ic]) => `<option value="${k}" ${k === lookOf(x)[0] ? 'selected' : ''}>${ic} ${l}</option>`).join('')}</select></label>
      <div class="small muted">아이콘</div><div class="ico-cur">${icoMake === x.id ? '<span class="chip on small">✨ 만드는 중…</span>' : `<span class="chip on">${icoHtml(x)}${drawingStk.has(x.img) ? ' 🎨' : ''}</span>${x.img && x.alt ? `<button class="chip" data-act="icoSwap" data-id="${x.id}" aria-label="다른 쪽 그림으로"><img class="ico-img" src="${x.alt}" alt=""></button>` : ''}`}<button class="chip ${icoFind?.id === x.id ? 'on' : ''}" data-act="icoFind" data-id="${x.id}">🔍 찾기</button><label class="chip">📷 사진<input type="file" accept="image/*" hidden data-change="stockImg" data-id="${x.id}"></label>${x.icon || x.img ? `<button class="chip" data-act="stockIcon" data-id="${x.id}" data-v="">자동</button>` : ''}</div>${icoFindHtml(x)}
      <details class="ico-fold" data-fold="ico" ${foldOpen.has('ico') ? 'open' : ''}><summary class="small">아이콘 바꾸기</summary><div class="ico-groups">${ICON_GROUPS.map(([g, es]) => `<div class="small muted">${g}</div><div class="ico-pick">${es.map((e) => `<button class="chip ${!x.img && lookOf(x)[1] === e ? 'on' : ''}" data-act="stockIcon" data-id="${x.id}" data-v="${e}" aria-label="${e}">${emojiIcon(e)}</button>`).join('')}</div>`).join('')}</div></details>
      <label class="small muted">단위 <select data-change="stockUnit" data-id="${x.id}" aria-label="${esc(x.name)} 단위">${[...new Set([x.unit, ...UNITS])].map((u) => `<option ${u === x.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      <label class="small muted">위치 <select data-change="stockStorage" data-id="${x.id}" aria-label="${esc(x.name)} 보관 위치">${STORAGES.map(([k, l, ic]) => `<option value="${k}" ${k === storageOf(x) ? 'selected' : ''}>${ic} ${l}</option>`).join('')}</select></label>
      <label class="small muted">기한 <input type="date" class="exp-date" data-change="stockExp" data-id="${x.id}" value="${x.exp ?? ''}" aria-label="${esc(x.name)} 소비기한"></label>
      <div class="row2">${(store.state.shop ?? []).some((y) => !y.done && y.name === x.name) ? '<button class="ghost" disabled>🛒 장보기에 있음</button>' : `<button class="ghost" data-act="stockShop" data-id="${x.id}">🛒 장보기에 추가</button>`}<button class="ghost" data-act="stockDone" data-id="${x.id}">다 먹음</button></div>
    </div>`;
  box.hidden = false;
  document.body.classList.add('sheet-on');
}
function closeStock() {
  stockSheet = null; stockEditing = false; groupSheet = null; icoFind = null;
  const box = document.getElementById('sheet');
  box.hidden = true; box.innerHTML = '';
  document.body.classList.remove('sheet-on');
}
const refreshStock = () => { if (stockSheet) openStock(stockSheet); };

export function pantryView() {
  const s = store.state;
  const t = today();
  // 기한 급한 것 먼저, 기한 없는 건 이름순으로 뒤에
  const pantry = (s.pantry ?? []).map((x) => ({ x, d: expDays(x.exp, t) })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9) || a.x.name.localeCompare(b.x.name));
  const shop = s.shop ?? [];
  const unitSel = (cur) => `<select name="unit">${[...new Set([...(cur ? [cur] : []), ...UNITS])].map((u) => `<option ${u === cur ? 'selected' : ''}>${u}</option>`).join('')}</select>`;
  const left = shop.filter((x) => !x.done), mode = ui.addTo ?? 'fridge';
  const cur = ui.stg ?? 'fridge';
  const stgSel = `<label class="small muted">위치 <select name="storage" aria-label="보관 위치"><option value="">자동</option>${STORAGES.map(([k, l]) => `<option value="${k}" ${k === cur && k !== 'fridge' ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
  const expRow = (sel = stgSel) => `${sel}<label class="small muted">기한 <input type="date" name="exp" aria-label="소비기한(선택)"></label>${[3, 7, 14].map((n) => `<button type="button" class="chip" data-act="expQuick" data-n="${n}">+${n === 7 ? '1주' : n === 14 ? '2주' : `${n}일`}</button>`).join('')}`;
  const warn = pantry.filter(({ x, d }) => warnable(x) && d != null && d <= 7).length, low = pantry.filter(({ x }) => isLow(x)).length;
  const stg = STORAGES.some((o) => o[0] === ui.stg) ? ui.stg : 'fridge';
  const fq = (ui.fq ?? '').trim().toLowerCase(), hit = ({ x }) => !fq || x.name.toLowerCase().includes(fq) || catOf(x).toLowerCase().includes(fq);
  // 같은 대분류 2개 이상은 한 칸. 칸·아이콘은 대분류 이름에 맞는 제품(요거트 → 유제품 칸) 기준
  const here = groupByCat(pantry.filter(({ x }) => storageOf(x) === stg).filter(hit))
    .map((g) => { if (!g.cat) return g; const k = lookOf({ name: g.cat, storage: stg })[0]; return { ...g, x: (g.items.find((p) => lookOf(p.x)[0] === k) ?? g.items[0]).x }; });
  const cnt = (k) => pantry.filter(({ x }) => storageOf(x) === k).filter(hit).length;
  const tab = `<div class="stg-tabs" role="tablist">${STORAGES.map(([k, l]) => `<button role="tab" aria-selected="${k === stg}" class="${k === stg ? 'on' : ''}" data-act="stgTab" data-k="${k}">${l} ${cnt(k)}</button>`).join('')}</div>`;
  // 같은 아이콘끼리 묶기: 묶음 순서는 가장 급한 항목 기준(이미 기한순), 사진 아이콘은 맨 뒤
  const grp = (xs) => { const m = new Map(); xs.forEach((p) => { const k = p.x.img ? '\u0000img' : lookOf(p.x)[1]; (m.get(k) ?? m.set(k, []).get(k)).push(p); }); const img = m.get('\u0000img'); m.delete('\u0000img'); return [...m.values(), ...(img ? [img] : [])].flat(); };
  // 칸마다 큰 제목 + 3칸 큰 타일. 6개 넘으면 '전체 N개'로 펼침. 빈 칸은 맨 아래 한 줄
  const empty = [];
  const sec = ([k, label]) => {
    const on = grp(here.filter(({ x }) => lookOf(x)[0] === k));
    if (!on.length) { if (!fq) empty.push(label.replace(/ ·.*/, '')); return ''; }
    const key = `${stg}:${k}`, open = fq || secOpen.has(key), cut = on.length > 6 && !open;
    return `<section class="fsec"><div class="fsec-h"><h2>${esc(label.replace(/ ·.*/, ''))}</h2>${on.length > 6 ? `<button class="fsec-more" data-act="secMore" data-k="${key}">${open ? '접기' : `전체 ${on.length}개`}</button>` : ''}</div>
      <div class="fgrid">${(cut ? on.slice(0, 6) : on).map((p) => (p.cat ? groupTile(p) : fridgeTile(p))).join('')}</div></section>`;
  };
  // 냉동실은 칸 없이 한 덩어리
  const secs = stg === 'freezer' ? (here.length ? `<section class="fsec"><div class="fgrid">${grp(here).map((p) => (p.cat ? groupTile(p) : fridgeTile(p))).join('')}</div></section>` : '') : shelvesOf(stg).map(sec).join('');
  const body = secs
    + (empty.length ? `<p class="fempty">빈 칸 · ${esc(empty.join(', '))}</p>` : '') + (!here.length ? `<p class="fempty">${fq ? '찾는 재료 없어' : '비었어'}</p>` : '');
  const waiting = reqs('note').filter((r) => r.from === 'pantry' && r.status === 'sent').length;
  return `<div class="row"><h1 class="hello">식재료</h1><span><a class="icon" href="#me/fridge" aria-label="식재료 설정"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg></a><button class="icon" data-act="dietBack" aria-label="닫기">✕</button></span></div>
    <input type="search" class="fridge-q" placeholder="재료 이름 검색" data-input="fridgeQ" value="${esc(ui.fq ?? '')}" autocomplete="off" aria-label="재료 이름 검색">
    <div class="fhead"><span>${pantry.length ? (warn || low ? `곧 먹을 거 ${warn}개 · 조금 남은 거 ${low}개` : '다 넉넉해') : ''}</span><a class="small" href="#recipes">레시피북 ›</a></div>
    <div id="fridgeBody">${tab}<div class="stg-pane" data-swipe="stg">${body}</div></div>
    ${(() => { const xs = noteShown((r) => r.from === 'pantry'); const w = xs.filter((r) => r.status === 'sent' || r.status === 'queued').length; return aiFold('pantry', 'AI 반영 내역', noteResults((r) => r.from === 'pantry'), { wait: w, fresh: xs.filter((r) => r.status === 'done' && !r.read).length }); })()}
    <section class="card"><div class="row"><h3>넣기</h3><div class="seg-s">${[['fridge', '재고에 넣기'], ['shop', '살 것 목록']].map(([k, l]) => `<button class="${mode === k ? 'on' : ''}" data-act="addMode" data-m="${k}">${l}</button>`).join('')}</div></div>
      ${mode === 'fridge' ? `<div class="stg-pick" role="radiogroup" aria-label="넣을 보관 위치"><span class="small muted">어디에?</span>${STORAGES.map(([k, l, ic]) => `<button type="button" role="radio" aria-checked="${k === cur}" class="chip ${k === cur ? 'on' : ''}" data-act="stgTab" data-k="${k}">${ic} ${l}</button>`).join('')}</div>
      <form data-submit="fridgeNote"><textarea name="text" placeholder="말로 쭉 (${STORAGES.find((o) => o[0] === cur)?.[1]}에 넣는 걸로): 계란 30개, 닭가슴살 2kg 12/20까지, 우유 1L 샀어 / 양파 다 씀" required></textarea>
        <div class="row2"><button>말로 보내기</button><label class="filebtn tint-label">사진으로 넣기<input type="file" accept="image/*" capture="environment" data-change="fridgePhoto" hidden></label></div>
        <p class="small muted">${waiting ? `${waiting}개 알아듣는 중 · ` : ''}장본 거·영수증·냉장고 안을 찍어도 돼. AI가 읽어서 재고에 넣어줘.</p></form>
      <form data-submit="stockAdd" class="grid3"><input name="name" placeholder="재료" required><input name="qty" inputmode="decimal" placeholder="양" required>${unitSel()}<button class="primary">넣기</button>
        <div class="full exp-row">${expRow(`<input type="hidden" name="storage" value="${cur}">`)}</div></form>`
      : `${shopPicker('list')}
      <p class="small muted">가진 재료·전에 산 건 눌러서 넣어 (사면 그 재고에 더해져). 없는 것만 이름 적고 엔터. 레시피에 없는 재료도 여기로 넘어와.</p>`}
      ${left.length ? `<button class="shop-mode" data-act="shopGo" data-h="shop">🛒 마트에서 장보기 모드 <b>${left.length}</b></button>` : ''}
      ${shop.length ? `<details class="shop-fold" data-fold="shop" ${foldOpen.has('shop') ? 'open' : ''}><summary><b>장보기 ${left.length}</b> <span class="small muted">${esc(left.slice(0, 3).map((x) => x.name).join(', '))}${left.length > 3 ? ' …' : ''}</span></summary>
        ${shop.map((x) => `<div class="food-row ${x.done ? 'done' : ''}"><div><span>${esc(x.name)}</span><span class="small muted">${x.qty ? fmtQ(x) : ''}</span></div>
          <span class="qty">${x.done ? '' : `<button class="chip ${ui.buy === x.id ? 'on' : ''}" data-act="shopBuy" data-id="${x.id}">샀어 → 식재료</button>`}<button class="icon" data-act="shopRm" data-id="${x.id}" aria-label="삭제">✕</button></span></div>
          ${ui.buy === x.id && !x.done ? `<form data-submit="shopBought" data-id="${x.id}" class="grid3 buy-form"><input name="name" value="${esc(x.name)}" required><input name="qty" inputmode="decimal" placeholder="양" value="${x.qty || ''}">${unitSel(x.unit)}<button class="primary">식재료로</button>
            <div class="full exp-row">${expRow()}</div></form>` : ''}`).join('')}</details>` : ''}</section>`;
}

// ---------- 살 것 고르기 (냉장고 '살 것 목록'·장보기 모드 공용) ----------
// 가진 재료·내 재료·전에 산 건 칩 한 번 탭. 검색어 비면 얼마 안 남은 것·전에 샀는데 지금 없는 것. 없는 것만 글자로(엔터 또는 '새로' 칩)
function shopSug(w) {
  const q = (ui.sq ?? '').trim(), xs = shopSuggest(store.state, q);
  const exact = xs.some((x) => x.name.replace(/\s/g, '') === q.replace(/\s/g, ''));
  const chips = xs.map((x) => `<button class="chip" data-act="shopPick" data-w="${w}" data-name="${esc(x.name)}">+ ${x.have ? icoHtml(x) + ' ' : ''}${esc(x.name)}${x.low ? ' <span class="small warn">조금 남음</span>' : x.have ? '' : ' <span class="small muted">전에 삼</span>'}</button>`).join('');
  const add = q && !exact ? `<button class="chip on" data-act="shopPick" data-w="${w}" data-name="${esc(q)}">＋ 새로 ‘${esc(q)}’</button>` : '';
  return chips + add || `<span class="small muted">${q ? '' : '위에서 찾아. 얼마 안 남은 재료는 여기 바로 떠.'}</span>`;
}
const shopPicker = (w) => `<form data-submit="shopType" data-w="${w}"><input type="search" name="q" placeholder="가진 재료 찾기 (초성 OK) · 없으면 적고 엔터" data-input="shopQ" data-w="${w}" value="${esc(ui.sq ?? '')}" autocomplete="off" aria-label="살 것 찾기"></form>
  <div id="shopSug-${w}" class="chips wrap">${shopSug(w)}</div>`;
// 이름으로 살 것 넣기: 가진 재료면 그 이름·단위·위치로. 장보기 모드(spot)는 담은 채로, 이미 목록에 있으면 그걸 담음
function shopPut(w, name) {
  name = String(name ?? '').trim();
  if (!name) return;
  const shop = (store.state.shop ??= []);
  const it = shopPool(store.state).find((x) => x.name === name) ?? { name };
  const x = addToShop(shop, it, uid, w === 'spot');
  const old = !x && shop.find((y) => !y.done && y.name.replace(/\s/g, '') === name.replace(/\s/g, ''));
  if (old && w === 'spot') old.got = true;
  ui.sq = '';
  toast(x ? `${x.name} ${w === 'spot' ? '담음' : '목록에 넣음'}` : old && w === 'spot' ? `${old.name} 담음` : '이미 목록에 있어');
  if (w === 'list') foldOpen.add('shop');
  commit();
}

// ---------- 장보기 모드 (마트에서) ----------
// 큰 글씨 체크리스트: 탭 한 번에 담음/취소(앱 닫아도 유지). '다 샀어'에서 실제 산 대로 고쳐 한 번에 재고로
const unitPick = (cur, name = 'unit') => `<select name="${name}">${[...new Set([...(cur ? [cur] : []), ...UNITS])].map((u) => `<option ${u === cur ? 'selected' : ''}>${u}</option>`).join('')}</select>`;
// 장보기 목록 (나 탭에서 바로): 안 산 것 보고 ✕로 빼고, 가진 재료 칩·이름으로 바로 넣기. 마트 가면 장보기 모드로
let shopFrom = null;
window.addEventListener('hashchange', (e) => { if (location.hash === '#shop/list') shopFrom = new URL(e.oldURL).hash || null; });
export function shopView(step) {
  const left = shopLeft(store.state.shop), got = left.filter((x) => x.got), todo = left.filter((x) => !x.got);
  if (step === 'list') {
    return `<div class="row"><h1 class="hello">장보기</h1><button class="icon" data-act="shopBack" aria-label="닫기">✕</button></div>
      <section class="card">${left.length ? left.map((x) => `<div class="food-row"><div><span>${esc(x.name)}</span><span class="small muted">${x.qty ? fmtQ(x) : ''}</span></div><span class="qty"><button class="icon" data-act="shopRm" data-id="${x.id}" aria-label="${esc(x.name)} 빼기">✕</button></span></div>`).join('') : '<p class="muted">살 거 없어. 아래에서 눌러 넣어.</p>'}</section>
      <section class="card"><h3>살 거 넣기</h3>${shopPicker('list')}</section>
      ${left.length ? `<button class="shop-mode" data-act="shopGo" data-h="shop">🛒 마트에서 장보기 모드 <b>${left.length}</b></button>` : ''}`;
  }
  if (step === 'done') {
    if (!got.length) return `<div class="row"><h1 class="hello">산 거 확인</h1><button class="icon" data-act="shopGo" data-h="shop" aria-label="뒤로">‹</button></div><p class="muted">담은 게 없어. 장보기에서 먼저 체크해.</p>`;
    return `<div class="row"><h1 class="hello">산 거 확인</h1><button class="icon" data-act="shopGo" data-h="shop" aria-label="뒤로">‹</button></div>
      <p class="small muted">실제로 산 대로 고쳐. 양을 비우면 장보기에서 체크만 하고 재고엔 안 넣어.</p>
      <form data-submit="shopCheckout">${got.map((x) => `<div class="card shop-ck"><input type="hidden" name="id" value="${x.id}">
        <div class="grid3 shop-ck-g"><input name="name_${x.id}" value="${esc(x.name)}" aria-label="이름" required><input name="qty_${x.id}" inputmode="decimal" placeholder="양" value="${x.qty || ''}" aria-label="양">${unitPick(x.unit, `unit_${x.id}`)}</div>
        <div class="exp-row"><label class="small muted">위치 <select name="storage_${x.id}" aria-label="보관 위치">${STORAGES.map(([k, l]) => `<option value="${k}" ${k === (shopStorage(x, store.state.pantry) ?? guessStorage(x.name)) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="small muted">기한 <input type="date" name="exp_${x.id}" aria-label="소비기한(선택)"></label>${[3, 7, 14].map((n) => `<button type="button" class="chip" data-act="shopExp" data-f="exp_${x.id}" data-n="${n}">+${n === 7 ? '1주' : n === 14 ? '2주' : `${n}일`}</button>`).join('')}</div></div>`).join('')}
        <button class="primary shop-big">${got.length}개 재고에 넣기</button></form>`;
  }
  const item = (x) => `<button class="shop-item ${x.got ? 'got' : ''}" data-act="shopGot" data-id="${x.id}" aria-pressed="${!!x.got}"><span class="ck" aria-hidden="true">${x.got ? '✓' : ''}</span><span class="nm">${esc(x.name)}</span><span class="q">${x.qty ? fmtQ(x) : ''}</span></button>`;
  return `<div class="row"><h1 class="hello">장보기</h1><button class="icon" data-act="shopGo" data-h="pantry" aria-label="닫기">✕</button></div>
    <p class="shop-prog">담음 <b>${got.length}</b> / ${left.length}</p>
    ${todo.length ? `<div class="shop-list">${todo.map(item).join('')}</div>` : left.length ? '<p class="muted">다 담았어. 아래 ‘다 샀어’ 눌러.</p>' : '<p class="muted">살 게 없어. 아래에 적으면 담은 걸로 들어가.</p>'}
    ${got.length ? `<p class="label">담은 거 (누르면 취소)</p><div class="shop-list">${got.map(item).join('')}</div>` : ''}
    <div class="shop-spot"><p class="label">목록에 없던 거 담기</p>${shopPicker('spot')}</div>
    <div class="shop-bar"><button class="primary shop-big" data-act="shopGo" data-h="shop/done" ${got.length ? '' : 'disabled'}>다 샀어 · ${got.length}개 확인</button></div>`;
}

const recipeOf = (src, i) => (src === 'book' ? store.state.recipes[i] : store.state.aiReqs.find((r) => r.id === src)?.result?.recipes?.[i]);

// ---------- 음식 추가 화면 ----------
const enc = (f) => esc(JSON.stringify({ name: f.name, serving: f.serving ?? '', kcal: f.kcal, p: f.p, c: f.c, f: f.f, water: estWater(f) }));
// 재료 목록(uses)이 있는 내 메뉴는 바로 넣지 않고 조정 화면으로
// 목록 한 칸: 윗줄 음식 이름(크게), 아래 kcal·단백질, 그 아래 재료·분량(작게, 두 줄까지)
const pick = (attrs, name, tag, nut, sub) => `<button class="pick food" ${attrs}><span class="pk-name">${esc(name)}${tag ? ` <span class="tag">${tag}</span>` : ''}</span><span class="pk-nut">${nut}</span>${sub ? `<span class="pk-sub">${esc(sub)}</span>` : ''}</button>`;
const row = (f, mine) => pick(f.uses?.length ? `data-act="bMenu" data-id="${f.id}"` : `data-act="dietAdd" data-food="${enc(f)}"`, f.name, mine ? '내 메뉴' : '', `${Math.round(f.kcal)}kcal · 단백질 ${Math.round(f.p)}g`, f.serving);
const recipeRow = ({ r, i }) => pick(`data-act="bOpen" data-src="book" data-i="${i}"`, r.title, `레시피${r.mine ? ' · 내 버전' : ''}`, `1인분 ${Math.round(r.kcal)}kcal · 단백질 ${Math.round(r.p)}g`, (r.mine ?? r.uses ?? []).filter((u) => +u.qty).map((u) => u.name).join(', '));

function results() {
  const s = store.state;
  const q = ui.q.trim();
  const mine = s.foods ?? [], book = s.recipes ?? [];
  if (!q) {
    const freq = frequentFoods(s).filter((f) => !mine.some((m) => m.name === f.name) && !book.some((r) => r.title === f.name)); // 내 메뉴·레시피는 아래에 따로
    const favs = book.map((r, i) => ({ r, i })).filter(({ r }) => r.fav).slice(0, 5);
    return `${freq.length ? `<p class="label">자주 먹은 것</p>${freq.slice(0, 3).map((f) => row(f)).join('')}` : ''}
      ${freq.length > 3 ? `<details class="more"><summary class="small muted">자주 먹은 것 ${freq.length - 3}개 더</summary>${freq.slice(3).map((f) => row(f)).join('')}</details>` : ''}
      ${mine.length ? `<p class="label">내 메뉴</p>${mine.slice(0, 3).map((f) => row(f, true)).join('')}` : ''}
      ${mine.length > 3 ? `<p class="small muted">내 메뉴 ${mine.length - 3}개 더는 위 검색창에 이름으로 찾아.</p>` : ''}
      ${favs.length ? `<p class="label">즐겨찾는 레시피</p>${favs.map(recipeRow).join('')}` : ''}
      ${book.length ? `<p class="small muted">레시피 ${book.length}개는 위 검색창에 이름·재료·초성으로 찾아.</p>` : ''}
      ${!freq.length && !mine.length && !book.length ? '<p class="muted small">음식 이름으로 검색해봐. 닭가슴살, 햇반, 김밥…</p>' : ''}`;
  }
  const hit = matcher(q);
  const a = mine.filter((f) => hit(f.name)).map((f) => row(f, true));
  const r = searchRecipes(book, q, s.pantry ?? []).slice(0, 8).map(recipeRow);
  const b = FOODS.map(foodFromRow).filter((f) => hit(f.name) && !mine.some((m) => m.name === f.name)).map((f) => row(f));
  return [...a, ...r, ...b].join('') || '<p class="muted small">없어. ‘재료로 만들기’에서 레시피를 찾거나 재료를 직접 조합하거나, 포장 제품은 라벨 값으로 넣어줘.</p>';
}

export function dietAddView(slot) {
  slot = decodeURIComponent(slot ?? '');
  if (!SLOTS.includes(slot)) slot = '간식';
  ui.slot = slot;
  // 말로 적기는 버튼으로 접어 두고, 누르면 검색창 바로 아래에 펼침
  return `<div class="row"><h2>${slot}에 추가</h2><button class="icon" data-act="dietBack" aria-label="닫기">✕</button></div>
    <input type="search" placeholder="음식·레시피 검색 (초성 OK)" data-input="dietQ" value="${esc(ui.q)}" autocomplete="off">
    <div class="add-ways three"><button class="tint" data-act="bNew">재료로 만들기</button>
      <label class="filebtn tint-label">사진으로 찾기<input type="file" accept="image/*" capture="environment" data-change="dietPhoto" hidden></label>
      <button class="tint ${ui.talk ? 'on' : ''}" data-act="talkToggle" aria-expanded="${!!ui.talk}">말로 적기</button></div>
    ${ui.talk ? `<form class="card talk-form" data-submit="aiMeal">
      <textarea name="text" id="mealText" placeholder="예: 그릭요거트 100g, 블루베리 20g, 꿀 5g, 단백질파우더 1스쿱 쉐이크" required></textarea>
      <button class="tint big">${slot}에 한 끼로 보내기</button>
      <p class="small muted">외식처럼 재료를 모를 때 AI가 영양 계산. 보내면 바로 계산해.</p></form>` : ''}
    <div id="dietList">${results()}</div>`;
}

// ---------- 재료로 만들기: 고른 재료(기본 = 냉장고)로 만들 수 있는 레시피 → 누르면 인분·양 조정 화면에서 기록 ----------
// 기본 선택: 기한 3일 이내거나 넉넉한 냉장고 재료. 직접 고른 재료(ck.extra)도 더해짐
function ckInit() {
  const t = today();
  const pantry = store.state.pantry ?? [];
  const on = pantry.filter((x) => { const d = warnable(x) ? expDays(x.exp, t) : null; return (d != null && d <= soonN()) || !isLow(x); }).map((x) => x.name);
  ui.ck = { sel: new Set(on.length ? on : pantry.map((x) => x.name)), extra: [], q: '', n: 10 };
}
const ckHave = () => [...ui.ck.sel, ...ui.ck.extra];
function ckSug() {
  const q = ui.ck.q.trim(), book = store.state.recipes ?? [];
  const taken = (n) => [...ckHave()].some((h) => sameIngr(h, n)) || (store.state.pantry ?? []).some((x) => pantryMatch(x, n));
  const pool = q ? [...new Set([...book.flatMap((r) => (r.uses ?? []).map((u) => u?.name)).filter((n) => n && !isStaple(n)), ...INGREDIENTS.map((x) => x.name)])].filter(matcher(q))
    : bookIngrs(book, 16);
  const xs = pool.filter((n) => !taken(n)).sort((a, b) => a.length - b.length).slice(0, q ? 12 : 8);
  const mine = q ? searchNames((store.state.pantry ?? []).filter((x) => !ui.ck.sel.has(x.name)), q).slice(0, 8) : []; // 안 고른 냉장고 재료
  return mine.map((x) => `<button class="chip" data-act="ckSel" data-name="${esc(x.name)}">+ ${icoHtml(x)} ${esc(x.name)}</button>`).join('')
    + xs.map((n) => `<button class="chip" data-act="ckAdd" data-name="${esc(n)}">+ ${esc(n)}</button>`).join('') || (q ? `<button class="chip" data-act="ckAdd" data-name="${esc(q)}">+ ${esc(q)}</button>` : '');
}
function cookCard(x) {
  const { r, i, got, miss, total } = x;
  const n = servOf('book', i);
  const m = (v) => Math.round((v ?? 0) * n * 10) / 10;
  return `<section class="card cook-card"><div class="row"><h3>${esc(r.title)}</h3><span class="small muted">${r.minutes ? `${r.minutes}분` : ''}</span></div>
    <p class="small"><b class="${miss.length ? '' : 'ok'}">있는 재료 ${got.length}/${total}</b> ${esc(got.map((u) => u.name).join(', '))}</p>
    ${miss.length ? `<p class="small warn">부족: ${esc(miss.map((u) => u.name).join(', '))} <button class="link" data-act="ckShop" data-i="${i}" data-n="${n}">장보기에 추가</button></p>` : ''}
    <p class="small muted">${Math.round((r.kcal ?? 0) * n)}kcal · 단백질 ${m(r.p)}g${n !== 1 ? ` (${n}인분)` : ''}</p>
    ${r.note ? `<p class="small rnote"><b>메모</b> ${esc(r.note)}</p>` : ''}
    <details><summary class="small">만드는 법</summary><ol class="small">${(r.steps ?? []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${r.source ? `<p class="small"><a href="${esc(r.source)}" target="_blank" rel="noopener">원본 보기</a></p>` : ''}</details>
    <div class="cook-go"><div class="serv"><button class="icon" data-act="recipeServ" data-src="book" data-i="${i}" data-d="-1" aria-label="인분 줄이기" ${n <= 0.5 ? 'disabled' : ''}>−</button><b>${n}인분</b><button class="icon" data-act="recipeServ" data-src="book" data-i="${i}" data-d="1" aria-label="인분 늘리기" ${n >= 10 ? 'disabled' : ''}>＋</button></div>
      <button class="primary" data-act="bOpen" data-src="book" data-i="${i}" data-n="${n}">먹었어 · 양 조정 ›</button></div></section>`;
}
export function cookView(slot) {
  slot = decodeURIComponent(slot ?? '');
  if (!SLOTS.includes(slot)) slot = ui.slot ?? '간식';
  ui.slot = slot;
  if (!ui.ck) ckInit();
  const s = store.state, ck = ui.ck, t = today();
  const pantry = (s.pantry ?? []).map((x) => ({ x, d: expDays(x.exp, t) })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
  const book = s.recipes ?? [];
  const have = [...ckHave(), ...pantry.filter(({ x }) => ck.sel.has(x.name)).map(({ x }) => x)];
  const soon = pantry.filter(({ x, d }) => warnable(x) && d != null && d <= soonN()).map(({ x }) => x);
  const list = cookable(book, have, soon);
  const chips = pantry.filter(({ x }) => ck.sel.has(x.name)).map(({ x, d }) => `<button class="chip on" data-act="ckSel" data-name="${esc(x.name)}" aria-pressed="true" aria-label="${esc(x.name)} 빼기">${icoHtml(x)} ${esc(x.name)}${d != null && d <= soonN() ? ` <small>${expShort(d)}</small>` : ''} ✕</button>`).join('')
    + ck.extra.map((n) => `<button class="chip on" data-act="ckRm" data-name="${esc(n)}" aria-label="${esc(n)} 빼기">${esc(n)} ✕</button>`).join('');
  const selNames = [...pantry.filter(({ x }) => ck.sel.has(x.name)).map(({ x }) => x.name), ...ck.extra], selN = selNames.length;
  const body = !book.length ? `<p class="muted small">레시피북이 비었어. <a href="#recipes">레시피</a>에서 인스타 링크를 가져오면 여기서 재료로 찾아줘.</p>`
    : !have.length ? `<p class="muted small">위에서 재료를 골라봐. 고른 재료를 많이 쓰는 레시피부터 보여줄게.</p>`
    : list.length ? `<p class="label">만들 수 있는 레시피 ${list.length}개 <span class="small muted">· 바로 만들 수 있는 것 먼저</span></p>${list.slice(0, ck.n).map(cookCard).join('')}
      ${list.length > ck.n ? `<button class="big ghost" data-act="ckMore">더 보기 (${list.length - ck.n}개 남음)</button>` : ''}`
    : '<p class="muted small">고른 재료로 만드는 레시피가 없어. 재료를 더 골라봐.</p>';
  return `<div class="row"><h2>재료로 만들기 <small class="muted">${slot}</small></h2><button class="icon" data-act="ckClose" aria-label="닫기">✕</button></div>
    <section class="card"><div class="row"><h3>${pantry.length ? '식재료' : '재료 고르기'}</h3><span class="small"><a href="#pantry">식재료 ${pantry.length} ›</a></span></div>
      ${pantry.length ? `<p class="small muted">기한 급한 거·넉넉한 거를 골라 뒀어 (${ck.sel.size}/${pantry.length}). 펼쳐서 눌러 빼고, 다른 재료는 아래에서 찾아 넣어.</p>` : '<p class="small muted">식재료가 비었어. 있는 재료를 골라봐 (식재료에 넣어 두면 다음부터 자동으로 골라져).</p>'}
      ${selN ? `<details class="ck-fold" data-fold="ckchips" ${foldOpen.has('ckchips') ? 'open' : ''}><summary><b>고른 재료 ${selN}</b> <span class="small muted">${esc(selNames.slice(0, 3).join(', '))}${selN > 3 ? ' …' : ''}</span></summary>
      <div class="chips wrap">${chips}</div></details>` : ''}
      <form data-submit="ckType" class="row-in"><input type="search" name="q" placeholder="재료 더 넣기 (예: 두부, ㄷㅂ)" data-input="ckQ" value="${esc(ck.q)}" autocomplete="off"><button>넣기</button></form>
      <div id="ckSug" class="chips wrap">${ckSug()}</div>
      <p class="small muted">소금·간장·식용유 같은 양념은 집에 있다고 치고 개수에서 뺐어.</p></section>
    ${body}
    ${pantry.length ? `<button class="ghost big" data-act="aiRecipe" data-v="${slot}">레시피북에 없는 걸로 AI 추천받기</button><p class="small muted">식재료로 새 레시피를 짜줘. 1~2분 뒤 레시피 화면에 떠.</p>` : ''}
    <section class="card"><div class="row"><h3>직접 조합하기</h3></div><p class="small muted">레시피 없이 재료를 하나씩 골라 영양을 계산해. 포장 제품은 라벨 값으로.</p>
      <button class="tint big" data-act="bFree">재료 골라 담기 ›</button></section>`;
}

// ---------- 재료 조정 화면: 레시피에서 시작하든 빈 상태에서 시작하든 같은 화면 ----------
// 기록은 원본 이름 그대로 한 끼(이번에 먹은 양)로만 남김. 변형 레시피는 안 만듦.
// 자주 쓰는 조정이면 '내 버전으로 저장'(레시피에 하나만, 덮어씀). 빈 상태에서 만든 건 '내 메뉴로 저장'(선택)
const fmtN = (x) => String(Math.round(x * 100) / 100);
function startBuild(b) {
  const pantry = store.state.pantry ?? [];
  ui.b = { q: '', save: false, stock: b.items.some((x) => pantry.some((y) => findIngr(y.name) && findIngr(y.name) === findIngr(x.name) || y.name === x.name)), ...b };
  saveCook();
  go('#build');
}
function recipeBuild(r, src, i, slot, back, n = 1) {
  const my = store.state.myIngr ?? [];
  const mine = src === 'book' && r.mine;
  return { title: r.title, src, i, slot, back, serv: n, ver: mine ? 'mine' : 'orig', items: servItems(mine ? mineItems(r, r.mine, my) : recipeItems(r), n) };
}
// 1인분 재료 줄 → n인분 (영양 per는 단위당이라 그대로)
// 넣은 재료 체크: 레시피별·같은 날만 기억 (재료 이름 기준이라 인분·순서가 바뀌어도 유지)
const DONE_KEY = 'fitlog-cooked';
const doneDay = () => new Date().toLocaleDateString('sv');
const doneKey = (b) => (b.src ? `${b.src}:${b.i}` : 'free');
function doneSet(b) {
  try { const d = JSON.parse(localStorage.getItem(DONE_KEY)); return new Set(d?.day === doneDay() ? d.m?.[doneKey(b)] ?? [] : []); } catch { return new Set(); }
}
function toggleDone(b, name) {
  let d; try { d = JSON.parse(localStorage.getItem(DONE_KEY)); } catch { d = null; }
  if (d?.day !== doneDay()) d = { day: doneDay(), m: {} };
  const set = new Set(d.m[doneKey(b)] ?? []);
  set.has(name) ? set.delete(name) : set.add(name);
  d.m[doneKey(b)] = [...set];
  localStorage.setItem(DONE_KEY, JSON.stringify(d));
}
const servItems = (items, n) => items.map((x) => ({ ...x, qty: scaleQty(x.qty, x.unit, n) }));

export function buildView() {
  const b = ui.b;
  if (!b) { setTimeout(() => go('#diet')); return ''; }
  saveCook();
  const s = store.state;
  const t = totals(bItems(b));
  const r = b.src ? recipeOf(b.src, b.i) : null;
  const unknown = b.items.filter((x) => !x.per && x.qty > 0).length;
  const inPantry = (x) => stockMatches(x.name).length > 0;
  // 칩: 보관 위치 + (이름이 다르거나 여러 개면) 합산된 항목들. 눌러서 펼침
  const stgTag = (x) => { const ys = stockMatches(x.name); if (!ys.length) return '';
    const L = { fridge: '냉장', freezer: '냉동', room: '실온' }, where = [...new Set(ys.map((y) => L[storageOf(y)] ?? '냉장'))].join('·');
    const det = ys.length > 1 || ys[0].name !== x.name ? ys.map((y) => `${esc(y.name)} ${fmtQ(y)}`).join(' + ') : '';
    return det ? ` <details class="tag-d"><summary class="tag">${where} ${ys.length}종</summary><span class="small muted">${det} 포함</span></details>` : ` <span class="tag">${where}</span>`; };
  const done = doneSet(b), nDone = b.items.filter((x) => done.has(x.name)).length;
  return `<div class="row"><h2>${esc(b.title || '재료로 만들기')}${b.serv && b.serv !== 1 ? ` <small class="muted">${b.serv}인분</small>` : ''}</h2><button class="icon" data-act="bClose" aria-label="닫기">✕</button></div>
    <div class="chips">${SLOTS.map((m) => `<button class="chip ${b.slot === m ? 'on' : ''}" data-act="bSlot" data-v="${m}">${m}</button>`).join('')}</div>
    ${b.mealId ? `<p class="small muted">이미 기록한 끼니를 고치는 중이야. 재료 이름을 누르면 식재료로 바꿀 수 있어. 저장하면 영양은 새 재료 기준으로, 재고는 전에 뺀 거 돌려놓고 차이만큼만 맞춰.</p>` : ''}
    <section class="card build-sum" id="bSum">${sumHtml(t, unknown)}</section>
    ${r?.mine ? `<div class="chips"><button class="chip ${b.ver === 'mine' ? 'on' : ''}" data-act="bVer" data-v="mine">내 버전</button><button class="chip ${b.ver === 'orig' ? 'on' : ''}" data-act="bVer" data-v="orig">원본</button></div>` : ''}
    ${r?.steps?.length ? `<details class="card ai-fold build-steps" data-fold="bsteps" ${foldOpen.has('bsteps') ? 'open' : ''}><summary><b>만드는 법</b><span class="small muted">${r.steps.length}단계</span></summary>
      <ol class="small">${r.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      ${b.serv && b.serv !== 1 ? '<p class="small muted">글 속 숫자는 원본 기준이야. 실제 양은 아래 재료 줄을 봐.</p>' : ''}${r.source ? `<p class="small"><a href="${esc(r.source)}" target="_blank" rel="noopener">원본 보기</a></p>` : ''}</details>` : ''}
    <section class="card">${b.items.length ? `<p class="small muted" id="bDoneN">넣은 재료 ${nDone}/${b.items.length}</p>` : ''}${b.items.map((x, i) => `<div class="ing ${x.qty ? '' : 'off'} ${done.has(x.name) ? 'cooked' : ''}" id="bRow${i}">
        <div class="ing-top"><button class="ck" data-act="bDone" data-i="${i}" aria-pressed="${done.has(x.name)}" aria-label="${esc(x.name)} 넣음">${done.has(x.name) ? '✓' : ''}</button><span class="ing-nm"><button id="bNm${i}" class="ingredient-link stk-${stockOf(x)}" data-act="bSwapOpen" data-i="${i}" aria-label="${esc(x.name)} 다른 재료로 바꾸기">${esc(x.name)}</button>${x.est || x.srch || !x.per ? ` <button class="tag" data-act="bNewIngr" data-name="${esc(x.name)}" data-unit="${esc(x.unit)}" aria-label="${esc(x.name)} 라벨 값 넣기">${x.est ? '추정' : x.srch ? '검색' : '영양 모름'}</button>` : ''}${stgTag(x)}${x.blank ? ' <span class="tag warn">레시피에 양 없음</span>' : ''}${x.qty && unitGuess(x.name, x.unit) ? ' <span class="tag">환산 추정</span>' : ''}</span>
          <span class="small muted" id="bLine${i}">${lineOf(x)}</span></div>
        <div class="ing-ctl"><button class="icon" data-act="bStep" data-hold="1" data-i="${i}" data-d="-1" aria-label="${esc(x.name)} 줄이기">−</button>
          <label class="ing-q"><input id="bIn${i}" inputmode="decimal" value="${fmtN(x.qty)}" data-change="bQty" data-i="${i}" aria-label="${esc(x.name)} 양"><select data-change="bUnit" data-i="${i}" aria-label="${esc(x.name)} 단위">${unitOpts(x.name, x.unit).map((u) => `<option value="${esc(u)}" ${u === x.unit ? 'selected' : ''}>${esc(UNIT_LABEL[u] ?? u)}</option>`).join('')}</select></label>
          <button class="icon" data-act="bStep" data-hold="1" data-i="${i}" data-d="1" aria-label="${esc(x.name)} 늘리기">＋</button>
          <button class="icon" data-act="bRm" data-i="${i}" aria-label="${esc(x.name)} 빼기">✕</button></div>${x.qty && !inPantry(x) ? simAsk(x.name) : ''}</div>`).join('') || '<p class="muted small">아래에서 재료를 골라 담아. 길게 누르면 빨리 바뀌어.</p>'}
      <p class="label">재료 추가</p>
      <input type="search" placeholder="재료 검색 (초성 OK)" data-input="bQ" value="${esc(b.q)}" autocomplete="off">
      <div id="bList" class="chips wrap">${ingList()}</div>
      <details class="small" ${b.newName || b.lab ? 'open' : ''}><summary>라벨 값으로 재료 추가 (포장 제품)</summary>
        ${geminiKeys().length ? `<label class="filebtn tint-label ${labBusy ? 'off' : ''}">${labBusy ? '제미나이가 읽는 중…' : '📷 성분표 사진'}<input type="file" accept="image/*" capture="environment" data-change="bLabPhoto" hidden ${labBusy ? 'disabled' : ''}></label>` : ''}
        ${b.lab ? '<p class="small warn">사진에서 읽은 값이야. 맞는지 보고 넣어</p>' : ''}
        <form data-submit="bLabel"><div class="row2"><input name="name" placeholder="이름 (예: 프로틴바)" value="${esc(b.newName ?? '')}" required><div class="row-in"><input name="base" inputmode="decimal" placeholder="기준 양" value="${esc(b.lab?.base ?? 100)}"><select name="unit">${LABEL_UNITS.map((u) => `<option ${u === b.newUnit ? 'selected' : ''}>${u}</option>`).join('')}</select></div></div>
          <div class="grid4">${[['kcal', 'kcal'], ['p', '단백질g'], ['c', '탄수g'], ['f', '지방g']].map(([k, ph]) => `<input name="${k}" inputmode="decimal" placeholder="${ph}" value="${esc(b.lab?.[k] ?? '')}" ${k === 'kcal' ? 'required' : ''}>`).join('')}</div>
          <p class="small muted">라벨의 “100g당”이면 기준 100g, “1개당”이면 기준 1개. 내 재료로 저장돼서 다음부터 검색돼. 추정값이 있던 재료는 이 값으로 바뀌어.</p>
          <button class="tint">재료로 넣기</button></form></details></section>
    <section class="card">
      ${b.src ? '' : `<input placeholder="메뉴 이름 (비우면 재료 이름으로)" data-input="bName" value="${esc(b.name ?? '')}">`}
      ${b.fix ? '<p class="small muted">1인분 기준 양으로 맞춰. 저장하면 카드에 내 정량으로 떠 (기록은 안 남음).</p><button class="primary big" data-act="bFix">내 정량 저장</button>' : ''}
      ${b.fix ? '' : `${b.items.some(inPantry) ? `<label class="check"><input type="checkbox" data-change="bOpt" data-k="stock" ${b.stock ? 'checked' : ''}> 식재료 재고에서 빼기</label><p class="small muted" id="bDed">${esc(dedLine(b))}</p>` : ''}
      ${b.src === 'book' ? `<label class="check"><input type="checkbox" data-change="bOpt" data-k="save" ${b.save ? 'checked' : ''}> 이 조정을 내 버전으로 저장 ${r?.mine ? '(지금 내 버전 덮어씀)' : '(다음에 이 양으로 열림)'}</label>`
        : b.src ? '' : `<label class="check"><input type="checkbox" data-change="bOpt" data-k="save" ${b.save ? 'checked' : ''}> 내 메뉴로 저장 (다음부터 검색됨)</label>`}
      <button class="primary big" id="bLogBtn" data-act="bLog" ${b.items.some((x) => x.qty) ? '' : 'disabled'}>${logLabel(b, t)}</button>`}</section>`;
}
// 냉장고에서 빼기로 했으면 영양은 실제로 빠질 제품 기준 (요거트 → 비요뜨 라벨 값)
const bItems = (b) => (b.stock ? stockItems(b.items, store.state.pantry ?? [], store.state.myIngr ?? []) : b.items);
const dedLine = (b) => { if (!b.stock) return ''; const xs = previewDeduct(store.state.pantry ?? [], b.items.filter((x) => x.qty > 0).map(({ name, qty, unit }) => ({ name, qty, unit }))); return xs.length ? `${b.mealId ? '이 끼니로 쓴 재고(전에 뺀 건 돌려놓고 다시 계산)' : '빠지는 재고'}: ${xs.join(', ')}` : ''; };
const sumHtml = (t, unknown) => `<p class="hero">${t.kcal.toLocaleString()}<small> kcal</small></p>
  <div class="sum-row"><span><b>${t.p}</b>g 단백질</span><span><b>${t.c}</b>g 탄수</span><span><b>${t.f}</b>g 지방</span><span><b>${t.w}</b>ml 수분</span></div>
  ${unknown ? `<p class="small warn">영양 모르는 재료 ${unknown}개는 0으로 계산돼. ${geminiKeys().length ? '제미나이로 추정하거나 라벨 값으로 넣어.' : '라벨 값으로 넣거나, 나 › 자동 동기화에 제미나이 키를 넣으면 추정해 줘.'}</p>
    ${geminiKeys().length ? `<button class="tint" data-act="bEst" ${estBusy ? 'disabled' : ''}>${estBusy ? '제미나이가 찾는 중…' : '제미나이로 영양 채우기'}</button>` : ''}` : ''}`;
// 제미나이 영양 추정·성분표 읽는 중인지 (화면에만, 저장 안 함)
let estBusy = false, labBusy = false;
const b64 = async (blob) => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
// 제미나이 돌 때 같이(하루 한 번): 추정 재료를 검색으로 다시 확인해서 실제 값으로. 화면 재료 줄도 바꿈
export function recheckEst() {
  const s = store.state;
  if (!geminiKeys().length || !recheckDue(s)) return;
  geminiRecheck((s.myIngr ??= []), uid).then((got) => {
    if (got?.length && ui.b) ui.b.items = ui.b.items.map((x) => { if (!got.includes(x.name) || !x.est) return x; const y = item(x.name, x.qty, x.unit, s.myIngr); const { est, ...z } = x; return y.srch ? { ...z, per: y.per, srch: true } : x; });
    if (got?.length) toast(`${got.join(', ')} 영양은 검색해서 실제 값으로 바꿨어`);
    commit();
  }).catch((e) => { console.warn('제미나이 추정 다시 확인 실패', e); s.settings.estChk = null; });
}
// 추정값을 내 재료에 넣고, 지금 화면 재료 줄·이미 기록한 끼니(그때 0으로 들어간 재료)에도 채움. 넣은 이름들 반환
function applyEst(ests) {
  const s = store.state;
  const added = mergeEst((s.myIngr ??= []), ests ?? [], uid);
  if (!added.length) return added;
  if (ui.b) ui.b.items = ui.b.items.map((x) => { if (x.per || !added.includes(x.name)) return x; const y = item(x.name, x.qty, x.unit, s.myIngr); return y.per ? { ...x, per: y.per, est: true } : x; });
  fillMeals(s.meals, s.myIngr, added);
  return added;
}
// 재료를 새로 넣을 때(냉장고·장보기·재료 담기) 영양표·내 재료에 없으면 제미나이가 뒤에서 추정해 둠. 키 없으면 아무것도 안 함
const estPending = new Set();
function autoEst(name, unit) {
  name = String(name ?? '').trim();
  const s = store.state;
  if (!name || findIngr(name) || myIngrOf(s.myIngr ?? [], name)) return;
  estMany([{ name, unit: unit || 'g' }]);
}
// 여러 재료 한 번에(한 요청). 같은 이름을 동시에 두 번 묻지 않음
function estMany(wants) {
  wants = wants.filter((w) => !estPending.has(w.name));
  if (!wants.length || !geminiKeys().length) return;
  wants.forEach((w) => estPending.add(w.name));
  geminiNutri(wants).then((ests) => {
    const added = applyEst(ests);
    if (!added.length) return;
    toast(`${added.join(', ')} 영양은 제미나이 추정으로 채웠어`);
    commit();
  }).catch((e) => console.warn('제미나이 영양 추정 실패', e)).finally(() => { wants.forEach((w) => estPending.delete(w.name)); recheckEst(); });
}
// 식단 화면: 이미 기록한 끼니 중 영양 0으로 들어간 재료를 채움. 아는 추정값은 바로, 모르는 건 그 날 끼니만 제미나이에 (재료당 한 번)
let mealFilled = false;
const mealAsked = new Set();
function mealFillLater(meals) {
  setTimeout(() => {
    const s = store.state;
    if (!mealFilled) { mealFilled = true; if (fillMeals(s.meals, s.myIngr ?? [])) { commit(); return; } }
    const wants = mealUnknowns(meals, s.myIngr ?? []).filter((w) => !mealAsked.has(w.name));
    wants.forEach((w) => mealAsked.add(w.name));
    estMany(wants);
  });
  return '';
}
const lineOf = (x) => (x.per ? `${Math.round(x.per.kcal * x.qty)}kcal · 단 ${Math.round(x.per.p * x.qty * 10) / 10}g` : '');
const logLabel = (b, t) => `${b.mealId ? `${b.slot} 기록 고치기` : `${b.slot}에 기록`} · ${t.kcal.toLocaleString()}kcal`;
// 양만 바뀌었을 때: 그 줄·합계·기록 버튼만 고침 (길게 누르는 중에 화면을 통째로 다시 그리면 손가락 이벤트가 끊김)
function refreshBuild(i) {
  const b = ui.b, x = b.items[i], t = totals(bItems(b));
  const $ = (id) => document.getElementById(id);
  saveCook();
  if (!$('bSum')) return render();
  $('bSum').innerHTML = sumHtml(t, b.items.filter((y) => !y.per && y.qty > 0).length);
  $(`bIn${i}`).value = fmtN(x.qty);
  $(`bLine${i}`).textContent = lineOf(x);
  $(`bRow${i}`).classList.toggle('off', !x.qty);
  $(`bNm${i}`).className = `ingredient-link stk-${stockOf(x)}`;
  if ($('bDed')) $('bDed').textContent = dedLine(b);
  if (!$('bLogBtn')) return;
  $('bLogBtn').textContent = logLabel(b, t);
  $('bLogBtn').disabled = !b.items.some((y) => y.qty);
}
function ingList() {
  const b = ui.b, s = store.state;
  const list = b.q.trim() ? searchIngr(b.q, s.pantry ?? [], s.myIngr ?? []).slice(0, 12)
    : [...(s.myIngr ?? []).map((x) => ({ name: x.name, unit: x.unit, mine: true })), ...searchIngr('', s.pantry ?? []).filter((x) => x.pantry)].slice(0, 12);
  if (!list.length) return b.q.trim() ? `<p class="muted small">표에 없어.</p><button class="chip on" data-act="bNewIngr" data-name="${esc(b.q.trim())}">+ ‘${esc(b.q.trim())}’ 직접 추가 (영양 값 넣기)</button>` : '<p class="muted small">재료 이름을 쳐봐. 재고 재료·내 재료는 여기 먼저 떠.</p>';
  return list.map((x) => `<button class="chip" data-act="bAdd" data-name="${esc(x.name)}" data-unit="${esc(x.unit)}">${esc(x.name)}${x.pantry && b.q.trim() ? ` · 재고 ${STORAGES.find((z) => z[0] === storageOf(x))[2]}` : x.mine ? ' · 내 재료' : ''}</button>`).join('');
}
const firstQty = (unit) => ({ g: 100, ml: 200, kg: 0.1, L: 0.2 })[unit] ?? 1;

// −/＋ 길게 누르면 빨리 바뀜 (0.4초 뒤부터 0.08초마다). 손 떼면 끝, 그 뒤 클릭은 무시
let hold = null;
if (typeof document !== 'undefined') {
  const stop = () => { if (hold) { clearTimeout(hold.t); clearInterval(hold.iv); setTimeout(() => { hold = null; }, 0); } };
  document.addEventListener('contextmenu', (ev) => { if (ev.target.closest?.('button[data-hold]')) ev.preventDefault(); });
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest?.('button[data-hold]');
    if (!el) return;
    const { i, d } = el.dataset;
    hold = { fired: false, t: setTimeout(() => { hold.fired = true; hold.iv = setInterval(() => { dietActions.bStep({ i, d }, null, true); }, 80); }, 400) };
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((e) => document.addEventListener(e, stop));
}

// 전에 말로 적은 메뉴: 고르면 지난 재료를 불러와서 양만 고치게. 변형이 여럿이면 골라 쓰기
function addMeal(food) {
  const s = store.state;
  s.meals ??= [];
  s.meals.push({ id: uid(), date: day(), slot: ui.slot, qty: 1, ...food, water: estWater(food) });
  ui.q = '';
  toast(`${food.name} 추가`);
  go('#diet');
  commit();
}

export const dietActions = {
  noteClose() { if (ui.swap) closeSwap(); else if (ui.link) closeLinkSheet(); else if (stockSheet || groupSheet) closeStock(); else { const box = document.getElementById('sheet'); box.hidden = true; box.innerHTML = ''; document.body.classList.remove('sheet-on'); } },
  dietDay({ d }) { const n = shift(day(), Number(d)); ui.day = n >= today() ? null : n; render(); },
  dietOpenAdd({ slot }) { ui.q = ''; go(`#dietadd/${encodeURIComponent(slot)}`); },
  dietBack() { ui.q = ''; ui.talk = false; go('#diet'); },
  dietQ(_, el) { ui.q = el.value; document.getElementById('dietList').innerHTML = results(); },
  dietAdd(_, el) { addMeal(JSON.parse(el.dataset.food)); },
  dietQty({ id, d }) {
    const m = store.state.meals.find((x) => x.id === id);
    const was = m.qty ?? 1;
    m.qty = Math.max(0.5, Math.round((was + Number(d)) * 10) / 10);
    m.editedAt = new Date().toISOString();
    const st = scaleMealStock(store.state, id, was, m.qty, uid);
    if (st) toast(`재고도 맞췄어: ${st} 씀`);
    commit();
  },
  dietEdit({ id }) { ui.edit = ui.edit === id ? null : id; render(); },
  // 기록한 끼니를 재료 조정 화면으로: 재료를 냉장고 재료로 바꾸거나 양을 고치면 영양·재고가 같이 맞춰짐
  dietRemake({ id }) {
    const s = store.state, m = (s.meals ?? []).find((x) => x.id === id);
    if (!m) return;
    const my = s.myIngr ?? [];
    ui.edit = null;
    startBuild({ title: m.name, name: m.name, mealId: id, src: null, slot: m.slot, back: '#diet', items: mealUses(s, m).map((u) => item(u.name, u.qty, u.unit, my)), ...(m.took?.length ? { stock: true } : {}) });
  },
  dietSave({ id }, f) {
    const m = editMeal(store.state, id, Object.fromEntries(f), new Date(), uid);
    if (!m) return;
    ui.edit = null;
    toast(`${m.name} · ${m.slot}에 저장${m.stock ? ` · 재고도 맞춤(${m.stock} 씀)` : ''}`);
    delete m.stock;
    commit();
  },
  water({ ml }) { (store.state.water ??= []).push({ id: uid(), date: day(), ml: Number(ml), at: new Date().toISOString() }); commit(); },
  vitamin() {
    const v = (store.state.vitamin ??= []), i = v.findIndex((x) => x.date === day());
    if (i >= 0) v.splice(i, 1); else v.push({ id: uid(), date: day() });
    commit();
  },
  waterUndo() {
    const w = store.state.water ?? [];
    const i = w.findLastIndex((x) => x.date === day());
    if (i >= 0) { w.splice(i, 1); commit(); }
  },
  dietRm({ id }) {
    const m = store.state.meals.find((x) => x.id === id);
    if (!confirm(`${m?.name ?? '이 음식'} 기록을 지울까?`)) return;
    const back = removeMeal(store.state, id, uid);
    if (back) toast(`지웠어 · 식재료 재고 돌려놨어: ${back}`);
    else if (back === null && m?.ai) toast('지웠어 · 재고는 그대로야 (여러 음식이 같이 반영된 기록이라 AI 반영 내역에서 되돌려줘)');
    commit();
  },
  async dietPhoto(_, el) {
    const file = el.files[0];
    el.value = '';
    if (!file) return;
    if (!syncOn()) return toast('나 탭에서 자동 동기화를 먼저 연결해줘 (사진은 내 비공개 레포로 보내져)');
    const req = { id: uid(), type: 'photo', slot: ui.slot, date: day(), createdAt: new Date().toISOString() };
    toast('사진 보내는 중…');
    try {
      await sendAiRequest(req, await resize(file, 1024));
      (store.state.aiReqs ??= []).push({ ...req, status: 'sent' });
      toast('보냈어. 분석되면 식단 탭에 떠');
      go('#diet'); commit(); runAiNow(true);
    } catch (e) { toast(`보내기 실패: ${e.message}`); }
  },
  async aiNote(_, f) {
    const text = String(f.get('text')).trim();
    if (!text) return;
    const req = { id: uid(), type: 'note', text, meal: pickedMeal(), date: day(), createdAt: new Date().toISOString(), pantry: store.state.pantry ?? [] };
    try {
      await sendAiRequest(req);
      (store.state.aiReqs ??= []).push({ ...req, pantry: undefined, status: 'sent' });
      toast('보냈어. 알아듣고 반영되면 여기 떠');
      commit(); runAiNow(true);
    } catch (e) { toast(`보내기 실패: ${e.message}`); }
  },
  talkToggle() {
    ui.talk = !ui.talk;
    render();
    if (ui.talk) document.getElementById('mealText')?.focus();
  },
  async aiMeal(_, f) {
    const text = String(f.get('text')).trim();
    if (!text) return;
    if (!syncOn()) return toast('나 탭에서 자동 동기화를 먼저 연결해줘');
    const req = { id: uid(), type: 'note', text, slot: ui.slot, date: day(), createdAt: new Date().toISOString(), pantry: store.state.pantry ?? [],
      menus: mealMenus(store.state.aiReqs).map((m) => m.name) };
    try {
      await sendAiRequest(req);
      (store.state.aiReqs ??= []).push({ ...req, pantry: undefined, menus: undefined, status: 'sent' });
      ui.talk = false;
      toast(`보냈어. 계산되면 ${req.slot}에 들어가`);
      go('#diet'); commit(); runAiNow(true);
    } catch (e) { toast(`보내기 실패: ${e.message}`); }
  },
  async aiRecipe({ v } = {}) {
    const tg = nutritionTargets(store.state);
    const tot = dayTotals(mealsOn(store.state, day()));
    if (!(store.state.pantry ?? []).length) return toast('식재료 재고가 비어 있어. 장본 걸 먼저 적어줘');
    const now = new Date(), meal = SLOTS.includes(v) ? v : pickedMeal();
    const leftP = tg ? Math.max(0, Math.round(tg.p - tot.p)) : 0;
    const soon = expiringSoon(store.state.pantry, today());
    const req = { id: uid(), type: 'recipe', createdAt: now.toISOString(), goal: store.state.settings.goal, pantry: store.state.pantry, ...(soon.length ? { soon } : {}),
      meal, time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      left: tg ? { kcal: Math.max(0, tg.kcal - tot.kcal), p: leftP, goalP: tg.p, mealP: mealProtein(tg.p, leftP, meal) } : null };
    try {
      await sendAiRequest(req);
      (store.state.aiReqs ??= []).push({ ...req, pantry: undefined, status: 'sent' });
      toast(`${meal} 레시피 요청했어`);
      go('#recipes'); commit(); runAiNow(true);
    } catch (e) { toast(`요청 실패: ${e.message}`); }
  },
  // 대기 중 취소: status를 바꿔서 나중에 결과가 와도 반영 안 함 (전엔 숨기기만 해서 결과가 오면 반영됐음)
  aiCancel({ id }) { const r = store.state.aiReqs.find((x) => x.id === id); if (r.status !== 'error') r.status = 'cancel'; r.seen = true; commit(); },
  aiUndo({ id }) { const r = store.state.aiReqs.find((x) => x.id === id); if (r.undone || !confirm('이 기록 통째로 되돌릴까? 식단과 재고 변경(장본 것 포함)이 다 취소돼.')) return; if (r.done) undoNote(store.state, r.done, uid); r.seen = r.undone = true; toast('되돌렸어'); commit(); },
  stock({ id, d }) { const x = store.state.pantry.find((y) => y.id === id); changeStock(store.state.pantry, x.name, Number(d), x.unit, uid); commit(); refreshStock(); },
  stockEditName({ id }) { stockEditing = true; refreshStock(); document.getElementById('stockN')?.focus(); },
  stockName({ id }, el) {
    stockEditing = false;
    const r = renameStock(store.state.pantry, id, el.value);
    if (r === 'blocked') { toast('이름을 못 바꿨어 (같은 이름이 단위가 달라)'); refreshStock(); return; }
    commit(); toast(r === 'merged' ? '같은 재료가 있어서 합쳤어' : '이름 바꿨어');
    if (r === 'merged') closeStock(); else refreshStock();
  },
  stockQty({ id }, el) { const x = store.state.pantry.find((y) => y.id === id), q = Number(el.value); if (!x || !(q >= 0)) return refreshStock(); if (q === 0) { store.state.pantry = store.state.pantry.filter((y) => y.id !== id); toast(`${x.name} 다 먹음`); commit(); closeStock(); return; } x.qty = Math.round(q * 1000) / 1000; commit(); refreshStock(); },
  stockAdd(_, f) { const name = String(f.get('name')).trim(), stg = f.get('storage') || guessStorage(name); changeStock((store.state.pantry ??= []), name, Number(f.get('qty')) || 1, f.get('unit'), uid, f.get('exp') || undefined, stg); ui.stg = stg; commit(); autoEst(name, f.get('unit')); },
  stockShelf({ id }, el) { const x = store.state.pantry.find((y) => y.id === id); if (x) { x.shelf = el.value; commit(); toast(`${x.name} → ${shelvesOf(storageOf(x)).find((o) => o[0] === el.value)[1]}`); } refreshStock(); },
  stockIcon({ id, v }) { const x = store.state.pantry.find((y) => y.id === id); if (x) { setIcon(store.state, x.name, { icon: v }); commit(); } refreshStock(); },
  stockImg({ id }, el) { const f = el.files?.[0]; if (f) toIcon(id, f, '사진을 못 읽었어'); },
  icoSwap({ id }) { const x = store.state.pantry.find((y) => y.id === id); if (x?.img && x.alt) { setIcon(store.state, x.name, { img: x.alt, alt: x.img }); commit(); } refreshStock(); },
  icoFind({ id }) { const x = store.state.pantry.find((y) => y.id === id); if (!x) return; if (icoFind?.id === id) { icoFind = null; refreshStock(); } else runFind(id, x.name); },
  icoFindQ({ id }, el) { if (el.value.trim()) runFind(id, el.value.trim()); },
  icoUse({ id, u }) { if (u) toIcon(id, u, '이 사진은 못 가져왔어. 다른 걸 골라봐'); },
  stockUnit({ id }, el) { const x = store.state.pantry.find((y) => y.id === id); if (x) { x.unit = el.value; commit(); } refreshStock(); },
  stockExp({ id }, el) { const x = store.state.pantry.find((y) => y.id === id); if (el.value) x.exp = el.value; else delete x.exp; commit(); refreshStock(); },
  fridgePick({ id }) { foldOpen.delete('ico'); icoFind = null; openStock(id); },
  fridgeGroup({ c }) { openGroup(c); },
  // 칸에서 나가면 저장. 칩을 누르는 중일 수 있어서 창 다시 그리기는 조금 늦춤
  stockCat({ id }, el) { const x = store.state.pantry.find((y) => y.id === id); if (x && (x.cat ?? '') !== el.value.trim()) { setCat(store.state, x.name, el.value.trim()); commit(); toast(x.cat ? `${x.name} → ${x.cat}` : `${x.name} 대분류 없음`); } clearTimeout(catTimer); catTimer = setTimeout(refreshStock, 300); },
  stockCatQ({ id }, el) { const box = document.getElementById('catSug'); if (box) box.innerHTML = catSug(id, el.value); },
  stockCatPick({ id, v }) { clearTimeout(catTimer); const x = store.state.pantry.find((y) => y.id === id); if (x) { setCat(store.state, x.name, v); commit(); toast(`${x.name} → ${v}`); } refreshStock(); },
  stockCatAuto({ id }) { const x = store.state.pantry.find((y) => y.id === id); if (x) { forgetCat(store.state, x.name); commit(); } refreshStock(); },
  stgTab({ k }) { ui.stg = k; render(); },
  // 입력칸은 그대로 두고 칸·탭만 바꿔야 한글 조합이 안 끊김
  fridgeQ(_, el) { ui.fq = el.value; const t = document.createElement('template'); t.innerHTML = pantryView(); const nb = t.content.getElementById('fridgeBody'); document.getElementById('fridgeBody')?.replaceWith(nb); },
  secMore({ k }) { secOpen.has(k) ? secOpen.delete(k) : secOpen.add(k); render(); },
  stockStorage({ id }, el) { const x = store.state.pantry.find((y) => y.id === id); if (x) { x.storage = el.value; ui.stg = el.value; toast(`${x.name} → ${STORAGES.find((o) => o[0] === el.value)?.[1]}`); commit(); } closeStock(); },
  // 냉장고에서 말로·사진으로 넣기: 말로 적기(note)와 같은 길. 사진이면 같은 이름 .jpg를 AI가 읽어 재고에 + 로 넣음
  async fridgeNote(_, f, photo) {
    const text = photo ? '식재료 사진' : String(f.get('text')).trim();
    if (!text) return;
    if (photo && !syncOn()) return toast('나 탭에서 자동 동기화를 먼저 연결해줘 (사진은 내 비공개 레포로 보내져)');
    const req = { id: uid(), type: 'note', from: 'pantry', text, date: today(), createdAt: new Date().toISOString(), storage: ui.stg ?? 'fridge', pantry: store.state.pantry ?? [], ...(photo ? { photo: true } : {}) };
    if (photo) toast('사진 보내는 중…');
    try {
      await sendAiRequest(req, photo ? await resize(photo, 1600) : undefined);
      (store.state.aiReqs ??= []).push({ ...req, pantry: undefined, status: 'sent' });
      toast('보냈어. 알아듣고 재고에 넣으면 여기 떠');
      commit(); runAiNow(true);
    } catch (e) { toast(`보내기 실패: ${e.message}`); }
  },
  fridgePhoto(_, el) { const file = el.files?.[0]; el.value = ''; if (file) dietActions.fridgeNote(null, null, file); },
  stockDone({ id }) { const x = store.state.pantry.find((y) => y.id === id); store.state.pantry = store.state.pantry.filter((y) => y.id !== id); toast(`${x.name} 다 먹음`); commit(); closeStock(); },
  expQuick({ n }, el) { el.form.exp.value = plusDays(Number(n)); },
  shopQ({ w }, el) { ui.sq = el.value; const box = document.getElementById(`shopSug-${w}`); if (box) box.innerHTML = shopSug(w); },
  shopPick({ w, name }) { shopPut(w, name); },
  // 엔터: 가진 재료 이름과 같으면 그걸로, 아니면 새로
  shopType({ w }, f) { const q = String(f.get('q') ?? '').trim(), hit = shopPool(store.state).find((x) => x.name.replace(/\s/g, '') === q.replace(/\s/g, '')); shopPut(w, hit?.name ?? q); },
  stockShop({ id }) { const x = store.state.pantry.find((y) => y.id === id); if (!x) return; addToShop((store.state.shop ??= []), { name: x.name, unit: x.unit, storage: x.storage }, uid); toast(`${x.name} 장보기에 넣음`); commit(); refreshStock(); },
  shopRm({ id }) { store.state.shop = store.state.shop.filter((x) => x.id !== id); commit(); },
  addMode({ m }) { ui.addTo = m; if (m === 'shop') foldOpen.add('shop'); render(); },
  shopBuy({ id }) { ui.buy = ui.buy === id ? null : id; foldOpen.add('shop'); render(); },
  // 산 거 냉장고로: 이름·양·단위·기한 고쳐서 넣고 장보기에선 체크
  shopBought({ id }, f) {
    const x = store.state.shop.find((y) => y.id === id);
    const name = String(f.get('name')).trim() || x.name, qty = Number(f.get('qty')) || 0;
    x.done = true; ui.buy = null;
    // 위치 '자동'이면: 고른 재료의 위치 → 같은 이름 재고에 합침(없으면 이름으로 추정한 위치에 새로)
    if (qty) changeStock((store.state.pantry ??= []), name, qty, f.get('unit'), uid, f.get('exp') || undefined, f.get('storage') || (name === x.name ? x.storage : undefined) || undefined);
    toast(qty ? `식재료에 ${name} 넣음` : '체크함 (양을 적으면 식재료에도 들어가)');
    commit();
    if (qty) autoEst(name, f.get('unit'));
  },
  shopGo({ h }) { go(`#${h}`); },
  shopBack() { if (shopFrom) history.back(); else location.replace('#me'); },
  shopGot({ id }) { if (toggleGot(store.state.shop ?? [], id)) commit(); },
  shopExp({ f, n }, el) { el.form[f].value = plusDays(Number(n)); },
  // 다 샀어: 체크한 것들을 고친 값대로 한 번에 재고에 넣고 장보기에선 완료. 새 재료는 영양 추정
  shopCheckout(_, f) {
    const rows = f.getAll('id').map((id) => ({ id, name: f.get(`name_${id}`), qty: f.get(`qty_${id}`), unit: f.get(`unit_${id}`), exp: f.get(`exp_${id}`), storage: f.get(`storage_${id}`) }));
    const added = checkout(store.state.shop ?? [], (store.state.pantry ??= []), rows, uid);
    toast(added.length ? `재고에 ${added.length}개 넣었어` : '체크만 했어 (양 적은 게 없어서 재고엔 안 들어감)');
    commit();
    go('#pantry');
    added.forEach((a) => autoEst(a.name, a.unit));
  },
  shopFrom({ src, i, n }) {
    const r = recipeOf(src, Number(i));
    const shop = (store.state.shop ??= []);
    for (const m of scaleUses(stillMissing(r.missing, store.state.pantry), Number(n) || 1)) { const it = typeof m === 'string' ? { name: m, qty: 0, unit: '개' } : m; if (!shop.some((x) => !x.done && x.name === it.name)) shop.push({ id: uid(), name: it.name, qty: Number(it.qty) || 0, unit: it.unit || '개' }); }
    toast('장보기 목록에 추가'); commit();
  },
  aiRefresh() { runAiNow(); },
  aiDismiss({ id }) { const r = store.state.aiReqs.find((x) => x.id === id); r.applied = true; commit(); },
  aiApply({ id }) {
    const r = store.state.aiReqs.find((x) => x.id === id);
    for (const x of r.result.items) store.state.meals.push({ id: uid(), date: r.date, slot: r.slot, qty: 1, name: x.name, serving: x.serving ?? '', kcal: +x.kcal || 0, p: +x.p || 0, c: +x.c || 0, f: +x.f || 0, water: estWater(x), ...brothFields(x), ai: true });
    r.applied = true;
    toast(`${r.slot}에 ${r.result.items.length}개 추가`);
    commit();
  },
  async importLink(_, f) {
    const url = extractUrls(f.get('url'))[0] ?? null, text = String(f.get('text') ?? '').trim(), shot = f.get('shot');
    if (String(f.get('url')).trim() && !url) return toast('링크를 못 찾았어');
    await sendImport(url, text, shot?.size ? shot : null);
  },
  // 못 가져온 링크: 아래 칸에 링크 채우고 캡션 칸으로 (붙여넣고 가져오기만 누르면 됨)
  importRetry({ url }) {
    const f = document.getElementById('impForm');
    if (!f) return;
    const t = f.elements.text;
    f.elements.url.value = url;
    t.scrollIntoView({ block: 'center' });
    t.focus();
  },
  importDrop({ url }) {
    const hit = reqs('import').flatMap((r) => r.result?.failed ?? []).filter((x) => x.url === url);
    hit.forEach((x) => { x.hide = true; });
    commit();
    toast('목록에서 뺐어', () => { hit.forEach((x) => { delete x.hide; }); commit(); });
  },
  async importFix({ id }, f) {
    const r = store.state.aiReqs.find((x) => x.id === id), shot = f.get('shot');
    await sendImport(r?.urls?.[0] ?? null, String(f.get('text') ?? '').trim(), shot?.size ? shot : null, r);
  },
  recipeAdd(_, f) {
    const uses = parseUses(f.get('uses')), steps = String(f.get('steps')).split('\n').map((x) => x.trim()).filter(Boolean);
    const t = totals(uses.map((u) => item(u.name, u.qty, u.unit, store.state.myIngr ?? [])));
    (store.state.recipes ??= []).push({ id: uid(), title: String(f.get('title')).trim(), minutes: 0, kcal: t.kcal, p: t.p, c: t.c, f: t.f, uses, missing: [], steps });
    toast('레시피북에 저장 (영양은 재료표 기준 추정)'); commit();
  },
  async importSaved(_, el) {
    const file = el.files[0];
    el.value = '';
    if (!file) return;
    const all = extractUrls(await file.text(), true).length;
    const n = queueImport(await file.text(), true);
    toast(all ? `저장 게시물 ${all}개 중 새로 ${n}개 넣었어` : '인스타 게시물 링크를 못 찾았어');
  },
  recipeSave({ src, i }) { const r = recipeOf(src, Number(i)); (store.state.recipes ??= []).push({ ...r, id: uid() }); toast('레시피북에 저장'); commit(); },
  recipeServ({ src, i, d }) { const k = `${src}:${i}`; ui.serv[k] = Math.min(10, Math.max(0.5, servOf(src, i) + Number(d) * 0.5)); render(); },
  qtyOpen({ i, name }) { openQty(i, name); },
  qtySave(_, f) {
    const r = store.state.recipes[Number(f.get('i'))], name = f.get('name'), q = Number(f.get('qty'));
    if (!r || !(q > 0)) return;
    const base = (r.mine ?? r.uses ?? []).map((x) => ({ name: x.name, qty: x.qty, unit: x.unit }));
    const t = base.find((x) => x.name === name);
    if (!t) return;
    t.qty = q; t.unit = f.get('unit') || t.unit;
    r.mine = base;
    document.getElementById('sheet').hidden = true; document.getElementById('sheet').innerHTML = '';
    document.body.classList.remove('sheet-on');
    toast(`${name} ${q}${t.unit} 저장`); commit();
  },
  recipeNote({ i }, el) { const r = store.state.recipes[Number(i)]; r.note = el.value.trim() || undefined; toast('메모 저장'); commit(); },
  recipeMeal({ v }) { ui.meal = v; render(); },
  recipeQ(_, el) { ui.rq = el.value; ui.rn = 20; document.getElementById('bookList').innerHTML = bookList(); },
  stockLinkOpen({ name }) { ui.link = { name, q: name }; stockLinkSheet(); },
  stockLinkQ(_, el) { ui.link.q = el.value; const r = document.getElementById('linkRes'); if (r) r.innerHTML = linkRes(); },
  stockLinkSave({ id }) {
    const x = store.state.pantry.find((y) => y.id === id), name = ui.link?.name;
    if (!x || !name) return;
    x.recipeAliases ??= [];
    if (!x.recipeAliases.includes(name)) x.recipeAliases.push(name);
    closeLinkSheet(); commit(); toast(`${name} 연결됨`);
  },
  simYes({ id, name }) {
    const x = store.state.pantry.find((y) => y.id === id);
    if (!x || !name) return;
    x.recipeAliases ??= [];
    if (!x.recipeAliases.includes(name)) x.recipeAliases.push(name);
    commit(); toast(`${name} = ${x.name} 연결`);
  },
  simNo({ id, name }) {
    const x = store.state.pantry.find((y) => y.id === id);
    if (!x || !name) return;
    notSame(store.state, x.name, name);
    commit(); toast(`${name}랑 ${x.name}, 다시 안 물을게`);
  },
  stockLinkRemove({ id, name }) {
    const x = store.state.pantry.find((y) => y.id === id);
    if (x) forgetLink(store.state, x.name, name);
    commit(); stockLinkSheet();
  },
  recipeMore() { ui.rn += 20; commit(); },
  recipeFav({ i }) { const r = store.state.recipes[Number(i)]; r.fav = !r.fav || undefined; commit(); },
  recipeFavOnly({ v }) { if (v === 'fav') { ui.fav = !ui.fav; ui.all = false; } else { ui.all = !ui.all; ui.fav = false; } ui.rn = 20; render(); },
  // ---------- 재료 조정 화면 ----------
  bNew() { ckInit(); go(`#cook/${encodeURIComponent(ui.slot ?? mealAt())}`); },
  bFree() { startBuild({ title: '', src: null, slot: ui.slot ?? mealAt(), back: location.hash, items: [] }); },
  ckClose() { ui.ck = null; go(`#dietadd/${encodeURIComponent(ui.slot ?? '간식')}`); },
  ckSel({ name }) { const s = ui.ck.sel; if (s.has(name)) s.delete(name); else { s.add(name); ui.ck.q = ''; } ui.ck.n = 10; render(); },
  ckAdd({ name }) { if (!ui.ck.extra.includes(name)) ui.ck.extra.push(name); ui.ck.q = ''; ui.ck.n = 10; render(); },
  ckRm({ name }) { ui.ck.extra = ui.ck.extra.filter((x) => x !== name); render(); },
  ckQ(_, el) { ui.ck.q = el.value; document.getElementById('ckSug').innerHTML = ckSug(); },
  ckType(_, f) { const n = String(f.get('q') ?? '').trim(); if (!n) return; if ((store.state.pantry ?? []).some((x) => x.name === n)) dietActions.ckSel({ name: n }); else dietActions.ckAdd({ name: n }); },
  ckMore() { ui.ck.n += 10; render(); },
  ckShop({ i, n }) {
    const have = (store.state.pantry ?? []).filter((x) => ui.ck.sel.has(x.name));
    const x = cookable([store.state.recipes[Number(i)]], have)[0];
    const shop = (store.state.shop ??= []);
    let k = 0;
    for (const u of scaleUses(x?.miss ?? [], Number(n) || 1)) if (!shop.some((y) => !y.done && sameIngr(y.name, u.name))) { shop.push({ id: uid(), name: u.name, qty: Number(u.qty) || 0, unit: u.unit || '개' }); k++; }
    toast(k ? `장보기에 ${k}개 추가` : '이미 장보기에 있어'); commit();
  },
  bOpen({ src, i, n, fix }) {
    const r = recipeOf(src, Number(i));
    if (fix) return startBuild({ ...recipeBuild(r, src, Number(i), ui.slot ?? mealAt(), '#recipes'), fix: true });
    const inAdd = location.hash.startsWith('#dietadd') || location.hash.startsWith('#cook');
    const slot = inAdd ? ui.slot : SLOTS[[10, 15, 21].findIndex((h) => new Date().getHours() < h)] ?? '간식';
    startBuild(recipeBuild(r, src, Number(i), slot, inAdd ? location.hash : '#recipes', Number(n) || 1));
  },
  bMenu({ id }) {
    const f = store.state.foods.find((x) => x.id === id);
    const my = store.state.myIngr ?? [];
    startBuild({ title: f.name, name: f.name, menuId: id, src: null, slot: ui.slot, back: location.hash, items: f.uses.map((u) => item(u.name, u.qty, u.unit, my)) });
  },
  bClose() { const back = ui.b?.back ?? '#diet'; ui.b = null; saveCook(); go(back); },
  cookResume() { const v = cookSaved(); if (!v) return; ui.b = v.b; go('#build'); },
  cookDrop() { localStorage.removeItem(COOK_KEY); render(); },
  bSlot({ v }) { ui.b.slot = v; render(); },
  bVer({ v }) {
    const r = recipeOf(ui.b.src, ui.b.i);
    Object.assign(ui.b, { ver: v, items: servItems(v === 'mine' ? mineItems(r, r.mine, store.state.myIngr ?? []) : recipeItems(r), ui.b.serv ?? 1) });
    render();
  },
  bStep({ i, d }, _el, fromHold) {
    if (!fromHold && hold?.fired) return; // 길게 누른 뒤 손 뗄 때 오는 클릭은 무시
    const x = ui.b.items[Number(i)];
    const st = ingStep(x.unit);
    x.qty = Math.max(0, Math.round((x.qty + st * Number(d)) / st) * st);
    x.qty = Math.round(x.qty * 100) / 100;
    refreshBuild(Number(i));
  },
  bQty({ i }, el) { const v = Number(String(el.value).replace(',', '.')); if (Number.isFinite(v) && v >= 0) ui.b.items[Number(i)].qty = v; refreshBuild(Number(i)); },
  bUnit({ i }, el) { ui.b.items[Number(i)] = convertUnit(ui.b.items[Number(i)], el.value); render(); },
  bDone({ i }) { toggleDone(ui.b, ui.b.items[Number(i)].name); render(); },
  bRm({ i }) { ui.b.items.splice(Number(i), 1); render(); },
  bSwapOpen({ i }) { ui.swap = { i: Number(i), q: '' }; swapSheet(); },
  bSwapQ(_, el) { ui.swap.q = el.value; document.getElementById('swapList').innerHTML = swapList(); },
  bSwap({ id }) {
    const b = ui.b, i = ui.swap?.i, old = b?.items[i], y = (store.state.pantry ?? []).find((z) => z.id === id);
    if (!old || !y) return closeSwap();
    b.items[i] = swapItem(old, y.name, store.state.myIngr ?? []);
    const done = doneSet(b); if (done.has(old.name) && !done.has(y.name)) { toggleDone(b, old.name); toggleDone(b, y.name); }
    // 레시피에서 바꾼 거면 냉장고 재료에 레시피 이름을 연결해 둠 (레시피 카드의 '연결'과 같은 것. 다음부터 이 이름도 이 재료로 봄)
    if (b.src && !pantryMatch(y, old.name)) (y.recipeAliases ??= []).push(old.name);
    closeSwap(); toast(`${old.name} → ${y.name}`); commit();
  },
  bQ(_, el) { ui.b.q = el.value; document.getElementById('bList').innerHTML = ingList(); },
  bAdd({ name, unit }) {
    const b = ui.b;
    const had = b.items.find((x) => x.name === name && x.unit === unit);
    if (had) had.qty = Math.round((had.qty + firstQty(unit)) * 100) / 100;
    else b.items.push(item(name, firstQty(unit), unit, store.state.myIngr ?? []));
    b.q = '';
    render();
    autoEst(name, unit);
  },
  bNewIngr({ name, unit }) { ui.b.newName = name; ui.b.newUnit = unit; ui.b.q = ''; delete ui.b.lab; render(); },
  // 영양 모르는 재료를 제미나이가 이름으로 추정 → 내 재료에 '추정'으로 저장하고 지금 줄에 채움
  async bEst() {
    const b = ui.b;
    if (!b || estBusy) return;
    const seen = new Set();
    const wants = b.items.filter((x) => !x.per && !seen.has(`${x.name}|${x.unit}`) && seen.add(`${x.name}|${x.unit}`)).map(({ name, unit }) => ({ name, unit }));
    if (!wants.length) return;
    estBusy = true; render();
    try {
      const ests = await geminiNutri(wants);
      if (!ests) { toast('제미나이 키가 없어'); return; }
      const added = applyEst(ests);
      toast(added.length ? `${added.length}개 추정해서 채웠어. 라벨 값 넣으면 그걸로 바뀌어` : '제미나이도 모르는 재료야. 라벨 값으로 넣어줘');
    } catch (e) {
      console.warn('제미나이 영양 추정 실패', e);
      toast('제미나이가 실패했어. 잠깐 뒤 다시 해봐');
    } finally {
      estBusy = false;
      commit();
      recheckEst();
    }
  },
  // 성분표 사진 → 제미나이가 읽어 폼에 채움 (확인하고 '재료로 넣기' 눌러야 저장)
  async bLabPhoto(_, el) {
    const file = el.files[0];
    el.value = '';
    if (!file || !ui.b || labBusy) return;
    labBusy = true; render();
    try {
      const lab = await geminiLabel({ mime: 'image/jpeg', data: await b64(await resize(file, 1600)) });
      if (!lab) return toast('제미나이 키가 없어');
      ui.b.lab = lab;
      if (!ui.b.newName && lab.name) ui.b.newName = lab.name;
      ui.b.newUnit = lab.unit;
    } catch (e) {
      console.warn('성분표 읽기 실패', e);
      toast(/못 읽|이상/.test(e.message) ? `${e.message}. 표가 잘 보이게 다시 찍어줘` : '제미나이가 실패했어. 잠깐 뒤 다시 해봐');
    } finally {
      labBusy = false;
      render();
    }
  },
  bLabel(_, f) {
    const g = (k) => f.get(k);
    const ing = labelIngr({ name: g('name'), base: g('base'), unit: g('unit'), kcal: g('kcal'), p: g('p'), c: g('c'), f: g('f') });
    if (!ing.name) return toast('이름을 넣어줘');
    const s = store.state;
    s.myIngr = (s.myIngr ?? []).filter((x) => !(x.name === ing.name && x.unit === ing.unit));
    s.myIngr.push({ id: uid(), ...ing });
    // 화면에 이미 있는 같은 재료(영양 모름·추정)는 라벨 값으로 바꿈, 없으면 새로 넣음
    const same = ui.b.items.filter((x) => x.name === ing.name && x.unit === ing.unit);
    if (same.length) for (const x of same) { x.per = { ...ing.per1 }; delete x.est; delete x.srch; }
    else ui.b.items.push(item(ing.name, Number(g('base')) || 1, ing.unit, s.myIngr));
    delete ui.b.newName; delete ui.b.newUnit; delete ui.b.lab;
    commit();
  },
  bName(_, el) { ui.b.name = el.value; },
  bOpt({ k }, el) { ui.b[k] = el.checked; if (k === 'stock') { if (document.getElementById('bDed')) document.getElementById('bDed').textContent = dedLine(ui.b); refreshBuild(0); } },
  bFix() {
    const r = recipeOf(ui.b.src, ui.b.i);
    r.mine = ui.b.items.map(({ name, qty, unit }) => ({ name, qty, unit }));
    ui.b = null; saveCook(); toast('내 정량 저장'); go('#recipes'); commit();
  },
  bLog() {
    const b = ui.b, s = store.state;
    const used = b.items.filter((x) => x.qty > 0);
    const eaten = bItems({ ...b, items: used }), t = totals(eaten);
    const unk = [...new Set(eaten.filter((x) => !x.per).map((x) => x.name))]; // 영양 모르던 재료: 나중에 추정·라벨 값 생기면 이 기록에 더함
    const uses = used.map(({ name, qty, unit }) => ({ name, qty, unit }));
    const r = b.src ? recipeOf(b.src, b.i) : null;
    const name = (r?.title ?? b.name?.trim()) || used.slice(0, 3).map((x) => x.name).join('·') || '한 끼';
    const sv = b.serv ?? 1;
    const serving = (sv !== 1 ? `${sv}인분 · ` : '') + used.map((x) => `${x.name} ${fmtN(x.qty)}${x.unit}`).join(', ');
    if (b.mealId && (s.meals ?? []).some((m) => m.id === b.mealId)) { // 기록 고치기: 같은 기록을 새 재료로 바꿈
      const res = remakeMeal(s, b.mealId, { name, serving, kcal: t.kcal, p: t.p, c: t.c, f: t.f, water: t.w, uses, unk, stock: b.stock, slot: b.slot }, uid);
      if (b.save) { s.foods = (s.foods ?? []).filter((x) => x.name !== name); s.foods.push({ id: uid(), name, serving, kcal: t.kcal, p: t.p, c: t.c, f: t.f, water: t.w, uses }); }
      ui.b = null; saveCook();
      toast(`${name} 고쳤어${res.diff ? ` · 재고: ${res.diff}` : ''}`);
      go('#diet'); commit(); return;
    }
    const took = [];
    if (b.stock) deductPantry((s.pantry ??= []), uses, took); // 냉장고에 있는 것만 뺌. 뺀 칸·양은 기록에 남겨 ✕·양 변경 때 맞춤
    if (b.save && b.src === 'book') r.mine = sv === 1 ? uses : uses.map((u) => ({ ...u, qty: Math.round((u.qty / sv) * 100) / 100 })); // 내 버전은 1인분 기준으로
    if (b.save && !b.src) {
      s.foods = (s.foods ?? []).filter((x) => x.id !== b.menuId && x.name !== name);
      s.foods.push({ id: uid(), name, serving, kcal: t.kcal, p: t.p, c: t.c, f: t.f, water: t.w, uses });
    }
    ui.slot = b.slot; ui.b = null; saveCook();
    addMeal({ name, serving, kcal: t.kcal, p: t.p, c: t.c, f: t.f, water: t.w, uses, unk, ...(r?.id ? { recipeId: r.id } : {}), ...(b.stock ? { took } : {}) });
  },

};
