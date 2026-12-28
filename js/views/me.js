// 나 탭: 메뉴 행 목록 + 하위 화면(신체 기록, 눈바디, 덤벨, 설정, 알림, 동기화, 백업)
import { store, commit, render, esc, today, download, toast, foldOpen } from '../store.js';
import { syncOn, status as syncStatus, sync, connect, disconnect, scheduleSync } from '../sync.js';
import { allPhotos, putPhoto, delPhoto, resize } from '../photos.js';
import { weightTrend, trendText, dayStreak, monthSummary } from '../stats.js';
import { enableRemind, disableRemind } from '../remind.js';
import { beep, BEEP_LEVELS } from '../beep.js';
import { isNative, askPermission, APK_PAGE } from '../native.js';
import { connectHealth, pullHealth } from '../health.js';
import { EXTRA } from './bodycard.js';
import { parseFleek, fleekSessions, applySessions, mappedBest, rampFactor } from '../pasthist.js';

const EXTRA_LABEL = { chest: '가슴', arm: '팔', thigh: '허벅지', hip: '엉덩이', calf: '종아리' };

const ph = { list: null, urls: {}, sel: [] };
window.addEventListener('photos-changed', () => { if (ph.list) loadPhotos(); });
async function loadPhotos() {
  try { ph.list = await allPhotos(); } catch { ph.list = []; }
  ph.list.forEach((p) => { ph.urls[p.id] ??= URL.createObjectURL(p.blob); });
  render();
}
import { DB_PRESETS } from '../config.js';
import { shopLine } from '../shopping.js';
import { dumbbellOptions } from '../dumbbell.js';
import { uid } from '../db.js';
import { toJSON, parseBackup, toCSV } from '../backup.js';
import { geminiKeys, setGeminiKeys } from '../aiplan.js';

// 앱 버전: sw.js의 VERSION 한 곳에서 읽음. 지금 도는 서비스워커에 묻고, 없으면 sw.js 파일에서.
// 새 버전이 자리 잡으면(controllerchange) 다시 읽어 바로 바뀜.
let appVer = '';
async function loadVer() {
  const c = navigator.serviceWorker?.controller;
  let v = c ? await new Promise((ok) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = (e) => ok(e.data || '');
    c.postMessage('version', [ch.port2]);
    setTimeout(() => ok(''), 2000);
  }) : '';
  if (!v) v = (await fetch('sw.js').then((r) => r.text()).catch(() => '')).match(/const VERSION = '(v\d+)'/)?.[1] ?? '';
  appVer = v;
  document.querySelectorAll('.app-version').forEach((el) => { el.textContent = `핏로그 ${v}`; });
}
if (typeof navigator !== 'undefined') {
  loadVer();
  navigator.serviceWorker?.addEventListener('controllerchange', loadVer);
}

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

// 첫 화면은 한 줄 요약 행만. 누르면 #me/<키> 하위 화면 (해시라 폰 뒤로가기 = 나 탭으로)
const ICON = {
  history: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  coach: '<path d="M4 5h16v11H9l-5 4z"/><path d="M9 10h.01M12 10h.01M15 10h.01"/>',
  routines: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  exercises: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  body: '<path d="M5 20h14l-1.5-11h-11z"/><circle cx="12" cy="6" r="2.5"/><path d="M12 13l2-2"/>',
  photo: '<rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.5"/><path d="M8.5 6l1.5-2.5h4L15.5 6"/>',
  db: '<path d="M3 12h18"/><rect x="5" y="7" width="3" height="10" rx="1"/><rect x="16" y="7" width="3" height="10" rx="1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  fridge: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M6 10h12M9 6v2M9 13v3"/>',
  shop: '<path d="M3 4h2.5l2.2 11h10.6l2-8H6.6"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>',
  recipes: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M8 8h7M8 12h7"/>',
  alarm: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.5-4.5M4 13a8 8 0 0 0 14.5 4.5"/><path d="M5 3v4h4M19 21v-4h-4"/>',
  past: '<path d="M12 7v5l3 2"/><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6M3.5 4v4h4"/>',
  backup: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4 18v2h16v-2"/>',
};
const row = (href, ic, title, sub, cls = '') => `<a class="lrow" href="${href}"><span class="ic gray"><svg viewBox="0 0 24 24">${ICON[ic]}</svg></span><span class="tx">${title}<small class="${cls}">${sub}</small></span><span class="end">›</span></a>`;

