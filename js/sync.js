// 비공개 GitHub 레포에 기록 자동 동기화 (backup.json 한 파일)
// 토큰은 이 기기 localStorage에만 (백업 파일에도 안 들어감)
import { geminiKeys } from './aiplan.js';
import { DIRECT, solveDirect } from './fastai.js';
import { store, render, toast, refresh, today } from './store.js';
import { save } from './db.js';
import { check } from './single.js';
import { toJSON, parseBackup } from './backup.js';
import { mergeStates } from './merge.js';
import { applyNote } from './nutrition.js';
import { addImported, hasContent } from './share.js';
import { allPhotos, putPhoto, delPhoto } from './photos.js';
import { cardioWorkout, latestWeight } from './cardio.js';
import { explain, NET_MSG } from './syncerr.js';
import { noteRequests, applyNoteReply } from './notes.js';
import { qtyRequests, applyQty, qtyRetry } from './qtyfill.js';

const TOKEN = 'workout-app/ghtoken';
const META = 'workout-app/sync'; // { lastSync, sha }
const BASE = 'workout-app/sync-base'; // 마지막으로 저장소와 맞춘 기록 (합칠 때 기준)
const FILE = 'backup.json';
export const status = { busy: false, msg: '', at: null };

export const token = () => localStorage.getItem(TOKEN);
const repo = () => store.state.settings.syncRepo;
export const syncOn = () => !!(token() && repo());
const meta = () => JSON.parse(localStorage.getItem(META) || '{}');
const setMeta = (m) => localStorage.setItem(META, JSON.stringify(m));

const enc = (s) => {
  const b = new TextEncoder().encode(s); let out = '';
  for (let i = 0; i < b.length; i += 0x8000) out += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(out);
};
const dec = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

async function gh(path, opt = {}, tk = token(), accept = 'application/vnd.github+json') {
  let r;
  try {
    r = await fetch(`https://api.github.com/${path}`, {
      ...opt, cache: 'no-store',
      headers: { Authorization: `Bearer ${tk}`, Accept: accept, 'X-GitHub-Api-Version': '2022-11-28', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) },
    });
  } catch { throw new Error(NET_MSG); }
  const write = opt.method === 'PUT';
  if (r.status === 404 && !write) return null;
  if (!r.ok) throw new Error(explain(r.status, r.headers.get('x-ratelimit-remaining') === '0', write));
  return accept.endsWith('raw') ? r.text() : r.json();
}

async function getRemote() {
  const f = await gh(`repos/${repo()}/contents/${FILE}`);
  if (!f) return null;
  const text = f.content ? dec(f.content) : await gh(`repos/${repo()}/contents/${FILE}`, {}, token(), 'application/vnd.github.raw'); // 1MB 넘으면 raw로
  return { sha: f.sha, text };
}

async function push(sha) {
  if (!check()) return; // 기다리는 사이 다른 창이 주인이 됨
  const s = store.state;
  const at = s.savedAt;
  const text = toJSON(s);
  const r = await gh(`repos/${repo()}/contents/${FILE}`, { method: 'PUT', body: JSON.stringify({ message: `기록 동기화 ${new Date().toLocaleString('ko-KR')}`, content: enc(text), ...(sha ? { sha } : {}) }) });
  setMeta({ lastSync: at, sha: r.content.sha });
  setBase(text);
}

const setBase = (text) => { try { localStorage.setItem(BASE, text); } catch { localStorage.removeItem(BASE); } }; // 용량 넘치면 기준 없이 합침(합집합)
const getBase = () => { try { const t = localStorage.getItem(BASE); return t ? parseBackup(t) : null; } catch { return null; } };

function take(remote) {
  store.state = parseBackup(remote.text);
  save(store.state);
  setMeta({ lastSync: store.state.savedAt, sha: remote.sha });
  setBase(remote.text);
}

