// 비공개 GitHub 레포에 기록 자동 동기화 (backup.json 한 파일)
// 토큰은 이 기기 localStorage에만 (백업 파일에도 안 들어감)
import { store, render, toast } from './store.js';
import { save } from './db.js';
import { toJSON, parseBackup } from './backup.js';

const TOKEN = 'workout-app/ghtoken';
const META = 'workout-app/sync'; // { lastSync, sha }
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
  const r = await gh(`repos/${repo()}/contents/${FILE}`, { method: 'PUT', body: JSON.stringify({ message: `기록 동기화 ${new Date().toLocaleString('ko-KR')}`, content: enc(toJSON(s)), ...(sha ? { sha } : {}) }) });
  setMeta({ lastSync: at, sha: r.content.sha });
}

function take(remote) {
  store.state = parseBackup(remote.text);
  save(store.state);
  setMeta({ lastSync: store.state.savedAt, sha: remote.sha });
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
    if (remoteNew && (!dirty || !m.sha)) {
      if (m.sha || !store.state.workouts.length || confirm('저장소에 기록이 있어. 그걸로 이 폰 기록을 바꿀까? (취소하면 이 폰 기록을 저장소에 올림)')) take(remote);
      else await push(remote.sha);
    } else if (remoteNew && dirty) {
      if (confirm('다른 기기와 이 폰 기록이 둘 다 바뀌었어. 저장소 기록으로 바꿀까? (취소하면 이 폰 기록으로 덮어씀)')) take(remote);
      else await push(remote.sha);
    } else if (dirty || !remote) await push(remote?.sha);
    Object.assign(status, { msg: '', at: new Date() });
    if (manual) toast('동기화 완료');
  } catch (e) {
    status.msg = e.message;
    if (manual) toast(`동기화 실패: ${e.message}`);
  } finally { status.busy = false; }
  render();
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
  localStorage.removeItem(META);
  save(store.state);
  await sync(true);
}
export function disconnect() {
  localStorage.removeItem(TOKEN); localStorage.removeItem(META);
  store.state.settings.syncRepo = '';
  save(store.state);
}