const PAGES = { body: ['신체 기록', bodyPage], photo: ['눈바디', photoPage], db: ['내 덤벨', dbPage], settings: ['운동 설정', settingsPage], fridge: ['식재료 설정', fridgePage], alarm: ['알림·소리', alarmPage], sync: ['자동 동기화', () => syncCard() + geminiCard()], backup: ['백업', backupPage], past: ['과거 기록', pastPage] };

// 하위 화면 뒤로: 나·운동 탭에서 들어왔으면 history.back (폰 뒤로가기와 같은 흐름), 바로 열었으면 나 탭으로 바꿔치기
let fromMe = false;
let fromPantry = false;
window.addEventListener('hashchange', (e) => { const o = new URL(e.oldURL).hash; fromMe = o === '#me' || o === '#today' || o === ''; fromPantry = o === '#pantry'; });

export function meView(sub) {
  const page = PAGES[sub];
  if (page) {
    return `<div class="subhead"><button class="icon" data-act="meBack" aria-label="뒤로"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1 class="hello">${page[0]}</h1></div>${page[1]()}`;
  }
  const s = store.state;
  const st = s.settings;
  const last = s.body.filter((b) => b.weight).sort((a, b) => b.date.localeCompare(a.date))[0];
  const h = st.height / 100;
  const bodySub = last ? `${last.weight}kg${h ? ` · BMI ${(last.weight / (h * h)).toFixed(1)}` : ''}${last.fat ? ` · 체지방 ${last.fat}%` : ''} · ${last.date.slice(5).replace('-', '/')}` : '체중·체지방·허리 적기';
  if (!ph.list) loadPhotos();
  const days = s.lastBackup ? Math.floor((Date.now() - new Date(s.lastBackup)) / 864e5) : null;
  const opts = dumbbellOptions(st.db);
  const at = syncStatus.at ? `${Math.max(0, Math.round((Date.now() - syncStatus.at) / 60000))}분 전` : '';
  const battery = isNative() && !st.batteryTipDone ? `<section class="card tip"><div class="row"><b>알림이 안 올 수 있어요</b><button class="icon" data-act="batteryTipClose" aria-label="닫기">✕</button></div><p class="small">휴식·운동 알림이 안 올 수 있어요. 휴대폰 설정 &gt; 앱 &gt; 핏로그 &gt; 배터리 &gt; 제한 없음으로 바꿔줘</p></section>` : '';
  const sum = `<div class="me-sum"><div><b>${dayStreak(s)}<small>일</small></b><span>연속 운동</span></div><div><b>${monthSummary(s).days}<small>일</small></b><span>이번 달</span></div><div><b>${last ? last.weight : '-'}<small>kg</small></b><span>체중</span></div></div>`;
  const alert = syncStatus.msg ? `<a class="alert" href="#me/sync">동기화 오류가 있어. 눌러서 확인</a>` : !syncOn() && (days === null || days > 7) ? `<a class="alert" href="#me/backup">백업한 지 오래됐어. 눌러서 백업</a>` : '';
  return `<h1 class="hello">나 <span class="app-version">핏로그 ${appVer}</span></h1>
    ${battery}
    ${sum}
    ${alert}
    <div class="group">${row('#history', 'history', '기록', '지난 운동, 달력')}${row('#stats', 'stats', '통계', '세트, 신기록, 주간 리포트')}${row('#exercises', 'exercises', '종목 관리', '메모, 부위, 휴식 시간')}${row('#me/body', 'body', '신체 기록', esc(bodySub))}${row('#pantry', 'fridge', '식재료', `재료 ${s.pantry?.length ?? 0}개 · 기한 ${st.soonDays ?? 3}일 전부터 표시`)}</div>
    <details class="card more" data-fold="meMore" ${foldOpen.has('meMore') ? 'open' : ''}><summary>더보기</summary><div class="group">${row('#coach', 'coach', 'AI 코치', '물어보기, 메모 반영')}${row('#me/photo', 'photo', '눈바디', ph.list?.length ? `사진 ${ph.list.length}장` : '사진 찍어 비교')}${row('#recipes', 'recipes', '레시피북', `저장한 레시피 ${s.recipes?.length ?? 0}개`)}${row('#shop/list', 'shop', '장보기', esc(shopLine(s.shop)))}${row('#me/db', 'db', '내 덤벨', `1개 ${opts[0].w}~${opts.at(-1).w}kg · ${opts.length}단계`)}${row('#me/settings', 'settings', '운동 설정', `${st.unit} · 휴식 ${st.rest ? `${st.rest}초` : '끔'}${st.wakeLock ? ' · 화면 켜둠' : ''}`)}${row('#me/alarm', 'alarm', '알림·소리', `알림음 ${BEEP_LEVELS[st.beepVol ?? 'high']?.[0] ?? ''} · 매일 알림 ${st.remindHour == null ? '끔' : `${st.remindHour}시`}`)}${row('#me/sync', 'sync', '자동 동기화', syncOn() ? `연결됨${at ? ` · ${at}` : ''}${syncStatus.msg ? ' · 오류' : ''}` : '꺼짐', syncStatus.msg ? 'warn' : '')}${row('#me/past', 'past', '과거 기록', store.state.pastHist ? `${store.state.pastHist.from.slice(0, 7)}~${store.state.pastHist.to.slice(0, 7)} · ${store.state.pastHist.days}일치` : 'Fleek 기록 불러와 무게·루틴 추천에 쓰기')}${row('#me/backup', 'backup', '백업', `마지막 파일 백업 ${days === null ? '없음' : `${days}일 전`}`, !syncOn() && (days === null || days > 7) ? 'warn' : '')}${row('#routines', 'routines', '고급 설정', '루틴 편집, 장비·목표 바꿔 다시 추천')}</div></details>
    <p class="credit">종목 근육 그림: <a href="https://github.com/everkinetic/data" target="_blank" rel="noopener">Everkinetic</a> (CC BY-SA 4.0) · 근육 지도: react-body-highlighter (MIT)</p>`;
}

