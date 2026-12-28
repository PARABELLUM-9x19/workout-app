// 기록 탭: 달력, 연속 기록, 운동 목록 (수정·삭제)
import { store, commit, removeWorkout, esc, aiFold, exName, exById, active, unit, fmtDate, fmtDur, go, toast, fmtSet } from '../store.js';
import { workoutVolume, weekStreak, working } from '../stats.js';
import { uid } from '../db.js';
import { syncOn, sendAiRequest } from '../sync.js';
import { resize } from '../photos.js';
import { dayTotals } from '../nutrition.js';
import { SPORTS, cardioLine, setCardio, latestWeight } from '../cardio.js';
import { targetDots } from '../target.js';

const view = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: null, edit: null }; // sel: 고른 날짜(일)·'all'(이 달 전체 목록)·null(오늘, 없으면 최근 하루), edit: 고치는 유산소 기록

// 유산소 캡처 요청: 읽는 중·못 읽음
function capturePending(s) {
  const list = (s.aiReqs ?? []).filter((r) => r.type === 'cardio_capture' && !r.seen && (r.status !== 'done' || !r.woId));
  const wait = list.filter((r) => r.status === 'sent').length;
  return aiFold('cardio', '운동 캡처', list.map((r) => `<section class="card"><div class="row"><b>${r.status === 'sent' ? '운동 캡처 읽는 중…' : '캡처를 못 읽었어'}</b>
      ${r.status === 'sent' ? '' : `<button class="icon" data-act="cardioSeen" data-id="${r.id}" aria-label="닫기">✕</button>`}</div>
    <p class="muted small">${r.status === 'sent' ? '밤 10시에 읽어서 기록에 넣어. 끝나면 달력에 바로 떠' : esc(r.result?.note || '거리나 시간이 안 보여. 요약 화면으로 다시 캡처해줘')}</p></section>`), { wait, fresh: list.length - wait });
}

