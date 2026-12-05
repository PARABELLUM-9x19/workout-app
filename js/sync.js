// 비공개 GitHub 레포에 기록 자동 동기화 (backup.json 한 파일)
// 토큰은 이 기기 localStorage에만 (백업 파일에도 안 들어감)
import { store, render, toast } from './store.js';
import { save } from './db.js';
import { toJSON, parseBackup } from './backup.js';
import { mergeStates } from './merge.js';
import { allPhotos, putPhoto, delPhoto } from './photos.js';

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
  const r = await fetch(`https://api.github.com/${path}`, {
    ...opt, cache: 'no-store',
    headers: { Authorization: `Bearer ${tk}`, Accept: accept, 'X-GitHub-Api-Version': '2022-11-28', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) },
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status === 401 ? '토큰이 틀렸거나 만료됐어' : r.status === 403 ? '토큰 권한 부족 (Contents 읽기/쓰기 필요)' : `GitHub 오류 ${r.status}`);
  return accept.endsWith('raw') ? r.text() : r.json();
}

async function getRemote() {
  const f = await gh(`repos/${repo()}/contents/${FILE}`);
  if (!f) return null;
  const text = f.content ? dec(f.content) : await gh(`repos/${repo()}/contents/${FILE}`, {}, token(), 'application/vnd.github.raw'); // 1MB 넘으면 raw로
  return { sha: f.sha, text };
}

async function push(sha) {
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
  if (!syncOn() || status.busy || !navigator.onLine) return;
  status.busy = true;
  try {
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

let timer = 0;
export const scheduleSync = () => { if (syncOn()) { clearTimeout(timer); timer = setTimeout(sync, 4000); } };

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
