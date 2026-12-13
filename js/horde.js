// AI Horde (aihorde.net): 가입·키 없이 쓰는 무료 그림 AI. 사진 → 3D 이모지 같은 그림 (img2img)
// 사람들이 같이 쓰는 대기 줄이라 수십 초~몇 분 걸림 → 맡겨두고(작업 id만 이 기기 localStorage에) 백그라운드로 확인
// 익명 키라 보낸 사진은 공개 데이터셋(LAION)에 공유될 수 있음. 앱 데이터·개인 정보는 안 보냄
export const API = 'https://aihorde.net/api/v2';
const HEAD = { 'Content-Type': 'application/json', apikey: '0000000000', 'Client-Agent': 'fitlog-pwa:1:anonymous' };
// 3D 렌더 잘 하는 SD1.5 모델 (익명은 576px 넘으면 막혀서 512px용). 둘 중 되는 쪽이 그림
export const MODELS = ['Dreamshaper', 'AbsoluteReality'];
export const TIMEOUT = 10 * 60e3; // 이만큼 지나면 포기하고 스티커 그대로
export const POLL = 8e3;
const KEY = 'hordeJobs';

// ### 뒤는 빼달라는 것. 재료 이름(한글)은 모델이 못 알아들어서 사진만 보고 그림
export const hordePrompt = () => 'a single 3d emoji icon of this food, microsoft fluent 3d emoji style, glossy clay 3d render, simple rounded shapes, bright clean colors, soft studio lighting, centered, isolated on plain white background'
  + ' ### photo, photograph, realistic, text, letters, words, logo, label, watermark, hands, table, plate, clutter, background shadow, multiple objects';

export const hordeBody = (webp64) => ({
  prompt: hordePrompt(),
  params: { sampler_name: 'k_euler_a', karras: true, cfg_scale: 7, denoising_strength: 0.65, steps: 20, width: 512, height: 512, n: 1 },
  nsfw: false, censor_nsfw: true, r2: false, models: MODELS,
  source_image: webp64, source_processing: 'img2img',
});

const errOf = async (res) => { let m = ''; try { const j = await res.json(); m = j.rc || j.message || ''; } catch { /* 본문 없음 */ } return new Error(`${res.status}${m ? ` ${m}` : ''}`); };

// 맡기기 → 작업 id
export async function hordeSubmit(webp64, { fetchImpl = fetch } = {}) {
  const res = await fetchImpl(`${API}/generate/async`, { method: 'POST', headers: HEAD, body: JSON.stringify(hordeBody(webp64)) });
  if (!res.ok) throw await errOf(res);
  const j = await res.json();
  if (!j.id) throw new Error(j.message || '작업 id 없음');
  return j.id;
}

// 한 번 확인 → { state: 'wait', eta } | { state: 'done', img(base64 webp 또는 주소) } | { state: 'fail', why }
export async function hordeCheck(id, { fetchImpl = fetch } = {}) {
  const res = await fetchImpl(`${API}/generate/check/${id}`, { headers: { 'Client-Agent': HEAD['Client-Agent'] } });
  if (res.status === 404) return { state: 'fail', why: '작업이 사라짐' };
  if (!res.ok) return { state: 'wait', eta: null }; // 429 등 잠깐 막힘 → 다음에 다시
  const c = await res.json();
  if (c.faulted) return { state: 'fail', why: '그리다 실패' };
  if (c.is_possible === false) return { state: 'fail', why: '그릴 수 있는 곳이 없음' };
  if (!c.done) return { state: 'wait', eta: c.wait_time ?? null };
  const s = await fetchImpl(`${API}/generate/status/${id}`, { headers: { 'Client-Agent': HEAD['Client-Agent'] } });
  if (!s.ok) return { state: 'wait', eta: 0 };
  const g = (await s.json()).generations?.[0];
  if (!g?.img) return { state: 'fail', why: '그림 없음' };
  if (g.censored) return { state: 'fail', why: '그림이 가려짐' };
  return { state: 'done', img: g.img };
}

export const hordeCancel = (id, { fetchImpl = fetch } = {}) => fetchImpl(`${API}/generate/status/${id}`, { method: 'DELETE', headers: { 'Client-Agent': HEAD['Client-Agent'] } }).catch(() => {});

// ---------- 맡긴 작업 목록 (이 기기에만) ----------
// job: { name, id, t: 맡긴 시각, stk: 자리 지킨 스티커(아이콘이 그새 바뀌었으면 안 덮음) }
export const loadJobs = (ls = globalThis.localStorage) => { try { return JSON.parse(ls?.getItem(KEY) || '[]'); } catch { return []; } };
export const saveJobs = (jobs, ls = globalThis.localStorage) => { try { if (jobs.length) ls.setItem(KEY, JSON.stringify(jobs)); else ls.removeItem(KEY); } catch { /* 저장 공간 없음 */ } };
export const drawing = (name) => loadJobs().some((j) => j.name === name);

// 한 바퀴: 작업마다 확인. 끝난 것·실패·시간 초과는 목록에서 빼고 결과 돌려줌
export async function pollJobs(jobs, { now = Date.now(), check = hordeCheck, cancel = hordeCancel } = {}) {
  const left = [], done = [];
  for (const j of jobs) {
    if (now - j.t > TIMEOUT) { cancel(j.id); done.push({ job: j, state: 'fail', why: '너무 오래 걸림' }); continue; }
    let r;
    try { r = await check(j.id); } catch { r = { state: 'wait' }; } // 인터넷 끊김 → 다음에 다시
    if (r.state === 'wait') left.push(j); else done.push({ job: j, ...r });
  }
  return { left, done };
}