function bodyPage() {
  const s = store.state;
  const st = s.settings;
  const body = s.body.slice().sort((a, b) => b.date.localeCompare(a.date));
  return `<form class="card" data-submit="addBody">
      <input type="date" name="date" value="${today()}" aria-label="날짜">
      <div class="row2"><input name="weight" inputmode="decimal" placeholder="체중 kg">
        <input name="fat" inputmode="decimal" placeholder="체지방 %"></div>
      <div class="row2"><input name="waist" inputmode="decimal" placeholder="허리 cm">
        <input name="muscle" inputmode="decimal" placeholder="골격근량 kg"></div>
      <details ${body.some((b) => EXTRA.some((k) => b[k] != null)) ? 'open' : ''}><summary class="small muted">부위 치수 cm (가슴·팔·허벅지·엉덩이·종아리)</summary>
        <div class="row2">${EXTRA.map((k) => `<input name="${k}" inputmode="decimal" placeholder="${EXTRA_LABEL[k]} cm" aria-label="${EXTRA_LABEL[k]} cm">`).join('')}</div></details>
      <button class="primary big">저장</button>
      <label>키 cm <input type="number" inputmode="decimal" data-change="setting" data-k="height" value="${st.height || ''}" placeholder="한 번만 입력"></label>
      ${bodyGuide(st, body.find((b) => b.weight))}
      ${(() => { const t = weightTrend(s.body, st.goal); return t ? `<p class="small ${t.verdict === 'ok' ? '' : 'warn'}">${esc(trendText(t, st.goal))}</p>` : ''; })()}
      ${body.slice(0, 5).map((b) => `<div class="row small"><span>${b.date}</span><span>${b.weight ?? '-'}kg${b.fat ? ` · ${b.fat}%` : ''}${b.waist ? ` · 허리 ${b.waist}` : ''}${b.muscle ? ` · 근육 ${b.muscle}` : ''}${EXTRA.filter((k) => b[k] != null).map((k) => ` · ${EXTRA_LABEL[k]} ${b[k]}`).join('')}</span>
        <button class="icon" data-act="rmBody" data-id="${b.id}" aria-label="삭제">✕</button></div>`).join('')}
    </form>`;
}