// 양쪽 비교: 원격만 바뀜 → 받기, 폰만 바뀜 → 올리기, 둘 다 → 물어보기
export async function sync(manual = false) {
  if (!syncOn() || status.busy) return;
  if (!navigator.onLine) { if (manual) toast(NET_MSG); return; }
  if (!check()) { if (manual) toast('다른 창에서 앱이 열려 있어. 그 창에서 해줘'); return; }
  status.busy = true;
  try {
    if (refresh()) render(); // 다른 창이 더 최신을 저장했으면 그걸로 (오래된 기록으로 덮어쓰지 않게)
    const m = meta();
    const remote = await getRemote();
    const dirty = !m.lastSync || (store.state.savedAt || '') > m.lastSync;
    const remoteNew = remote && remote.sha !== m.sha;
    const blank = !store.state.workouts.length && !store.state.body.length; // 새로 깐 앱: 저장소 걸 그대로 받음
    if (remoteNew && (!dirty || (!m.sha && blank))) take(remote);
    else if (remoteNew && dirty) {
      // 양쪽 다 바뀜: 항목별로 합쳐서 올림 (처음 연결이면 기준 없이 둘 다 살림)
      store.state = mergeStates(m.sha ? getBase() : null, store.state, parseBackup(remote.text));
      save(store.state);
      await push(remote.sha);
      if (manual) toast('양쪽 기록을 합쳤어');
    } else if (dirty || !remote) await push(remote?.sha);
    await syncPhotos();
    await syncAi();
    Object.assign(status, { msg: '', at: new Date() });
    if (manual) toast('동기화 완료');
  } catch (e) {
    status.msg = e.message;
    if (manual) toast(`동기화 실패: ${e.message}`);
  } finally { status.busy = false; }
  render();
}

