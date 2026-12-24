// 다음날 운동을 Gemini가 짬: 운동 끝낼 때 앱 규칙으로 짠 계획 + 최근 기록·메모 요약을 보내면
// 종목별 무게·횟수·세트와 이유를 돌려줌. 키는 이 기기 localStorage에만(백업·동기화 안 됨, 공개 레포에도 없음).
// 키 1→2→3 순서로 시도, 다 실패하면 앱 규칙 그대로. 말 안 되는 값은 규칙값으로 되돌림.
import { hyperReps } from './config.js';
import { nearest } from './dumbbell.js';
import { mappedBest } from './pasthist.js';

const KEYS = 'workout-app/gemini';
export const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest']; // Flash 실패하면 Lite
const URL = (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;

export const geminiKeys = () => { try { return JSON.parse(localStorage.getItem(KEYS) || '[]').filter(Boolean); } catch { return []; } };
export const setGeminiKeys = (ks) => { const v = ks.map((k) => String(k).trim()).filter(Boolean).slice(0, 5); if (v.length) localStorage.setItem(KEYS, JSON.stringify(v)); else localStorage.removeItem(KEYS); };

const RANGE = { 8: '6~10', 12: '10~15', 15: '12~20', 20: '15~25' };
const dayOf = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const setTxt = (x) => `${x.w ? `${x.w}x` : ''}${x.r}${x.type === 'f' ? '(실패)' : ''}${x.rpe ? `@${x.rpe}` : ''}`;

// 보낼 요약: 원본 기록 전체 말고 계획 종목의 최근 4주 세트·메모, 운동 메모, 회복도, 장비, 목표
export function planInput(state, req, { recovery = [], dbOpts = null, now = new Date() } = {}) {
  const since = now - 28 * 864e5;
  const exs = new Map(state.exercises.map((e) => [e.id, e]));
  const done = state.workouts.filter((w) => w.finished && !String(w.id).startsWith('fleek-') && new Date(w.date) >= since)
    .sort((a, b) => a.date.localeCompare(b.date));
  const ids = new Set(req.plan.map((p) => p.exerciseId));
  const history = {};
  for (const w of done) for (const e of w.entries) {
    if (!ids.has(e.exerciseId) || !e.sets?.length) continue;
    (history[e.exerciseId] ??= []).push({ date: dayOf(w.date), sets: e.sets.filter((x) => x.type !== 'w').map(setTxt).join(', '), ...(e.note ? { note: e.note } : {}) });
  }
  for (const k in history) history[k] = history[k].slice(-6);
  const anyDb = req.plan.some((p) => exs.get(p.exerciseId)?.needs?.includes('덤벨'));
  const best = state.pastHist ? mappedBest(state.pastHist) : null;
  const past = best && Object.fromEntries(req.plan.map((p) => [p.name, best[p.name]]).filter(([, v]) => v).map(([n, m]) => [n, { e1rm: Math.round(m.e1), w: m.w, from: m.from, ...(m.est ? { est: true } : {}) }]));
  const w = (state.body ?? []).filter((b) => b.weight).sort((a, b) => String(a.date).localeCompare(String(b.date))).at(-1);
  return {
    for: req.for,
    step: state.settings?.step || 2,
    goal: state.settings?.goal ?? '근비대',
    equipment: state.settings?.equipment ?? [],
    ...(anyDb && dbOpts ? { dumbbell: dbOpts.map((o) => o.w) } : {}),
    ...(w ? { bodyweight: w.weight } : {}),
    recovery: Object.fromEntries(recovery.map((r) => [r.part, r.pct])),
    plan: req.plan.map((p) => {
      const ex = exs.get(p.exerciseId);
      return { id: p.exerciseId, name: p.name, part: ex?.part, kind: ex?.kind, dumbbell: !!ex?.needs?.includes('덤벨'), w: p.w, ...(p.last ? { last: p.last } : {}), r: p.r, sets: p.sets, reps: RANGE[hyperReps(ex)] };
    }),
    history,
    workoutNotes: done.filter((x) => x.note).slice(-8).map((x) => ({ date: dayOf(x.date), note: x.note })),
    ...(past && Object.keys(past).length ? { past } : {}),
  };
}

export const PROMPT = `너는 홈트·헬스 코치야. 사용자의 다음날 운동을 짠다. 입력 JSON:
- plan: 앱 규칙으로 짠 기본 계획(종목 id, w kg(덤벨은 1개 무게), last 마지막으로 실제 든 무게, r 횟수(kind t면 초), sets, reps 목표 횟수 구간)
- history: 종목별 최근 4주 본세트("무게x횟수@RPE", "(실패)"=실패 세트)와 종목 메모(note)
- workoutNotes: 운동 전체 메모, recovery: 부위별 회복도 %, dumbbell: 맞출 수 있는 덤벨 무게, goal, equipment, past: 예전 최고 기록 요약
메모를 꼭 읽고 근거로 써(사용자가 이유가 있어서 적은 거야). 규칙:
- 통증·불편 메모(어깨 찌릿 등): 그 종목 무게 유지나 한 단계 내리기, 세트 -1. 비슷한 부위 종목도 조심
- "가벼웠음/쉬웠음" 메모나 RPE 7 이하가 이어짐: 장비 한 칸(덤벨은 다음 무게, 그 밖엔 step) 올리기. last(실제 든 무게)보다 두 칸 넘게는 안 올림
- 실패 세트나 RPE 9.5 이상 반복: 무게 유지, 필요하면 횟수 낮추기
- 횟수는 종목의 reps 구간 안에서만. 덤벨이 최대 무게면 횟수를 올림. 모든 본세트는 RIR 1~3
- 덤벨 종목 무게는 dumbbell 목록에 있는 값만, 나머지는 step(kg) 단위
- 세트는 종목당 1~5, 하루 전체 세트 합은 plan보다 줄이지 않음(줄인 종목이 있으면 다른 종목에 더함)
- 회복도 80% 미만 부위는 무리하게 올리지 않음
출력은 JSON 하나만:
{"note":"그날 운동 전체 한 줄 (반말, 왜 이렇게 했는지)","items":{"<종목 id>":{"w":숫자,"r":정수,"sets":정수,"why":"짧은 반말 이유. 메모가 근거면 메모를 짧게 인용"}}}
items엔 plan의 모든 종목을 넣는다(안 바꿔도 이유와 함께).`;

// 결과 검증: 모르는 종목은 버리고, 숫자가 이상하면 규칙값으로 (fixed 표시)
// 무게는 퍼센트 말고 장비 칸 기준: 마지막으로 실제 든 무게(last, 없으면 계획 무게)에서 최대 2칸까지만 올림(덤벨은 맞출 수 있는 무게 칸, 그 밖엔 설정 증량 단위 step).
// 계획 무게가 이미 앱 규칙으로 올라가 있어도 거기서 2칸 더 올라가지 않게.
// 내리는 건 안 막음. 값은 그 장비 칸에 맞춰 반올림
export const MAX_UP = 2;
export function validatePlan(res, plan, { dbOpts = null, step = 2, isDb = () => !!dbOpts?.length } = {}) {
  if (!res || typeof res !== 'object' || typeof res.items !== 'object' || !res.items) throw new Error('형식이 이상해');
  const items = {};
  const num = (v) => (typeof v === 'number' ? v : Number(v));
  for (const p of plan) {
    const a = res.items[p.exerciseId];
    if (!a || typeof a !== 'object') continue;
    const it = {}; let fixed = false;
    let w = num(a.w);
    if (Number.isFinite(w) && w >= 0 && p.w > 0) {
      const opts = isDb(p.exerciseId) && dbOpts?.length ? dbOpts.map((o) => o.w).sort((x, y) => x - y) : null;
      const snap = (x) => (opts ? nearest(opts.map((v) => ({ w: v })), x).w : Math.round(x / step) * step);
      const base = p.last > 0 ? p.last : p.w;
      const max = Math.max(p.w, opts ? opts.filter((x) => x > base)[MAX_UP - 1] ?? opts.at(-1) : base + MAX_UP * step);
      w = w > max + 1e-9 ? (fixed = true, p.w) : snap(w);
      if (w !== p.w) it.w = w;
    }
    let r = Math.round(num(a.r));
    if (Number.isFinite(r)) {
      if (r < 1 || r > Math.max(30, p.r * 2) || r < p.r * 0.5) { r = p.r; fixed = true; }
      if (r !== p.r) it.r = r;
    }
    let sets = Math.round(num(a.sets));
    if (Number.isFinite(sets)) { if (sets < 1 || sets > 5) { sets = Math.min(5, Math.max(1, sets)); fixed = true; } if (sets !== p.sets) it.sets = sets; }
    if (typeof a.why === 'string' && a.why.trim()) it.why = a.why.trim().slice(0, 100);
    if (fixed) it.fixed = true;
    items[p.exerciseId] = it;
  }
  // 하루 세트 합은 줄이지 않음: 줄었으면 세트는 원래대로
  const total = plan.reduce((n, p) => n + (items[p.exerciseId]?.sets ?? p.sets), 0);
  if (total < plan.reduce((n, p) => n + p.sets, 0)) for (const k in items) delete items[k].sets;
  if (!Object.keys(items).length) throw new Error('종목이 안 맞아');
  return { note: typeof res.note === 'string' ? res.note.trim().slice(0, 160) : '', items };
}

// 검색(그라운딩) 켜면 JSON 모드를 못 써서 글 속에 섞여 올 수 있음 → 처음 { ~ 마지막 } 만 잘라서도 시도
export const parse = (text) => {
  const t = String(text).replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '');
  try { return JSON.parse(t); } catch (e) { const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) throw e; return JSON.parse(t.slice(a, b + 1)); }
};