function dbPage() {
  const db = store.state.settings.db;
  const opts = dumbbellOptions(db);
  const half = db.plates.find((p) => p.w === 0.5);
  const preset = Object.entries(DB_PRESETS).find(([, ps]) => ps.every((x) => db.plates.some((p) => p.w === x.w && p.n === x.n)))?.[0] ?? '';
  return `<section class="card">
      <label>구성 <select data-change="dbPreset">${Object.keys(DB_PRESETS).map((k) => `<option ${k === preset ? 'selected' : ''}>${k}</option>`).join('')}${preset ? '' : '<option selected>직접 입력</option>'}</select></label>
      <label class="check"><input type="checkbox" data-change="dbHalf" ${half?.n ? 'checked' : ''}> 0.5kg 원판 있음 (한쪽 1장씩)</label>
      <div class="row2"><label>손잡이 kg <input type="number" inputmode="decimal" step="0.1" data-change="dbHandle" value="${db.handle}"></label>
        <label>잠금 장치 kg <input type="number" inputmode="decimal" step="0.1" data-change="dbLock" value="${db.lock ?? 0}"></label></div>
      <p class="muted small">덤벨 1개 기준, 두 개 똑같이 맞춰. 잠금 2.5kg는 추정값이라 저울로 재보면 정확해져 (잠금 2개 합).</p>
      <p class="muted small">덤벨 1개 ${opts[0].w}~${opts.at(-1).w}kg, ${opts.length}단계 · 원판 ${db.plates.map((p) => `${p.w}kg ${p.n}장`).join(', ')} (덤벨 1개 기준)</p>
    </section>`;
}

