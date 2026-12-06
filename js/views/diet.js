// 식단 탭: 하루 칼로리·단백질·탄수·지방 합계 vs 목표, 끼니별 기록, 음식 추가(검색·자주 먹은 것·직접 입력)
import { store, commit, render, esc, toast, go, today, fmtDate } from '../store.js';
import { uid } from '../db.js';
import { FOODS, foodFromRow } from '../foods.js';
import { nutritionTargets, mealMenus, mealAt, mealProtein, mealsOn, dayTotals, waterTarget, waterOn, foodWaterOn, estWater, mealWater, workedOn, frequentFoods, changeStock, undoNote, cookRecipe, swapText, expDays, expiringSoon } from '../nutrition.js';
import { sendAiRequest, syncOn, sync } from '../sync.js';
import { resize } from '../photos.js';
import { extractUrls, newUrls, importRequests } from '../share.js';

const SLOTS = ['아침', '점심', '저녁', '간식'];
const ui = { day: null, q: '', rq: '', rn: 20, fav: false, meal: null, menu: null };
const pickedMeal = () => ui.meal ?? mealAt();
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
    ${waterCard(d)}
    ${SLOTS.map((slot) => { const ms = meals.filter((m) => m.slot === slot); const t = dayTotals(ms); return `<section class="card meal">
      <div class="row"><h3>${slot} ${ms.length ? `<span class="muted small">${t.kcal}kcal · 단백질 ${Math.round(t.p)}g</span>` : ''}</h3>
        <button class="chip" data-act="dietOpenAdd" data-slot="${slot}">+ 추가</button></div>
      ${ms.map((m) => `<div class="food-row"><div><span>${esc(m.name)}</span><span class="small muted">${esc(m.serving ?? '')}${m.qty !== 1 ? ` × ${m.qty}` : ''} · ${Math.round(m.kcal * m.qty)}kcal · 단 ${n1(m.p * m.qty)}g · 수분 ${Math.round(mealWater(m))}ml</span></div>
        <span class="qty"><button class="icon" data-act="dietQty" data-id="${m.id}" data-d="-0.5" aria-label="줄이기">−</button><button class="icon" data-act="dietQty" data-id="${m.id}" data-d="0.5" aria-label="늘리기">+</button><button class="icon" data-act="dietRm" data-id="${m.id}" aria-label="삭제">✕</button></span></div>`).join('')}
    </section>`; }).join('')}
    ${photoResults()}
    ${noteResults()}
    ${talkCard()}
    <p class="muted small">기본 음식표는 평균 근사값이야. 포장 제품은 라벨 값을 직접 넣으면 정확해.</p>`;
}

// ---------- AI: 사진 분석 결과 ----------
const reqs = (type) => (store.state.aiReqs ?? []).filter((r) => r.type === type);
function photoResults() {
  const list = reqs('photo').filter((r) => !r.applied);
  if (!list.length) return '';
  return list.map((r) => {
    if (r.status === 'sent') return `<section class="card"><div class="row"><b>사진 분석 대기 중</b><span class="status warn"><i></i>${r.slot}</span></div><p class="small muted">예약된 분석이 돌면 결과가 와 (보통 1시간 안). 앱을 열 때마다 확인해.</p><div class="row2"><button class="ghost" data-act="aiRefresh">지금 확인</button><button class="ghost" data-act="aiDismiss" data-id="${r.id}">취소</button></div></section>`;
    if (r.status === 'error' || !r.result?.items?.length) return `<section class="card"><b>사진 분석 실패</b><p class="small muted">${esc(r.result?.note || '결과를 못 읽었어. 다시 찍거나 직접 입력해줘.')}</p><button class="ghost" data-act="aiDismiss" data-id="${r.id}">닫기</button></section>`;
    const items = r.result.items;
    const t = dayTotals(items.map((x) => ({ ...x, qty: 1 })));
    return `<section class="card"><div class="row"><b>사진 분석 결과 · ${r.slot}</b><span class="small muted">${t.kcal}kcal · 단 ${Math.round(t.p)}g</span></div>
      <p class="small muted">사진만 보고 추정한 값이라 양·조리법에 따라 20~30% 틀릴 수 있어. 고칠 건 추가한 뒤 수량으로 맞춰.</p>
      ${items.map((x) => `<div class="food-row"><div><span>${esc(x.name)}</span><span class="small muted">${esc(x.serving ?? '')} · ${Math.round(x.kcal)}kcal · 단 ${x.p}g${x.confidence ? ` · 확신 ${({ high: '높음', mid: '보통', low: '낮음' })[x.confidence] ?? x.confidence}` : ''}</span></div></div>`).join('')}
      ${r.result.note ? `<p class="small muted">${esc(r.result.note)}</p>` : ''}
      <div class="row2"><button class="ghost" data-act="aiDismiss" data-id="${r.id}">버리기</button><button class="primary" data-act="aiApply" data-id="${r.id}">${r.slot}에 다 추가</button></div></section>`;
  }).join('');
}

// ---------- 말로 적기: 장보기·먹은 것·남은 것 → AI가 재고·식단에 반영 ----------
const UNITS = ['개', 'g', 'kg', '팩', '봉', 'ml', 'L', '장', '줌'];
const fmtQ = (x) => (x.qty ? `${Math.round(x.qty * 100) / 100}${x.unit}` : '');
function noteResults() {
  return reqs('note').filter((r) => !r.seen).map((r) => {
    if (r.status === 'sent') return `<section class="card"><div class="row"><b>${r.slot ? `${r.slot} 계산 중` : '알아듣는 중'}</b><span class="status warn"><i></i>대기</span></div><p class="small muted">“${esc(r.text)}” · 예약된 분석이 돌면 반영돼 (보통 1시간 안)</p><div class="row2"><button class="ghost" data-act="aiRefresh">지금 확인</button><button class="ghost" data-act="aiSeen" data-id="${r.id}">취소</button></div></section>`;
    const d = r.done ?? { pantry: [], meals: [] };
    return `<section class="card"><div class="row"><b>반영했어</b><span class="small muted">“${esc(r.text.slice(0, 24))}${r.text.length > 24 ? '…' : ''}”</span></div>
      ${r.result?.reply ? `<p class="small">${esc(r.result.reply)}</p>` : ''}
      ${d.pantry.length ? `<p class="small muted">재고: ${d.pantry.map((x) => `${esc(x.name)} ${x.qty > 0 ? '+' : ''}${fmtQ(x)}`).join(', ')}</p>` : ''}
      ${d.meals.length ? `<p class="small muted">식단: ${(r.result.meals ?? []).map((m) => `${esc(m.name)} ${Math.round(m.kcal)}kcal`).join(', ')}</p>` : ''}
      <div class="row2"><button class="ghost" data-act="aiUndo" data-id="${r.id}">되돌리기</button><button data-act="aiSeen" data-id="${r.id}">확인</button></div></section>`;
  }).join('');
}

function talkCard() {
  const s = store.state;
  const pantry = s.pantry ?? [], shop = (s.shop ?? []).filter((x) => !x.done);
  return `<form class="card" data-submit="aiNote"><div class="row"><h3>말로 적기</h3><span class="small"><a href="#pantry">냉장고 ${pantry.length} · 장보기 ${shop.length} ›</a></span></div>
    <textarea name="text" placeholder="예: 닭가슴살 2kg 샀어 / 점심에 제육덮밥 먹음 / 계란 이제 5개 남음" required></textarea>
    <div class="row2"><button>보내기</button><button type="button" class="ghost" data-act="aiRecipe">${pickedMeal()} 레시피 추천</button></div>
    <div class="chips">${SLOTS.map((m) => `<button type="button" class="chip ${pickedMeal() === m ? 'on' : ''}" data-act="recipeMeal" data-v="${m}">${m}</button>`).join('')}</div>
    <p class="small muted">장보기·먹은 것·남은 양을 아무렇게나 적으면 재고랑 식단에 알아서 반영해.</p></form>`;
}

// ---------- 물 ----------
function waterCard(d) {
  const s = store.state;
  const ml = waterOn(s, d), total = waterTarget(s, d), food = foodWaterOn(s, d);
  const tg = Math.max(500, Math.round((total - food) / 50) * 50); // 마셔야 할 물 = 총 수분 목표 − 음식 수분
  const cups = Math.min(8, Math.round((ml / tg) * 8));
  return `<section class="card water"><div class="row"><span class="small muted">마실 물</span><span class="small muted">총 ${(total / 1000).toFixed(1)}L${workedOn(s, d) ? ' (운동한 날 +0.5L)' : ''} − 음식 약 ${food.toLocaleString()}ml</span></div>
    <div class="row"><p class="hero">${ml.toLocaleString()}<small> / ${tg.toLocaleString()}ml</small></p>
      <span class="drops" aria-label="${cups}/8">${Array.from({ length: 8 }, (_, i) => `<i class="${i < cups ? 'on' : ''}"></i>`).join('')}</span></div>
    <div class="bar water-bar"><i style="width:${Math.min(100, (ml / tg) * 100)}%"></i></div>
    <div class="water-btns">${[150, 250, 500].map((v) => `<button class="tint" data-act="water" data-ml="${v}">+${v}</button>`).join('')}<button class="icon" data-act="waterUndo" aria-label="마지막 기록 취소" ${ml ? '' : 'disabled'}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg></button></div>
    <p class="small muted">총 목표(체중×33ml)는 음식 수분까지 친 양이야. 먹은 음식마다 든 수분(국물·과일은 많고 고기·견과는 적음)을 빼고 남은 만큼만 마시면 돼.</p>
  </section>`;
}

// ---------- 레시피 ----------
const favBtn = (r, i) => `<button class="ghost" data-act="recipeFav" data-i="${i}" aria-pressed="${!!r.fav}">${r.fav ? '★ 즐겨찾기' : '☆ 즐겨찾기'}</button>`;

function recipeCard(r, i, src) {
  if (r.linkOnly) return `<section class="card"><div class="row"><h3>${esc(r.title)}</h3><span class="small muted">링크만</span></div>
    <p class="small muted">레시피가 영상에만 있어. 원본에서 봐줘.</p>
    <div class="row2"><a class="big ghost center" href="${esc(r.source)}" target="_blank" rel="noopener">원본 보기</a>${favBtn(r, i)}</div></section>`;
  const saved = (store.state.recipes ?? []).some((x) => x.title === r.title);
  const missing = r.missing ?? [];
  return `<section class="card"><div class="row"><h3>${esc(r.title)}</h3><span class="small muted">${r.minutes ? `${r.minutes}분` : ''}</span></div>
    <p class="small muted">1인분 ${Math.round(r.kcal)}kcal · 단 ${r.p}g · 탄 ${r.c}g · 지 ${r.f}g</p>
    ${(r.uses ?? []).length ? `<p class="small">쓰는 재료: ${r.uses.map((u) => `${esc(u.name)} ${fmtQ(u)}`).join(', ')}</p>` : ''}
    ${(r.swaps ?? []).length ? `<p class="small">대체: ${r.swaps.map((x) => esc(swapText(x))).join(', ')}</p>` : ''}
    ${missing.length ? `<p class="small warn">없는 재료: ${missing.map((u) => esc(typeof u === 'string' ? u : `${u.name} ${fmtQ(u)}`)).join(', ')} <button class="link" data-act="shopFrom" data-src="${src}" data-i="${i}">장보기에 추가</button></p>` : ''}
    ${r.tags?.length ? `<div class="chips wrap">${r.tags.map((t) => `<span class="rchip">${esc(t)}</span>`).join('')}</div>` : ''}
    ${r.source ? `<p class="small"><a href="${esc(r.source)}" target="_blank" rel="noopener">원본 보기</a></p>` : ''}
    <details><summary class="small">만드는 법</summary><ol class="small">${(r.steps ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ol></details>
    <div class="row2">${src === 'book' ? favBtn(r, i) : `<button class="ghost" data-act="recipeSave" data-src="${src}" data-i="${i}" ${saved ? 'disabled' : ''}>${saved ? '저장됨' : '레시피북에 저장'}</button>`}
      <button data-act="recipeCook" data-src="${src}" data-i="${i}">만들었어</button></div></section>`;
}

export function recipesView() {
  const s = store.state;
  const all = reqs('recipe');
  const latest = all.filter((r) => r.status === 'done').at(-1);
  const waiting = all.some((r) => r.status === 'sent');
  const book = s.recipes ?? [];
  return `<div class="row"><h1 class="hello">레시피</h1><button class="icon" data-act="dietBack" aria-label="닫기">✕</button></div>
    ${waiting ? '<p class="small muted">재고로 추천 요청 중이야. 예약된 분석이 돌면 여기 떠.</p>' : ''}
    ${latest ? `<p class="label">최근 추천${latest.meal ? ` · ${latest.meal}` : ''}</p>${(latest.result?.recipes ?? []).map((r, i) => recipeCard(r, i, latest.id)).join('')}` : ''}
    ${importCard()}
    <p class="label">레시피북 ${book.length}개</p>
    ${book.length ? `<div class="chips"><button class="chip ${ui.fav ? '' : 'on'}" data-act="recipeFavOnly" data-v="">전체</button><button class="chip ${ui.fav ? 'on' : ''}" data-act="recipeFavOnly" data-v="1">★ 즐겨찾기 ${book.filter((r) => r.fav).length}</button></div>` : ''}
    ${book.length > 5 ? `<input type="search" placeholder="요리·재료·태그 검색" data-input="recipeQ" value="${esc(ui.rq)}" autocomplete="off">` : ''}
    <div id="bookList">${bookList()}</div>`;
}

// 레시피북: 검색(제목·재료·태그) + 20개씩
function bookList() {
  const book = store.state.recipes ?? [];
  const q = ui.rq.trim();
  const hit = book.map((r, i) => [r, i]).filter(([r]) => !ui.fav || r.fav).filter(([r]) => !q || [r.title, ...(r.tags ?? []), ...(r.uses ?? []).map((u) => u.name)].some((x) => String(x).includes(q)));
  if (!book.length) return '<p class="muted small">마음에 드는 추천을 저장하면 여기 모여.</p>';
  return (hit.slice(0, ui.rn).map(([r, i]) => recipeCard(r, i, 'book')).join('') || (ui.fav && !q ? '<p class="muted small">☆ 즐겨찾기를 누르면 여기 모여.</p>' : '<p class="muted small">찾는 레시피가 없어.</p>'))
    + (hit.length > ui.rn ? `<button class="big ghost" data-act="recipeMore">더 보기 (${hit.length - ui.rn}개 남음)</button>` : '');
}

// 인스타 등에서 공유한 링크 → 레시피북
function importCard() {
  const imp = reqs('import');
  const pending = imp.filter((r) => r.status === 'queued' || r.status === 'sent').reduce((n, r) => n + r.urls.length, 0);
  const failed = imp.filter((r) => r.status === 'done').flatMap((r) => r.result?.failed ?? []);
  return `<section class="card"><h3>레시피 가져오기</h3>
    <p class="small muted">인스타에서 게시물 공유 → 핏로그를 고르면 여기로 들어와. 예약된 분석이 돌 때 레시피북에 정리돼.</p>
    ${pending ? `<p class="small">가져오는 중 ${pending}개${syncOn() ? '' : ' · 나 탭에서 동기화를 연결해야 보내져'}</p>` : ''}
    ${failed.length ? `<details><summary class="small warn">못 가져온 링크 ${failed.length}개</summary><ul class="small">${failed.slice(-10).map((f) => `<li><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.url.replace(/^https:\/\/(www\.)?/, ''))}</a> ${esc(f.reason ?? '')}</li>`).join('')}</ul></details>` : ''}
    <form data-submit="importLink" class="row-in"><input name="url" inputmode="url" placeholder="링크 (캡션 같이 붙여도 돼)" required><button>가져오기</button></form>
    <label class="small">인스타 저장 목록 한 번에 (내보내기 파일 saved_posts.json) <input type="file" accept=".json,.html,application/json,text/html" data-change="importSaved"></label>
  </section>`;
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
const expTag = (d) => (d == null ? '' : d < 0 ? `<span class="small warn">기한 ${-d}일 지남</span>` : d === 0 ? '<span class="small warn">오늘까지</span>' : d <= 3 ? `<span class="small warn">D-${d}</span>` : `<span class="small muted">D-${d}</span>`);
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

export function pantryView() {
  const s = store.state;
  const t = today();
  // 기한 급한 것 먼저, 기한 없는 건 이름순으로 뒤에
  const pantry = (s.pantry ?? []).map((x) => ({ x, d: expDays(x.exp, t) })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9) || a.x.name.localeCompare(b.x.name));
  const shop = s.shop ?? [];
  const unitSel = `<select name="unit">${UNITS.map((u) => `<option>${u}</option>`).join('')}</select>`;
  const urgent = pantry.filter(({ d }) => d != null && d <= 3).length;
  return `<div class="row"><h1 class="hello">냉장고</h1><button class="icon" data-act="dietBack" aria-label="닫기">✕</button></div>
    <section class="card"><div class="row"><h3>재고 ${pantry.length}</h3><a class="small" href="#recipes">레시피북 ›</a></div>
      ${urgent ? `<p class="small warn">기한 임박·지난 재료 ${urgent}개. 레시피 추천 때 임박한 걸 먼저 써.</p>` : ''}
      ${pantry.map(({ x, d }) => `<div class="food-row"><div><span>${esc(x.name)} ${expTag(d)}</span><span class="small muted">${fmtQ(x)}</span>
          <input type="date" class="exp-date" data-change="stockExp" data-id="${x.id}" value="${x.exp ?? ''}" aria-label="${esc(x.name)} 소비기한"></div>
        <span class="qty"><button class="icon" data-act="stock" data-id="${x.id}" data-d="-${stepOf(x.unit)}" aria-label="줄이기">−</button><button class="icon" data-act="stock" data-id="${x.id}" data-d="${stepOf(x.unit)}" aria-label="늘리기">+</button><button class="chip" data-act="stockDone" data-id="${x.id}">다 먹음</button></span></div>`).join('') || '<p class="muted small">비어 있어. 아래에서 넣거나 식단 탭 ‘말로 적기’에 장본 걸 적어줘.</p>'}
      <form data-submit="stockAdd" class="grid3"><input name="name" placeholder="재료" required><input name="qty" inputmode="decimal" placeholder="양" required>${unitSel}<button class="primary">넣기</button>
        <div class="full exp-row"><label class="small muted">기한 <input type="date" name="exp" aria-label="소비기한(선택)"></label>${[3, 7, 14].map((n) => `<button type="button" class="chip" data-act="expQuick" data-n="${n}">+${n === 7 ? '1주' : n === 14 ? '2주' : `${n}일`}</button>`).join('')}</div></form></section>
    <section class="card"><h3>장보기 ${shop.filter((x) => !x.done).length}</h3>
      ${shop.map((x) => `<div class="food-row ${x.done ? 'done' : ''}"><div><span>${esc(x.name)}</span><span class="small muted">${x.qty ? fmtQ(x) : ''}</span></div>
        <span class="qty">${x.done ? '' : `<button class="chip" data-act="shopBought" data-id="${x.id}">샀어</button>`}<button class="icon" data-act="shopRm" data-id="${x.id}" aria-label="삭제">✕</button></span></div>`).join('') || '<p class="muted small">레시피에 없는 재료가 있으면 여기로 넘어와.</p>'}
      <form data-submit="shopAdd" class="grid3"><input name="name" placeholder="살 것" required><input name="qty" inputmode="decimal" placeholder="양">${unitSel}<button>추가</button></form></section>`;
}

const recipeOf = (src, i) => (src === 'book' ? store.state.recipes[i] : store.state.aiReqs.find((r) => r.id === src)?.result?.recipes?.[i]);

// ---------- 음식 추가 화면 ----------
const enc = (f) => esc(JSON.stringify({ name: f.name, serving: f.serving ?? '', kcal: f.kcal, p: f.p, c: f.c, f: f.f, water: estWater(f) }));
const row = (f, mine) => `<button class="pick" data-act="dietAdd" data-food="${enc(f)}">${esc(f.name)}${mine ? ' <span class="tag">내 메뉴</span>' : ''}<span class="muted small">${esc(f.serving ?? '')} · ${Math.round(f.kcal)}kcal · 단 ${f.p} 탄 ${f.c} 지 ${f.f} · 수분 ${estWater(f)}ml</span></button>`;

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
    <label class="big filebtn">사진 찍어서 찾기 <span class="small muted">(AI가 음식·양 추정)</span><input type="file" accept="image/*" capture="environment" data-change="dietPhoto" hidden></label>
    <div id="dietList">${results()}</div>
    <form class="card" data-submit="aiMeal"><h3>말로 적기 <span class="small muted">(AI가 영양 계산)</span></h3>
      ${menuPicker()}
      <textarea name="text" id="mealText" placeholder="예: 그릭요거트 100g, 블루베리 20g, 꿀 5g, 단백질파우더 1스쿱 쉐이크" required></textarea>
      <button class="tint big">${slot}에 한 끼로 보내기</button>
      <p class="small muted">재료를 쭉 적으면 합쳐서 한 끼로 기록돼. 냉장고에 있는 재료면 재고에서도 빠져.</p></form>
    <form class="card" data-submit="dietManual"><h3>직접 입력</h3>
      <div class="row2"><input name="name" placeholder="이름" required><input name="serving" placeholder="분량 (예: 1팩)"></div>
      <div class="grid4"><input name="kcal" inputmode="decimal" placeholder="kcal" required><input name="p" inputmode="decimal" placeholder="단백질g"><input name="c" inputmode="decimal" placeholder="탄수g"><input name="f" inputmode="decimal" placeholder="지방g"></div>
      <input name="water" inputmode="decimal" placeholder="수분ml (선택, 비우면 종류로 추정)" style="margin-top:8px">
      <label class="check"><input type="checkbox" name="save" checked> 내 메뉴로 저장 (다음부터 검색됨)</label>
      <button class="primary big">추가</button></form>`;
}

