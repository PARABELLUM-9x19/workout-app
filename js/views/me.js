// 나 탭: 신체 기록, 설정, 백업, 종목 관리
import { store, commit, render, esc, today, download, toast, go } from '../store.js';
import { syncOn, status as syncStatus, sync, connect, disconnect, scheduleSync } from '../sync.js';
import { allPhotos, putPhoto, delPhoto, resize } from '../photos.js';
import { weightTrend, trendText } from '../stats.js';
import { enableRemind, disableRemind } from '../remind.js';
import { beep, BEEP_LEVELS } from '../beep.js';
import { isNative, askPermission } from '../native.js';

const ph = { list: null, urls: {}, sel: [] };
window.addEventListener('photos-changed', () => { if (ph.list) loadPhotos(); });
async function loadPhotos() {
  try { ph.list = await allPhotos(); } catch { ph.list = []; }
  ph.list.forEach((p) => { ph.urls[p.id] ??= URL.createObjectURL(p.blob); });
  render();
}
import { DB_PRESETS } from '../config.js';
import { dumbbellOptions } from '../dumbbell.js';
import { uid } from '../db.js';
import { toJSON, parseBackup, toCSV } from '../backup.js';

// 체중·키로 BMI·목표 체중(남자 BMI 23~27 구간)·FFMI(체지방 있을 때)·단백질·체중 변화 속도 안내
function bodyGuide(st, b) {
  const w = b?.weight;
  if (!w) return '';
  const h = st.height / 100;
  const bmi = h ? w / (h * h) : null;
  const ffmi = h && b.fat ? (w * (1 - b.fat / 100)) / (h * h) : null;
  const zone = h ? `BMI 23~27 = ${Math.ceil(23 * h * h)}~${Math.floor(27 * h * h)}kg${bmi < 23 ? ` → ${(23 * h * h - w).toFixed(1)}kg 더 채우자` : bmi > 27 ? ' → 커팅 구간' : ' 안에 들어옴'}` : '';
  const pace = st.goal === '체력' ? `주 ${(w * 0.005).toFixed(1)}~${(w * 0.01).toFixed(1)}kg 감량 (하루 -300~500kcal)` : `주 ${(w * 0.0025).toFixed(2)}~${(w * 0.005).toFixed(2)}kg 증량 (하루 +200~300kcal, 이보다 빠르면 지방)`;
  return `<p class="small">${bmi ? `BMI ${bmi.toFixed(1)}${ffmi ? ` · FFMI ${ffmi.toFixed(1)}` : ''} · ` : ''}단백질 하루 ${Math.round(w * 1.6)}~${Math.round(w * 2.2)}g
    ${zone ? `<br>${zone}` : ''}<br><span class="muted">${pace}. 체중은 근육으로 채우고 체지방은 10~15% 유지</span></p>`;
}

const remindNote = {
  ok: '폰이 깨울 때 확인해서 알려줘서 몇 시간 늦을 수 있어. 홈 화면에 설치한 앱에서만 돼.',
  app: '그 시각에 폰이 직접 알려줘. 앱을 닫아도 와. 오늘 이미 했으면 안 울려.',
  nobg: '이 브라우저는 앱이 꺼져 있을 때 알림을 못 띄워. 홈 화면에 설치한 크롬 앱에서 다시 켜줘.',
};