const pad2 = (n) => String(n).padStart(2, '0');
const hms = (sec) => `${Math.floor(sec / 3600)}:${pad2(Math.floor((sec % 3600) / 60))}:${pad2(sec % 60)}`;
function cardioBody(wo) {
  const c = wo.cardio;
  if (view.edit === wo.id) {
    const d = new Date(wo.date); const day = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    return `<form data-submit="cardioSave" data-id="${wo.id}" class="cardio-edit">
      <label>종류 <select name="sport">${SPORTS.map((x) => `<option ${x === c.sport ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label>날짜 <input type="date" name="date" value="${day}"></label>
      <label>거리(km) <input type="number" name="km" step="0.01" inputmode="decimal" value="${c.km || ''}"></label>
      <label>시간(시:분:초) <input name="t" inputmode="numeric" value="${hms(c.sec || 0)}"></label>
      <label>상승 고도(m) <input type="number" name="elev" inputmode="numeric" value="${c.elev ?? ''}"></label>
      <div class="row2"><button type="button" class="ghost" data-act="cardioEdit" data-id="">취소</button><button>저장</button></div>
      <button type="button" class="link danger-link" data-act="rmWorkout" data-id="${wo.id}">이 기록 삭제</button></form>`;
  }
  const sp = c.splits?.length ? `<details><summary class="small muted">구간 ${c.splits.length}개</summary>${c.splits.map((x, i) => `<p class="small">${i + 1}. ${x.km ? `${x.km}km ` : ''}${hms(x.sec)}${x.km && x.sec ? ` · ${Math.round((x.km / (x.sec / 3600)) * 10) / 10}km/h` : ''}</p>`).join('')}</details>` : '';
  return `<p>${esc(cardioLine(c))}</p>
    ${c.kcal ? '' : '<p class="muted small">체중을 기록하면 소모 칼로리도 추정해줘</p>'}
    ${c.appKcal ? `<p class="muted small">앱 표시 ${c.appKcal}kcal${c.hr ? ` · 평균 심박 ${c.hr}` : ''}</p>` : c.hr ? `<p class="muted small">평균 심박 ${c.hr}</p>` : ''}${sp}`;
}

// 메모(운동 전체·종목별·안 한 종목)는 접어두고 눌러서 펼침
function notes(wo) {
  const list = [...(wo.note ? [['오늘 운동', wo.note]] : []), ...wo.entries.filter((e) => e.note).map((e) => [exName(e.exerciseId), e.note, e.exerciseId, e.noteReply]),
    ...(wo.left ?? []).filter(({ e }) => e.note).map(({ e }) => [`${exName(e.exerciseId)} (안 함)`, e.note, e.exerciseId, e.noteReply])];
  if (!list.length) return '';
  // 위: 종목명(주동 부위 색 점, 기록 목록과 같은 점), 아래: 메모 본문
  return `<details class="more"><summary class="small muted">메모 ${list.length}개</summary>${list.map(([n, x, id, a]) => `<div class="memo"><b>${id ? targetDots(exById(id)) : ''}${esc(n)}</b><p>${esc(x)}</p>${a ? `<p class="ans"><b>답변</b> ${esc(a)}</p>` : ''}</div>`).join('')}</details>`;
}

function calendar(days, shownDay) {
  const first = new Date(view.y, view.m, 1);
  const pad = (first.getDay() + 6) % 7;
  const n = new Date(view.y, view.m + 1, 0).getDate();
  const t = new Date();
  const isToday = (d) => t.getFullYear() === view.y && t.getMonth() === view.m && t.getDate() === d;
  const cells = [...Array(pad).fill('<span></span>'),
    ...Array.from({ length: n }, (_, i) => `<button class="${days.has(i + 1) ? 'on' : ''} ${isToday(i + 1) ? 'now' : ''} ${shownDay === i + 1 ? 'sel' : ''}" data-act="calDay" data-d="${i + 1}" aria-label="${view.m + 1}월 ${i + 1}일">${i + 1}</button>`)];
  return `<div class="cal">${['월', '화', '수', '목', '금', '토', '일'].map((d) => `<b>${d}</b>`).join('')}${cells.join('')}</div>`;
}

export function historyView() {
  const s = store.state;
  const inMonth = s.workouts.filter((w) => { const d = new Date(w.date); return w.finished && d.getFullYear() === view.y && d.getMonth() === view.m; })
    .sort((a, b) => b.date.localeCompare(a.date));
  const days = new Set(inMonth.map((w) => new Date(w.date).getDate()));
  // 기본은 오늘 하루만 (오늘 안 했으면 이 달 가장 최근 하루). 다른 날은 달력에서 눌러서
  const t = new Date();
  const isThisMonth = t.getFullYear() === view.y && t.getMonth() === view.m;
  const all = view.sel === 'all';
  const shownDay = all ? null : view.sel ?? (isThisMonth && days.has(t.getDate()) ? t.getDate() : inMonth[0] && new Date(inMonth[0].date).getDate());
  const shown = shownDay ? inMonth.filter((w) => new Date(w.date).getDate() === shownDay) : [];
  const dayMeals = shownDay ? (s.meals ?? []).filter((m) => m.date === `${view.y}-${pad2(view.m + 1)}-${pad2(shownDay)}`) : [];
  const routineName = (id, wo) => (id === 'mini' ? '5분 미니' : id === 'interval' ? '인터벌' : id === 'cardio' ? wo.cardio.sport : s.routines.find((r) => r.id === id)?.name);
  const streak = weekStreak(s);
  return `<div class="subhead"><button class="icon" data-act="meBack" aria-label="뒤로"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1 class="hello">기록</h1></div>
    <section class="card">
      <div class="row"><button class="icon" data-act="month" data-d="-1" aria-label="이전 달"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>
        <h3>${view.y}년 ${view.m + 1}월 · ${inMonth.length}회</h3>
        <button class="icon" data-act="month" data-d="1" aria-label="다음 달"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button></div>
      ${calendar(days, shownDay)}
      <p class="muted small">총 ${s.workouts.filter((w) => w.finished).length}회${streak ? ` · ${streak}주 연속` : ''}</p>
    </section>
    ${capturePending(s)}
    ${all ? `<div class="row"><p class="label">${view.m + 1}월 전체 ${inMonth.length}회</p><button class="chip" data-act="calDay" data-d="all">접기</button></div>
    <section class="card">${inMonth.map((wo) => `<button class="row daylink" data-act="calDay" data-d="${new Date(wo.date).getDate()}"><span>${fmtDate(wo.date)}${routineName(wo.routineId, wo) ? ` <span class="muted small">${esc(routineName(wo.routineId, wo))}</span>` : ''}</span><span class="muted small">${wo.cardio ? esc(cardioLine(wo.cardio)) : `${wo.entries.reduce((n, e) => n + working(e.sets).length, 0)}세트`} ›</span></button>`).join('') || '<p class="muted">이 달엔 기록이 없어.</p>'}</section>` : ''}
    ${shownDay ? `<div class="row"><p class="label">${view.sel == null && !(isThisMonth && shownDay === t.getDate()) ? '최근 · ' : ''}${view.m + 1}월 ${shownDay}일${dayMeals.length ? ` · 식단 ${dayTotals(dayMeals).kcal}kcal, 단백질 ${Math.round(dayTotals(dayMeals).p)}g` : ''}</p>${inMonth.length > shown.length ? '<button class="chip" data-act="calDay" data-d="all">이 달 전체</button>' : ''}</div>` : ''}
    ${shown.map((wo) => `<section class="card">
      <div class="row"><h3>${fmtDate(wo.date)}${routineName(wo.routineId, wo) ? ` <span class="muted small">${esc(routineName(wo.routineId, wo))}</span>` : ''}</h3>
        <span>${wo.cardio ? `<button class="icon" data-act="cardioEdit" data-id="${wo.id}" aria-label="고치기"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg></button>` : ''}${wo.entries.length ? `<button class="icon" data-act="editWorkout" data-id="${wo.id}" aria-label="수정"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg></button>` : ''}</span></div>
      ${wo.cardio ? cardioBody(wo) : ''}
      ${wo.entries.map((e) => `<p>${targetDots(exById(e.exerciseId))}${esc(exName(e.exerciseId))} <span class="muted small">${e.sets.map((x) => `${x.type === 'w' ? 'W' : ''}${fmtSet(exById(e.exerciseId), x, true)}${x.pr ? ' PR' : ''}`).join(', ')}</span></p>`).join('')}
      ${(wo.left ?? []).filter(({ e }) => e.note).map(({ e }) => `<p>${esc(exName(e.exerciseId))} <span class="muted small">안 함</span></p>`).join('')}
      <p class="muted small">${wo.warmup === 'done' ? '워밍업 ✓ · ' : ''}${wo.end ? `${fmtDur(new Date(wo.end) - new Date(wo.date))}${wo.entries.length ? ' · ' : ''}` : ''}${wo.entries.length ? `${wo.entries.reduce((n, e) => n + working(e.sets).length, 0)}세트` : ''}${workoutVolume(wo) ? ` · 볼륨 ${workoutVolume(wo).toLocaleString()}${unit()}` : ''}</p>
      ${notes(wo)}
      ${wo.entries.length || wo.cardio ? '' : `<button class="link small danger-link" data-act="rmWorkout" data-id="${wo.id}">기록 삭제</button>`}
    </section>`).join('') || (all ? '' : `<p class="muted">${view.sel ? '이 날은 운동 기록이 없어.' : '이 달엔 기록이 없어.'}</p>`)}`;
}

export const historyActions = {
  async cardioShot(_, el) {
    const file = el.files[0];
    el.value = '';
    if (!file) return;
    if (!syncOn()) return toast('나 탭에서 자동 동기화를 먼저 연결해줘 (캡처는 내 비공개 레포로 보내져)');
    const req = { id: uid(), type: 'cardio_capture', createdAt: new Date().toISOString() };
    toast('캡처 보내는 중…');
    try {
      await sendAiRequest(req, await resize(file, 1600)); // 숫자 읽어야 해서 식단 사진보다 크게. 앱엔 저장 안 함
      (store.state.aiReqs ??= []).push({ ...req, status: 'sent' });
      toast('보냈어. 읽으면 기록에 들어가');
      go('#history'); commit();
    } catch (e) { toast(`보내기 실패: ${e.message}`); }
  },
  cardioSeen({ id }) { store.state.aiReqs.find((x) => x.id === id).seen = true; commit(); },
  cardioEdit({ id }) { view.edit = id || null; commit(); },
  cardioSave({ id }, f) {
    const wo = store.state.workouts.find((w) => w.id === id);
    const [h, m, sec] = String(f.get('t')).split(':').map(Number).reverse().concat([0, 0, 0]).slice(0, 3).reverse().map((x) => x || 0);
    setCardio(wo, { sport: f.get('sport'), km: Number(f.get('km')) || 0, sec: h * 3600 + m * 60 + sec, elev: f.get('elev') === '' ? null : Number(f.get('elev')), date: f.get('date') || undefined }, latestWeight(store.state));
    view.edit = null; toast('고쳤어'); commit();
  },
  calDay({ d }) { const v = d === 'all' ? 'all' : Number(d); view.sel = view.sel === v ? null : v; commit(); },
  month({ d }) {
    const t = new Date(view.y, view.m + Number(d), 1);
    view.y = t.getFullYear(); view.m = t.getMonth(); view.sel = null;
    commit();
  },
  editWorkout({ id }) {
    if (active()) return toast('진행 중인 운동을 먼저 끝내줘');
    const wo = store.state.workouts.find((w) => w.id === id);
    wo.orig = structuredClone({ entries: wo.entries, note: wo.note }); // 수정 취소하면 되돌릴 원본
    wo.finished = false;
    go('#today');
    commit();
  },
  rmWorkout({ id }) { if (removeWorkout(store.state.workouts.find((w) => w.id === id))) view.edit = null; }, // 삭제는 수정 화면 안에만
};