function settingsPage() {
  const st = store.state.settings;
  return `<section class="card">
      <label>단위 <select data-change="setting" data-k="unit">${['kg', 'lb'].map((u) => `<option ${u === st.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      <label>덤벨 외 무게 +/- 단위 <input type="number" inputmode="decimal" step="0.25" data-change="setting" data-k="step" value="${st.step}"></label>
      <label>기본 휴식 시간(초, 0이면 끔) <input type="number" inputmode="numeric" data-change="setting" data-k="rest" value="${st.rest}"></label>
      ${st.equipment.includes('헬스장') ? `<label>바벨 봉 무게 <input type="number" inputmode="decimal" data-change="setting" data-k="bar" value="${st.bar}"></label>` : ''}
      <label class="check"><input type="checkbox" data-change="setting" data-k="wakeLock" ${st.wakeLock ? 'checked' : ''}> 운동 중 화면 꺼짐 방지</label>
      <label class="check"><input type="checkbox" data-change="setting" data-k="halves" ${st.halves ? 'checked' : ''}> 아침·저녁 나눠 하기 (오후 3시 전에 시작하면 앞 절반만, 남은 건 저녁에. 오후에 시작하면 몰아서)</label>
      <label class="check"><input type="checkbox" data-change="setting" data-k="warmSets" ${st.warmSets !== false ? 'checked' : ''}> 종목별 웜업 세트 추천 (같은 부위 먼저 했으면 생략)</label>
      <p class="muted small">단위를 바꿔도 이미 적은 숫자는 변환되지 않아.</p>
    </section>`;
}

function fridgePage() {
  const st = store.state.settings;
  return `<section class="card">
      <label>기한 임박 기준 (며칠 안 남으면 주황으로 표시) <select data-change="setting" data-k="soonDays">${[2, 3, 5, 7].map((n) => `<option value="${n}" ${n === (st.soonDays ?? 3) ? 'selected' : ''}>${n}일</option>`).join('')}</select></label>
      <p class="muted small">식재료 칸 색·요약, 재료로 만들기 추천에서 급한 재료 고를 때 써.</p>
      <a class="ghost big" href="#recipes">레시피북 열기</a>
    </section>`;
}

function alarmPage() {
  const st = store.state.settings;
  return `<section class="card">
      <label>타이머 알림음 <select data-change="setting" data-k="beepVol">${Object.entries(BEEP_LEVELS).map(([k, [l]]) => `<option value="${k}" ${(st.beepVol ?? 'high') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <button class="ghost" data-act="beepTest">소리 들어보기</button>
      <label class="check"><input type="checkbox" data-change="setting" data-k="voice" ${st.voice !== false ? 'checked' : ''}> 음성 안내 (세트 기록·휴식 끝을 말로)</label>
      <label class="check"><input type="checkbox" data-change="setting" data-k="nudge" ${st.nudge !== false ? 'checked' : ''}> 밤 단백질·일요일 다음 주 계획 알림 (앱)</label>
      ${isNative() ? `<label class="check"><input type="checkbox" data-change="healthOn" ${st.health ? 'checked' : ''}> 헬스 커넥트 (체중·수면·걸음 자동, 잠 모자라면 컨디션 피곤)</label>${st.healthNote ? `<p class="muted small">${st.healthNote}</p>` : ''}` : ''}
      <label>매일 운동 알림 (그 시간까지 안 했으면) <select data-change="remindHour">${[null, 7, 8, 12, 17, 18, 19, 20, 21, 22].map((h) => `<option value="${h ?? ''}" ${h === (st.remindHour ?? null) ? 'selected' : ''}>${h == null ? '끔' : `${h}시 이후`}</option>`).join('')}</select></label>
      ${st.remindHour != null ? `<p class="muted small">${remindNote[st.remindNote] ?? remindNote.ok}</p>` : ''}
      ${isNative() ? '' : `<a class="ghost" href="${APK_PAGE}" target="_blank" rel="noopener">안드로이드 앱(APK) 받기 · 알림이 더 정확해져</a>`}
    </section>`;
}

function backupPage() {
  const s = store.state;
  const days = s.lastBackup ? Math.floor((Date.now() - new Date(s.lastBackup)) / 864e5) : null;
  return `<section class="card">
      <p class="small">데이터는 이 폰 안에만 저장돼. 폰 바꾸거나 브라우저 데이터 지우기 전에 백업해 둬.</p>
      ${syncOn() ? '<p class="muted small">자동 동기화가 켜져 있어서 기록은 GitHub에 계속 저장되고 있어. 파일 백업은 추가 보험.</p>' : ''}
      <p class="${!syncOn() && (days === null || days > 7) ? 'warn' : 'muted'} small">마지막 파일 백업: ${days === null ? '없음' : `${days}일 전`}</p>
      <button class="big primary" data-act="exportJSON">백업 파일 받기 (JSON)</button>
      <button class="big" data-act="exportCSV">엑셀용 내보내기 (CSV)</button>
      <label class="big filebtn">백업 파일 불러오기<input type="file" accept="application/json,.json" data-change="importFile" hidden></label>
    </section>`;
}

function pastPage() {
  const h = store.state.pastHist;
  if (!h) {
    return `<section class="card">
      <p class="small">Fleek에서 내보낸 CSV를 고르면 이 폰에서 종목별 최고 기록만 뽑아 저장해. 원본 세트는 안 남기고, 시작 무게 추천과 루틴 만들기에 써.</p>
      <label class="big filebtn primary">CSV 파일 고르기<input type="file" accept=".csv,text/csv" data-change="importPast" hidden></label>
    </section>`;
  }
  const best = Object.entries(mappedBest(h)).sort((a, b) => b[1].w - a[1].w);
  const f = rampFactor(store.state);
  return `<section class="card">
      <p class="small">${h.from}~${h.to} · 운동한 ${h.days}일. 지금은 과거 덤벨 환산 무게의 <b>${Math.round(f * 100)}%</b>에서 시작해, 앱에서 운동한 주마다 올라가 (최대 90%). 앱에 기록이 있는 종목은 그 기록이 먼저야.</p>
      <label class="big filebtn">다른 CSV로 바꾸기<input type="file" accept=".csv,text/csv" data-change="importPast" hidden></label>
      <button class="big" data-act="clearPast">과거 기록 지우기</button>
    </section>
    <div class="group">${best.map(([n, m]) => `<div class="lrow"><span class="tx">${esc(n)}<small>${esc(m.from)} 1RM ${Math.round(m.e1)}kg${m.est ? ' · 덤벨 환산 추정' : ''} · 시작 추천 ${Math.max(2, Math.round(m.w * f * 2) / 2)}kg</small></span><span class="end"><b>${m.w}kg</b></span></div>`).join('')}</div>`;
}

function syncCard() {
  if (!syncOn()) {
    return `<form class="card" data-submit="syncConnect">
      <p class="small">기록을 내 <b>비공개</b> GitHub 레포에 자동 저장해. 폰 바꿔도, 다른 기기에서도 그대로 이어져.</p>
      <input name="repo" value="PARABELLUM-9x19/workout-data" aria-label="레포 이름" autocomplete="off">
      <input name="token" type="password" placeholder="GitHub 토큰 (github_pat_...)" autocomplete="off" required aria-label="토큰">
      <p class="muted small">토큰은 이 폰에만 저장되고 백업 파일엔 안 들어가.</p>
      <button class="primary big">연결</button></form>`;
  }
  const at = syncStatus.at ? `${Math.max(0, Math.round((Date.now() - syncStatus.at) / 60000))}분 전` : '아직';
  return `<section class="card">
    <p class="small">${esc(store.state.settings.syncRepo)} · 마지막 동기화 ${at}</p>
    ${syncStatus.msg ? `<p class="warn small">${esc(syncStatus.msg)}</p>` : ''}
    <p class="muted small">식단 AI "바로 처리"는 Gemini 무료 등급이라 보낸 글·사진이 구글 모델 학습·검토에 쓰일 수 있어.</p>
    <div class="row2"><button data-act="syncNow">${syncStatus.busy ? '동기화 중…' : '지금 동기화'}</button><button class="ghost" data-act="syncOff">연결 해제</button></div></section>`;
}

// 제미나이 키: 운동 끝낼 때 다음날 운동을 바로 짜는 데 씀. 이 폰 localStorage에만 (동기화·백업 안 됨)
function geminiCard() {
  const n = geminiKeys().length;
  return `<form class="card" data-submit="geminiSave">
    <p class="small"><b>제미나이로 내일 운동 짜기</b> ${n ? `<span class="muted">키 ${n}개 저장됨</span>` : ''}</p>
    <p class="muted small">운동 끝내면 최근 4주 기록·메모를 보고 종목별 무게·횟수·세트와 이유를 정해줘. 1번 키가 막히면 2번, 3번 순서. 다 실패하면 앱 규칙대로.</p>
    ${[1, 2, 3].map((i) => `<input name="k${i}" type="password" placeholder="${n >= i ? `키 ${i} (저장됨, 바꿀 때만 입력)` : `Gemini API 키 ${i}`}" autocomplete="off" aria-label="제미나이 키 ${i}">`).join('')}
    <p class="muted small">키는 이 폰에만 저장되고 백업·동기화엔 안 들어가. 무료 등급이면 보낸 기록이 구글 학습·검토에 쓰일 수 있어.</p>
    <div class="row2"><button class="primary">저장</button>${n ? '<button type="button" class="ghost" data-act="geminiClear">키 지우기</button>' : ''}</div></form>`;
}

function photoPage() {
  if (!ph.list) { loadPhotos(); return '<section class="card"><p class="muted small">불러오는 중…</p></section>'; }
  const cmp = ph.sel.map((id) => ph.list.find((p) => p.id === id)).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
  return `<section class="card">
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
  geminiSave(_, f) {
    const old = geminiKeys();
    const ks = [1, 2, 3].map((i, j) => String(f.get(`k${i}`) ?? '').trim() || old[j] || '');
    setGeminiKeys(ks);
    toast(`제미나이 키 ${geminiKeys().length}개 저장`);
    render();
  },
  geminiClear() { if (confirm('제미나이 키를 이 폰에서 지울까?')) { setGeminiKeys([]); render(); } },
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
  meBack() { if (fromMe || (fromPantry && location.hash === '#me/fridge')) history.back(); else location.replace('#me'); },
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
    const keys = ['weight', 'fat', 'waist', 'muscle', ...EXTRA];
    if (!keys.some(num)) return toast('하나는 넣어줘');
    // 같은 날 기록이 있으면 합침 (비워둔 칸은 예전 값 유지, 허리는 waist 한 곳에만)
    const old = store.state.body.find((b) => b.date === f.get('date'));
    store.state.body = store.state.body.filter((b) => b !== old);
    const rec = { id: old?.id ?? uid(), date: f.get('date') };
    for (const k of keys) rec[k] = num(k) ?? old?.[k];
    store.state.body.push(rec);
    toast('저장됨');
    commit();
  },
  batteryTipClose() { store.state.settings.batteryTipDone = true; commit(); },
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
  async healthOn(_, el) {
    const st = store.state.settings;
    if (!el.checked) { st.health = false; st.healthNote = undefined; return commit(); }
    const r = await connectHealth();
    st.health = r === 'ok';
    st.healthNote = r === 'ok' ? undefined : r === 'missing' ? '헬스 커넥트 앱이 없어. 플레이스토어에서 "Health Connect" 깔고 다시 켜줘.' : '권한을 못 받았어. 다시 켜서 허용해줘.';
    if (r === 'ok') await pullHealth(store.state, new Date(), true);
    commit();
  },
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
  async importPast(_, el) {
    const file = el.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      store.state.pastHist = parseFleek(text);
      const n = applySessions(store.state, fleekSessions(text), uid);
      commit(); toast(`과거 기록 반영함 · 운동 ${n}일 기록 탭에 추가`);
    } catch (e) { toast(`불러오기 실패: ${e.message}`); }
    el.value = '';
  },
  clearPast() { if (!confirm('과거 기록 요약을 지울까?')) return; delete store.state.pastHist; commit(); },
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