// 키·모델 순서대로 시도. 성공하면 { result, model, key(1부터), sources }
// image: { mime, data(base64) } 사진 같이 보냄. search: 구글 검색 그라운딩 켬 (sources = 찾아본 웹 페이지 [{ uri, title }])
export async function askGemini(input, keys, { fetchImpl = fetch, timeout = 30000, prompt = PROMPT, image = null, search = false } = {}) {
  if (!keys.length) throw new Error('제미나이 키가 없어');
  // 검색 없는 단순 추출·계산은 '생각'을 꺼서 빠르게 (모델이 이 설정을 거부하면 400 → 켠 채로 다시)
  const mk = (think) => JSON.stringify({
    systemInstruction: { parts: [{ text: prompt }] },
    contents: [{ role: 'user', parts: [...[image].flat().filter(Boolean).map((i) => ({ inlineData: { mimeType: i.mime, data: i.data } })), { text: typeof input === 'string' ? input : JSON.stringify(input) }] }],
    ...(search ? { tools: [{ google_search: {} }] } : {}),
    generationConfig: { ...(search ? {} : { responseMimeType: 'application/json' }), temperature: search ? 0.1 : 0.3, ...(think ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
  });
  let body = mk(!search);
  let last = null;
  for (const model of MODELS) for (let i = 0; i < keys.length; i++) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), timeout);
    try {
      const res = await fetchImpl(URL(model), { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': keys[i] }, body, signal: ac.signal });
      if (res.status === 400 && !search && body !== mk(false)) { body = mk(false); i--; continue; } // 생각 끄기 거부 → 켠 채로 같은 키 다시
      if (!res.ok) { last = new Error(`${model} 키${i + 1}: ${res.status}`); continue; }
      const j = await res.json();
      const text = (j.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('');
      const sources = (j.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []).map((c) => c.web).filter((w) => w?.uri).map(({ uri, title }) => ({ uri, title: title ?? '' }));
      return { result: parse(text), model, key: i + 1, sources };
    } catch (e) { last = e; } finally { clearTimeout(t); }
  }
  throw last ?? new Error('제미나이 실패');
}

// 운동 끝낼 때: plan 요청을 제미나이로 처리. 성공하면 요청은 done(밤 Claude 처리로 안 감), 실패하면 queued로 돌려 예전대로
export async function geminiPlan(state, req, ctx = {}, opts = {}) {
  const keys = opts.keys ?? geminiKeys();
  if (!keys.length) return null;
  try {
    const out = await askGemini(planInput(state, req, ctx), keys, opts);
    const dbIds = new Set(state.exercises.filter((e) => e.kind === 'w' && e.needs?.includes('덤벨')).map((e) => e.id));
    const result = validatePlan(out.result, req.plan, { dbOpts: ctx.dbOpts, step: state.settings?.step || 2, isDb: (id) => dbIds.has(id) });
    const by = `gemini:${out.model}`;
    Object.assign(req, { status: 'done', result, by });
    state.settings.aiPlan = { ...result, date: req.for, by };
    return result;
  } catch (e) {
    console.warn('제미나이 계획 실패', e);
    if (req.status === 'gemini') req.status = 'queued';
    return null;
  }
}