export function meView() {
  const s = store.state;
  const st = s.settings;
  const body = s.body.slice().sort((a, b) => b.date.localeCompare(a.date));
  const days = s.lastBackup ? Math.floor((Date.now() - new Date(s.lastBackup)) / 864e5) : null;
  const db = st.db;
  const opts = dumbbellOptions(db);
  const half = db.plates.find((p) => p.w === 0.5);
  const preset = Object.entries(DB_PRESETS).find(([, ps]) => ps.every((x) => db.plates.some((p) => p.w === x.w && p.n === x.n)))?.[0] ?? '';
  return `<h1 class="hello">나</h1>
    <div class="group"><a class="lrow" href="#history"><span class="ic gray"><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg></span><span class="tx">기록<small>지난 운동, 달력</small></span><span class="end">›</span></a><a class="lrow" href="#stats"><span class="ic gray"><svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></span><span class="tx">통계<small>세트, 신기록, 주간 리포트</small></span><span class="end">›</span></a><a class="lrow" href="#coach"><span class="ic gray"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M9 10h.01M12 10h.01M15 10h.01"/></svg></span><span class="tx">AI 코치<small>물어보기, 메모 반영</small></span><span class="end">›</span></a><a class="lrow" href="#routines"><span class="ic gray"><svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg></span><span class="tx">루틴 설정<small>앱이 알아서 돌리는 종목 묶음</small></span><span class="end">›</span></a></div>
    <form class="card" data-submit="addBody"><h3>신체 기록</h3>
      <input type="date" name="date" value="${today()}" aria-label="날짜">
      <div class="row2"><input name="weight" inputmode="decimal" placeholder="체중 kg">
        <input name="fat" inputmode="decimal" placeholder="체지방 %"></div>
      <div class="row2"><input name="waist" inputmode="decimal" placeholder="허리 cm">
        <input name="muscle" inputmode="decimal" placeholder="골격근량 kg"></div>
      <button class="primary big">저장</button>
      <label>키 cm <input type="number" inputmode="decimal" data-change="setting" data-k="height" value="${st.height || ''}" placeholder="한 번만 입력"></label>
      ${bodyGuide(st, body.find((b) => b.weight))}
      ${(() => { const t = weightTrend(s.body, st.goal); return t ? `<p class="small ${t.verdict === 'ok' ? '' : 'warn'}">${esc(trendText(t, st.goal))}</p>` : ''; })()}
      ${body.slice(0, 5).map((b) => `<div class="row small"><span>${b.date}</span><span>${b.weight ?? '-'}kg${b.fat ? ` · ${b.fat}%` : ''}${b.waist ? ` · 허리 ${b.waist}` : ''}${b.muscle ? ` · 근육 ${b.muscle}` : ''}</span>
        <button class="icon" data-act="rmBody" data-id="${b.id}" aria-label="삭제">✕</button></div>`).join('')}
    </form>
    ${photoCard()}
    <button class="big" data-act="goExercisesList">종목 관리 (메모, 부위, 휴식 시간)</button>
    <section class="card"><h3>내 덤벨</h3>
      <label>구성 <select data-change="dbPreset">${Object.keys(DB_PRESETS).map((k) => `<option ${k === preset ? 'selected' : ''}>${k}</option>`).join('')}${preset ? '' : '<option selected>직접 입력</option>'}</select></label>
      <label class="check"><input type="checkbox" data-change="dbHalf" ${half?.n ? 'checked' : ''}> 0.5kg 원판 있음 (한쪽 1장씩)</label>
      <div class="row2"><label>손잡이 kg <input type="number" inputmode="decimal" step="0.1" data-change="dbHandle" value="${db.handle}"></label>
        <label>잠금 장치 kg <input type="number" inputmode="decimal" step="0.1" data-change="dbLock" value="${db.lock ?? 0}"></label></div>
      <p class="muted small">덤벨 1개 기준, 두 개 똑같이 맞춰. 잠금 2.5kg는 추정값이라 저울로 재보면 정확해져 (잠금 2개 합).</p>
      <p class="muted small">덤벨 1개 ${opts[0].w}~${opts.at(-1).w}kg, ${opts.length}단계 · 원판 ${db.plates.map((p) => `${p.w}kg ${p.n}장`).join(', ')} (덤벨 1개 기준)</p>
    </section>
    ${'<button class="big ghost" data-act="goRoutines">장비·목표 바꾸고 루틴 다시 추천받기</button>'}
    <section class="card"><h3>설정</h3>
      <label>단위 <select data-change="setting" data-k="unit">${['kg', 'lb'].map((u) => `<option ${u === st.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      <label>덤벨 외 무게 +/- 단위 <input type="number" inputmode="decimal" step="0.25" data-change="setting" data-k="step" value="${st.step}"></label>
      <label>기본 휴식 시간(초, 0이면 끔) <input type="number" inputmode="numeric" data-change="setting" data-k="rest" value="${st.rest}"></label>
      ${st.equipment.includes('헬스장') ? `<label>바벨 봉 무게 <input type="number" inputmode="decimal" data-change="setting" data-k="bar" value="${st.bar}"></label>` : ''}
      <label>타이머 알림음 <select data-change="setting" data-k="beepVol">${Object.entries(BEEP_LEVELS).map(([k, [l]]) => `<option value="${k}" ${(st.beepVol ?? 'high') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <button class="ghost" data-act="beepTest">소리 들어보기</button>
      <label class="check"><input type="checkbox" data-change="setting" data-k="wakeLock" ${st.wakeLock ? 'checked' : ''}> 운동 중 화면 꺼짐 방지</label>
      <label>매일 운동 알림 (그 시간까지 안 했으면) <select data-change="remindHour">${[null, 7, 8, 12, 17, 18, 19, 20, 21, 22].map((h) => `<option value="${h ?? ''}" ${h === (st.remindHour ?? null) ? 'selected' : ''}>${h == null ? '끔' : `${h}시 이후`}</option>`).join('')}</select></label>
      ${st.remindHour != null ? `<p class="muted small">${remindNote[st.remindNote] ?? remindNote.ok}</p>` : ''}
      <p class="muted small">단위를 바꿔도 이미 적은 숫자는 변환되지 않아.</p>
    </section>
    ${syncCard()}
    <section class="card"><h3>백업</h3>
      <p class="small">데이터는 이 폰 안에만 저장돼. 폰 바꾸거나 브라우저 데이터 지우기 전에 백업해 둬.</p>
      ${syncOn() ? '<p class="muted small">자동 동기화가 켜져 있어서 기록은 GitHub에 계속 저장되고 있어. 파일 백업은 추가 보험.</p>' : ''}
      <p class="${!syncOn() && (days === null || days > 7) ? 'warn' : 'muted'} small">마지막 파일 백업: ${days === null ? '없음' : `${days}일 전`}</p>
      <button class="big primary" data-act="exportJSON">백업 파일 받기 (JSON)</button>
      <button class="big" data-act="exportCSV">엑셀용 내보내기 (CSV)</button>
      <label class="big filebtn">백업 파일 불러오기<input type="file" accept="application/json,.json" data-change="importFile" hidden></label>
    </section>`;
}

function syncCard() {
  if (!syncOn()) {
    return `<form class="card" data-submit="syncConnect"><h3>자동 동기화</h3>
      <p class="small">기록을 내 <b>비공개</b> GitHub 레포에 자동 저장해. 폰 바꿔도, 다른 기기에서도 그대로 이어져.</p>
      <input name="repo" value="PARABELLUM-9x19/workout-data" aria-label="레포 이름" autocomplete="off">
      <input name="token" type="password" placeholder="GitHub 토큰 (github_pat_...)" autocomplete="off" required aria-label="토큰">
      <p class="muted small">토큰은 이 폰에만 저장되고 백업 파일엔 안 들어가.</p>
      <button class="primary big">연결</button></form>`;
  }
  const at = syncStatus.at ? `${Math.max(0, Math.round((Date.now() - syncStatus.at) / 60000))}분 전` : '아직';
  return `<section class="card"><h3>자동 동기화</h3>
    <p class="small">${esc(store.state.settings.syncRepo)} · 마지막 동기화 ${at}</p>
    ${syncStatus.msg ? `<p class="warn small">${esc(syncStatus.msg)}</p>` : ''}
    <p class="muted small">식단 AI "바로 처리"는 Gemini 무료 등급이라 보낸 글·사진이 구글 모델 학습·검토에 쓰일 수 있어.</p>
    <div class="row2"><button data-act="syncNow">${syncStatus.busy ? '동기화 중…' : '지금 동기화'}</button><button class="ghost" data-act="syncOff">연결 해제</button></div></section>`;
}

function photoCard() {
  if (!ph.list) { loadPhotos(); return '<section class="card"><h3>눈바디</h3><p class="muted small">불러오는 중…</p></section>'; }
  const cmp = ph.sel.map((id) => ph.list.find((p) => p.id === id)).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
  return `<section class="card"><h3>눈바디</h3>
    <label class="big filebtn">사진 추가<input type="file" accept="image/*" data-change="addPhoto" hidden></label>
    ${ph.list.length ? `<p class="muted small">두 장 눌러서 비교 · ${syncOn() ? '사진도 비공개 레포에 같이 동기화돼' : '사진은 이 폰에만 있어 (자동 동기화 켜면 같이 저장돼)'}</p>
    <div class="photos">${ph.list.map((p) => `<figure class="${ph.sel.includes(p.id) ? 'sel' : ''}"><button class="icon" data-act="pickPhoto" data-id="${p.id}" style="padding:0;width:100%"><img src="${ph.urls[p.id]}" alt="${p.date}"></button><figcaption>${p.date}</figcaption></figure>`).join('')}</div>
    ${cmp.length === 2 ? `<div class="cmp">${cmp.map((p) => `<figure><img src="${ph.urls[p.id]}" alt=""><figcaption>${p.date}</figcaption></figure>`).join('')}</div>
      <button class="big danger" data-act="rmPhoto">선택한 사진 삭제</button>` : ph.sel.length === 1 ? '<button class="big danger" data-act="rmPhoto">선택한 사진 삭제</button>' : ''}` : '<p class="muted small">같은 자리·같은 조명에서 찍으면 비교하기 좋아.</p>'}
  </section>`;
}

export const meActions = {
  async syncConnect(_, f) {
    const repo = String(f.get('repo')).trim().replace(/^https:\/\/github.com\//, '').replace(/\/$/, '');
    toast('연결 확인 중…');
    try { await connect(repo, String(f.get('token')).trim()); } catch (e) { toast(`연결 실패: ${e.message}`); }
    render();
  },
  syncNow() { sync(true); },
  syncOff() { if (confirm('동기화 연결을 끊을까? 이 폰 기록은 그대로 남아.')) { disconnect(); render(); } },
  async addPhoto(_, el) {
    const file = el.files[0];
    if (!file) return;
    try {
      const blob = await resize(file);
      await putPhoto({ id: uid(), date: today(), blob });
      toast('사진 저장됨');
      scheduleSync();
    } catch (e) { toast(`사진 저장 실패: ${e.message}`); }
    el.value = '';
    loadPhotos();
  },
  pickPhoto({ id }) {
    ph.sel = ph.sel.includes(id) ? ph.sel.filter((x) => x !== id) : [...ph.sel, id].slice(-2);
    render();
  },
  async rmPhoto() {
    if (!confirm(`사진 ${ph.sel.length}장 지울까?`)) return;
    for (const id of ph.sel) { await delPhoto(id); URL.revokeObjectURL(ph.urls[id]); delete ph.urls[id]; }
    if (syncOn()) store.state.photoDeleted = [...(store.state.photoDeleted ?? []), ...ph.sel]; // 다른 기기·저장소에서도 지우게
    ph.sel = [];
    commit();
    loadPhotos();
  },
  goExercisesList() { go('#exercises'); },
  goRoutines() { go('#routines'); },
  dbPreset(_, el) {
    const db = store.state.settings.db;
    if (!DB_PRESETS[el.value]) return;
    const half = db.plates.find((p) => p.w === 0.5);
    db.plates = [...DB_PRESETS[el.value].map((p) => ({ ...p })), ...(half ? [half] : [])];
    commit();
  },
  dbHalf(_, el) {
    const db = store.state.settings.db;
    db.plates = db.plates.filter((p) => p.w !== 0.5);
    if (el.checked) db.plates.push({ w: 0.5, n: 2 });
    commit();
  },
  dbLock(_, el) { store.state.settings.db.lock = Math.max(0, Number(el.value) || 0); commit(); },
  dbHandle(_, el) { store.state.settings.db.handle = Math.max(0, Number(el.value) || 0); commit(); },
  addBody(_, f) {
    const num = (k) => (f.get(k) ? Number(f.get(k)) : undefined);
    if (!['weight', 'fat', 'waist', 'muscle'].some(num)) return toast('하나는 넣어줘');
    store.state.body = store.state.body.filter((b) => b.date !== f.get('date'));
    store.state.body.push({ id: uid(), date: f.get('date'), weight: num('weight'), fat: num('fat'), waist: num('waist'), muscle: num('muscle') });
    toast('저장됨');
    commit();
  },
  rmBody({ id }) { if (!confirm('이 몸 기록을 지울까?')) return; store.state.body = store.state.body.filter((b) => b.id !== id); commit(); },
  async remindHour(_, el) {
    const st = store.state.settings;
    st.remindHour = el.value === '' ? null : Number(el.value);
    if (isNative()) st.remindNote = st.remindHour == null ? undefined : (await askPermission()) === 'ok' ? 'app' : 'denied';
    else st.remindNote = st.remindHour == null ? (await disableRemind(), undefined) : await enableRemind();
    if (st.remindNote === 'denied' || st.remindNote === 'unsupported') st.remindHour = null;
    if (st.remindNote === 'denied') toast('알림 권한이 꺼져 있어. 폰 설정에서 켜줘');
    commit();
  },
  beepTest() { beep(); },
  setting({ k }, el) {
    const st = store.state.settings;
    st[k] = el.type === 'checkbox' ? el.checked : el.tagName === 'SELECT' ? el.value : Math.max(0, Number(el.value) || 0);
    commit();
  },
  exportJSON() {
    const s = store.state;
    s.lastBackup = new Date().toISOString();
    download(`workout-backup-${today()}.json`, toJSON(s), 'application/json');
    commit();
  },
  exportCSV() { download(`workout-sets-${today()}.csv`, '﻿' + toCSV(store.state), 'text/csv'); },
  async importFile(_, el) {
    const file = el.files[0];
    if (!file) return;
    try {
      const data = parseBackup(await file.text());
      if (confirm(`운동 ${data.workouts.length}개짜리 백업이야. 지금 데이터를 이걸로 바꿀까?`)) { store.state = data; commit(); toast('불러옴'); }
    } catch (e) { toast(`불러오기 실패: ${e.message}`); }
    el.value = '';
  },
};