// 전에 말로 적은 메뉴: 고르면 지난 재료를 불러와서 양만 고치게. 변형이 여럿이면 골라 쓰기
function menuPicker() {
  const menus = mealMenus(store.state.aiReqs);
  if (!menus.length) return '';
  const cur = menus.find((m) => m.name === ui.menu);
  return `<div class="chips">${menus.map((m) => `<button type="button" class="chip ${m === cur ? 'on' : ''}" data-act="mealMenu" data-v="${esc(m.name)}">${esc(m.name)}${m.variants.length > 1 ? ` ${m.variants.length}` : ''}</button>`).join('')}</div>
    ${cur && cur.variants.length > 1 ? `<div class="chips wrap">${cur.variants.map((v, i) => `<button type="button" class="chip" data-act="mealVariant" data-i="${i}">${esc(v.length > 28 ? `${v.slice(0, 28)}…` : v)}</button>`).join('')}</div>` : ''}`;
}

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
  dietDay({ d }) { const n = shift(day(), Number(d)); ui.day = n >= today() ? null : n; render(); },
  dietOpenAdd({ slot }) { ui.q = ''; go(`#dietadd/${encodeURIComponent(slot)}`); },
  dietBack() { ui.q = ''; go('#diet'); },
  dietQ(_, el) { ui.q = el.value; document.getElementById('dietList').innerHTML = results(); },
  dietAdd(_, el) { addMeal(JSON.parse(el.dataset.food)); },
  dietManual(_, f) {
    const num = (k) => Math.max(0, Number(f.get(k)) || 0);
    const food = { name: String(f.get('name')).trim(), serving: String(f.get('serving') || '').trim(), kcal: num('kcal'), p: num('p'), c: num('c'), f: num('f') };
    if (String(f.get('water') ?? '').trim()) food.water = num('water');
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
  water({ ml }) { (store.state.water ??= []).push({ id: uid(), date: day(), ml: Number(ml), at: new Date().toISOString() }); commit(); },
  waterUndo() {
    const w = store.state.water ?? [];
    const i = w.findLastIndex((x) => x.date === day());
    if (i >= 0) { w.splice(i, 1); commit(); }
  },
  dietRm({ id }) { store.state.meals = store.state.meals.filter((x) => x.id !== id); commit(); },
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
      go('#diet'); commit();
    } catch (e) { toast(`보내기 실패: ${e.message}`); }
  },
  async aiNote(_, f) {
    const text = String(f.get('text')).trim();
    if (!text) return;
    const req = { id: uid(), type: 'note', text, date: day(), createdAt: new Date().toISOString(), pantry: store.state.pantry ?? [] };
    try {
      await sendAiRequest(req);
      (store.state.aiReqs ??= []).push({ ...req, pantry: undefined, status: 'sent' });
      toast('보냈어. 알아듣고 반영되면 여기 떠');
      commit();
    } catch (e) { toast(`보내기 실패: ${e.message}`); }
  },
  mealMenu({ v }) {
    ui.menu = ui.menu === v ? null : v;
    const m = mealMenus(store.state.aiReqs).find((x) => x.name === ui.menu);
    const t = document.getElementById('mealText').value;
    render();
    document.getElementById('mealText').value = m ? m.variants[0] : t;
  },
  mealVariant({ i }) {
    const m = mealMenus(store.state.aiReqs).find((x) => x.name === ui.menu);
    document.getElementById('mealText').value = m.variants[Number(i)];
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
      ui.menu = null;
      toast(`보냈어. 계산되면 ${req.slot}에 들어가`);
      go('#diet'); commit();
    } catch (e) { toast(`보내기 실패: ${e.message}`); }
  },
  async aiRecipe() {
    const tg = nutritionTargets(store.state);
    const tot = dayTotals(mealsOn(store.state, day()));
    if (!(store.state.pantry ?? []).length) return toast('냉장고 재고가 비어 있어. 장본 걸 먼저 적어줘');
    const now = new Date(), meal = pickedMeal();
    const leftP = tg ? Math.max(0, Math.round(tg.p - tot.p)) : 0;
    const soon = expiringSoon(store.state.pantry, today());
    const req = { id: uid(), type: 'recipe', createdAt: now.toISOString(), goal: store.state.settings.goal, pantry: store.state.pantry, ...(soon.length ? { soon } : {}),
      meal, time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      left: tg ? { kcal: Math.max(0, tg.kcal - tot.kcal), p: leftP, goalP: tg.p, mealP: mealProtein(tg.p, leftP, meal) } : null };
    try {
      await sendAiRequest(req);
      (store.state.aiReqs ??= []).push({ ...req, pantry: undefined, status: 'sent' });
      toast(`${meal} 레시피 요청했어`);
      go('#recipes'); commit();
    } catch (e) { toast(`요청 실패: ${e.message}`); }
  },
  aiSeen({ id }) { store.state.aiReqs.find((x) => x.id === id).seen = true; commit(); },
  aiUndo({ id }) { const r = store.state.aiReqs.find((x) => x.id === id); if (r.done) undoNote(store.state, r.done, uid); r.seen = true; toast('되돌렸어'); commit(); },
  stock({ id, d }) { const x = store.state.pantry.find((y) => y.id === id); changeStock(store.state.pantry, x.name, Number(d), x.unit, uid); commit(); },
  stockAdd(_, f) { changeStock((store.state.pantry ??= []), String(f.get('name')).trim(), Number(f.get('qty')) || 1, f.get('unit'), uid, f.get('exp') || undefined); commit(); },
  stockExp({ id }, el) { const x = store.state.pantry.find((y) => y.id === id); if (el.value) x.exp = el.value; else delete x.exp; commit(); },
  stockDone({ id }) { const x = store.state.pantry.find((y) => y.id === id); store.state.pantry = store.state.pantry.filter((y) => y.id !== id); toast(`${x.name} 다 먹음`); commit(); },
  expQuick({ n }, el) { el.form.exp.value = plusDays(Number(n)); },
  shopAdd(_, f) { (store.state.shop ??= []).push({ id: uid(), name: String(f.get('name')).trim(), qty: Number(f.get('qty')) || 0, unit: f.get('unit') }); commit(); },
  shopRm({ id }) { store.state.shop = store.state.shop.filter((x) => x.id !== id); commit(); },
  shopBought({ id }) {
    const x = store.state.shop.find((y) => y.id === id);
    x.done = true;
    if (x.qty) changeStock((store.state.pantry ??= []), x.name, x.qty, x.unit, uid);
    toast(x.qty ? `냉장고에 ${x.name} 넣음` : '체크함 (양을 적어두면 냉장고에도 들어가)');
    commit();
  },
  shopFrom({ src, i }) {
    const r = recipeOf(src, Number(i));
    const shop = (store.state.shop ??= []);
    for (const m of r.missing ?? []) { const it = typeof m === 'string' ? { name: m, qty: 0, unit: '개' } : m; if (!shop.some((x) => !x.done && x.name === it.name)) shop.push({ id: uid(), name: it.name, qty: Number(it.qty) || 0, unit: it.unit || '개' }); }
    toast('장보기 목록에 추가'); commit();
  },
  aiRefresh() { sync(true); },
  aiDismiss({ id }) { const r = store.state.aiReqs.find((x) => x.id === id); r.applied = true; commit(); },
  aiApply({ id }) {
    const r = store.state.aiReqs.find((x) => x.id === id);
    for (const x of r.result.items) store.state.meals.push({ id: uid(), date: r.date, slot: r.slot, qty: 1, name: x.name, serving: x.serving ?? '', kcal: +x.kcal || 0, p: +x.p || 0, c: +x.c || 0, f: +x.f || 0, water: estWater(x), ai: true });
    r.applied = true;
    toast(`${r.slot}에 ${r.result.items.length}개 추가`);
    commit();
  },
  importLink(_, f) {
    const n = queueImport(f.get('url'));
    toast(n ? '가져오기 요청에 넣었어' : '링크가 없거나 이미 넣은 링크야');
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
  recipeMeal({ v }) { ui.meal = v; render(); },
  recipeQ(_, el) { ui.rq = el.value; ui.rn = 20; document.getElementById('bookList').innerHTML = bookList(); },
  recipeMore() { ui.rn += 20; commit(); },
  recipeFav({ i }) { const r = store.state.recipes[Number(i)]; r.fav = !r.fav || undefined; commit(); },
  recipeFavOnly({ v }) { ui.fav = !!v; ui.rn = 20; render(); },
  recipeCook({ src, i }) {
    const r = recipeOf(src, Number(i));
    const short = cookRecipe(store.state, r, uid);
    ui.slot = SLOTS[[10, 15, 21].findIndex((h) => new Date().getHours() < h)] ?? '간식';
    if (short.length) setTimeout(() => toast(`재고에 없던 것: ${short.join(', ')} (재고 0으로 처리)`), 2700);
    addMeal({ name: r.title, serving: '1인분', kcal: +r.kcal || 0, p: +r.p || 0, c: +r.c || 0, f: +r.f || 0 });
  },

};