// 눈바디 사진: 레포 photos/<날짜>_<id>.jpg 로 한 장씩. 지운 사진은 기록(photoDeleted)에 남겨서 다른 기기에서도 지움
const blobB64 = async (blob) => { const b = new Uint8Array(await blob.arrayBuffer()); let out = ''; for (let i = 0; i < b.length; i += 0x8000) out += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(out); };
const b64Blob = (b64) => new Blob([Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
async function syncPhotos() {
  const gone = new Set(store.state.photoDeleted ?? []);
  const remote = ((await gh(`repos/${repo()}/contents/photos`)) ?? []).filter((f) => /^\d{4}-\d\d-\d\d_[\w-]+\.jpg$/.test(f.name))
    .map((f) => ({ ...f, date: f.name.slice(0, 10), id: f.name.slice(11, -4) }));
  const local = await allPhotos();
  const remoteIds = new Set(remote.map((f) => f.id)), localIds = new Set(local.map((p) => p.id));
  let changed = false;
  for (const p of local) {
    if (gone.has(p.id)) { await delPhoto(p.id); changed = true; continue; }
    if (!remoteIds.has(p.id)) await gh(`repos/${repo()}/contents/photos/${p.date}_${p.id}.jpg`, { method: 'PUT', body: JSON.stringify({ message: `눈바디 ${p.date}`, content: await blobB64(p.blob) }) });
  }
  for (const f of remote) {
    if (gone.has(f.id)) { await gh(`repos/${repo()}/contents/photos/${f.name}`, { method: 'DELETE', body: JSON.stringify({ message: '눈바디 삭제', sha: f.sha }) }); continue; }
    if (!localIds.has(f.id)) {
      const x = await gh(`repos/${repo()}/contents/photos/${f.name}`);
      if (x?.content) { await putPhoto({ id: f.id, date: f.date, blob: b64Blob(x.content) }); changed = true; }
    }
  }
  if (changed) window.dispatchEvent(new Event('photos-changed'));
}

// AI 요청(사진 분석·레시피): 앱은 requests/<id>.json(+사진 .jpg)을 올리고, 예약된 Claude 세션이 responses/<id>.json을 올림
// 형식: docs/ai-requests.md
export async function sendAiRequest(req, photo) {
  if (!syncOn()) throw new Error('나 탭에서 자동 동기화를 먼저 연결해줘');
  // 사진이 여러 장이면(레시피 스크린샷) 첫 장은 <id>.jpg, 나머지는 <id>-2.jpg …
  for (const [i, b] of [photo].flat().filter(Boolean).entries()) await gh(`repos/${repo()}/contents/requests/${req.id}${i ? `-${i + 1}` : ''}.jpg`, { method: 'PUT', body: JSON.stringify({ message: `요청 사진 ${req.id}`, content: await blobB64(b) }) });
  const { status, result, ...body } = req;
  await gh(`repos/${repo()}/contents/requests/${req.id}.json`, { method: 'PUT', body: JSON.stringify({ message: `요청 ${req.type} ${req.id}`, content: enc(JSON.stringify(body, null, 2)) }) });
  if (DIRECT.includes(req.type) && geminiKeys().length) answerDirect(body, [photo].flat().filter(Boolean)); // 기다리지 않음
}
// 폰에서 제미나이를 바로 불러 responses/를 먼저 올림. 실패하면 아무것도 안 함 → 데이터 레포 워크플로가 처리
async function answerDirect(req, photos) {
  try {
    const images = await Promise.all(photos.map(async (b) => ({ mime: 'image/jpeg', data: await blobB64(b) })));
    const res = await solveDirect(req, images);
    await gh(`repos/${repo()}/contents/responses/${req.id}.json`, { method: 'PUT', body: JSON.stringify({ message: `response ${req.id} (폰)`, content: enc(JSON.stringify(res, null, 2)) }) });
    await sync();
  } catch (e) { console.warn('바로 처리 실패, 서버가 처리', e); } // 워크플로가 먼저 올렸으면(422) 그것도 여기로
}
// 연결 전·오프라인에 쌓인 요청(공유한 링크 등) 올리기. 다른 기기가 이미 올렸으면(422) 보낸 걸로
async function sendQueued() {
  let n = 0;
  // 제미나이 처리 중(gemini)인데 5분 넘게 안 끝난 건(앱을 닫았거나 끊김) 예전처럼 예약 처리로 보냄
  const stuck = (x) => x.status === 'gemini' && Date.now() - new Date(x.createdAt) > 5 * 6e4;
  for (const r of (store.state.aiReqs ?? []).filter((x) => x.status === 'queued' || stuck(x)).slice(0, 20)) {
    try { await sendAiRequest(r); } catch (e) { if (!/422/.test(e.message)) throw e; }
    r.status = 'sent'; n++;
  }
  if (n) save(store.state);
}
async function dropReqPhoto(id) {
  try {
    const f = await gh(`repos/${repo()}/contents/requests/${id}.jpg`);
    if (f?.sha) await gh(`repos/${repo()}/contents/requests/${id}.jpg`, { method: 'DELETE', body: JSON.stringify({ message: `캡처 삭제 ${id}`, sha: f.sha }) });
  } catch (e) { console.warn('캡처 삭제 실패', e); }
}
async function syncAi() {
  const asks = [...noteRequests(store.state), ...qtyRequests(store.state)]; // 종목 메모 질문·양 없는 레시피 → AI 요청
  if (asks.length) { (store.state.aiReqs ??= []).push(...asks); save(store.state); }
  await sendQueued();
  const waiting = (store.state.aiReqs ?? []).filter((r) => r.status === 'sent');
  if (!waiting.length) return;
  const files = new Set(((await gh(`repos/${repo()}/contents/responses`)) ?? []).map((f) => f.name));
  let got = 0;
  for (const r of waiting) {
    if (!files.has(`${r.id}.json`)) continue;
    const f = await gh(`repos/${repo()}/contents/responses/${r.id}.json`);
    try { r.result = JSON.parse(dec(f.content)); r.status = 'done'; got++; } catch { r.status = 'error'; if (r.type === 'recipe_qty') qtyRetry(store.state, r.id); continue; }
    if (r.type === 'recipe_qty') { applyQty(store.state, r.id, r.result); continue; }
    // 새 항목 id는 요청 id에서 만듦: 두 기기(창)가 같은 결과를 각자 반영해도 합칠 때 하나로 겹침
    let n = 0; const rid = () => `${r.id}-${n++}`;
    if (r.type === 'note') r.done = applyNote(store.state, r.result, rid, r.slot ? { slot: r.slot, date: r.date } : {}, r.date); // 말로 적은 건 바로 반영 (화면에서 되돌리기 가능)
    const gem = store.state.settings.aiPlan; // 같은 날 제미나이가 짠 게 있으면 그걸 우선
    if (r.type === 'plan' && r.for >= today() && !(gem?.date === r.for && String(gem.by).startsWith('gemini'))) store.state.settings.aiPlan = { ...r.result, date: r.for }; // 다음날 운동 손질: 그날만 씀 (지난 날 계획이 늦게 와도 지금 계획 안 덮음)
    if (r.type === 'ex_note') applyNoteReply(store.state, r); // 메모 아래 답변
    if (r.type === 'import') r.added = addImported(store.state, r.result, rid); // 가져온 레시피는 바로 레시피북에
    if (r.type === 'cardio_capture') {
      const wo = cardioWorkout(r, r.result, latestWeight(store.state), rid());
      if (wo) { store.state.workouts.push(wo); r.woId = wo.id; }
      await dropReqPhoto(r.id); // 캡처엔 위치(지도)가 있을 수 있어서 처리 끝나면 바로 지움
    }
  }
  if (got) { save(store.state); toast(`AI 결과 ${got}개 도착`); }
}

// "바로 처리": run/now.json을 올려서 workout-data의 Gemini 워크플로를 깨우고, 결과 올 때까지 잠깐씩 확인
// (workflow_dispatch는 토큰에 Actions 권한이 따로 필요해서, 이미 있는 Contents 쓰기 권한으로 push 트리거)
export const aiRun = { busy: false };
const FAST = ['photo', 'note', 'recipe', 'cardio_capture', 'ex_note', 'import', 'recipe_qty']; // Gemini가 처리하는 종류 (plan은 운동 끝낼 때 앱이 제미나이를 직접 부름(js/aiplan.js), 실패하면 데이터 레포 워크플로가 밤 10시에. import는 캡션·댓글 글이나 스크린샷이 있을 때만)
const kick = async () => {
  const f = await gh(`repos/${repo()}/contents/run/now.json`);
  await gh(`repos/${repo()}/contents/run/now.json`, { method: 'PUT', body: JSON.stringify({ message: '바로 처리', content: enc(JSON.stringify({ at: new Date().toISOString() })), ...(f?.sha ? { sha: f.sha } : {}) }) });
};
// auto: 보내기 직후 자동으로. requests/** 올린 것만으로 워크플로가 도니까 바로 깨우지 않고 결과만 기다림, 1분 반 지나도 안 오면 한 번 깨움
export async function runAiNow(auto = false) {
  if (!syncOn() || aiRun.busy) return;
  aiRun.busy = true; render();
  try {
    const left = () => (store.state.aiReqs ?? []).filter((r) => r.status === 'sent' && FAST.includes(r.type) && (r.type !== 'import' || hasContent(r))).length;
    if (!left()) { if (!auto) toast('바로 처리할 요청이 없어'); return; }
    if (!auto) {
      await sync();
      if (!left()) return; // 올릴 때 이미 처리돼 있었음 (결과 도착 알림은 sync가 띄움)
      await kick();
      toast('처리 시작. 1~2분 걸려');
    }
    const n0 = left();
    for (let i = 0; i < (auto ? 48 : 36) && left(); i++) {
      await new Promise((ok) => setTimeout(ok, 5000)); await sync();
      if (auto && i === 17 && left() === n0) await kick();
    }
    if (left() === n0) toast('아직 안 왔어. 예약 처리(밤 10시) 때 반영될 거야');
  } catch (e) { toast(`바로 처리 실패: ${e.message}`); } finally { aiRun.busy = false; render(); }
}

let timer = 0;
export const scheduleSync = () => { if (syncOn() && check()) { clearTimeout(timer); timer = setTimeout(sync, 4000); } };

// 연결: 레포가 비공개인지, 토큰으로 접근 되는지 확인
export async function connect(repoName, tk) {
  const r = await gh(`repos/${repoName}`, {}, tk);
  if (!r) throw new Error('레포를 못 찾았어 (이름이나 토큰 권한 확인)');
  if (!r.private) throw new Error('공개 레포야. 기록이 다 보이니까 비공개 레포로 해줘');
  localStorage.setItem(TOKEN, tk);
  store.state.settings.syncRepo = repoName;
  localStorage.removeItem(META); localStorage.removeItem(BASE);
  save(store.state);
  await sync(true);
}
export function disconnect() {
  localStorage.removeItem(TOKEN); localStorage.removeItem(META); localStorage.removeItem(BASE);
  store.state.settings.syncRepo = '';
  save(store.state);
}
