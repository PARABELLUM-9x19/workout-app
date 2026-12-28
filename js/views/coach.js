// AI 코치: 내 기록을 보고 답하고, 루틴을 제안하면 버튼으로 저장. Claude API를 폰에서 직접 호출.
// API 키는 이 기기 localStorage에만 저장 (백업 파일에도 안 들어감).
import { store, commit, render, esc, exName, toast, fmtTarget, exById } from '../store.js';
import { uid, canDo } from '../db.js';
import { recovery, partSets, weeklySummary } from '../stats.js';
import { dumbbellOptions } from '../dumbbell.js';

const KEY_STORE = 'workout-app/apikey';
const CHAT_STORE = 'workout-app/coach';
const MODEL = 'claude-opus-5-5';

const chat = { messages: JSON.parse(localStorage.getItem(CHAT_STORE) || '[]'), busy: false, live: '' };
const saveChat = () => localStorage.setItem(CHAT_STORE, JSON.stringify(chat.messages));
const apiKey = () => localStorage.getItem(KEY_STORE);

const SYSTEM = `너는 사용자의 개인 홈트레이닝 코치야. 사용자는 혼자 쓰는 운동 기록 앱 안에서 너와 대화해.
- 한국어 반말로, 짧고 구체적으로 답해. 근거는 사용자 기록의 숫자로 말해.
- 첫 메시지에 붙은 [내 데이터]가 사용자 기록 전부야. 없는 기록을 지어내지 마.
- 운동은 사용자가 가진 장비로 할 수 있는 것만 추천해. 덤벨 무게는 [내 데이터]의 "맞출 수 있는 덤벨 무게" 중에서만 골라.
- 루틴을 새로 짜거나 바꾸자고 할 때는 propose_routine 도구로 제안해. 종목 이름은 목록에 있는 것만 써. 사용자가 앱에서 저장 버튼을 눌러야 저장돼.
- 루틴 원칙: 부위별 주간 하드세트 수가 핵심 (주동근 1세트, 보조로 쓰인 부위 0.5세트로 셈). 벌크업은 가슴·등 주 12~15, 하체 8~15, 어깨·팔 6~12. 4세트부터 성장, 19세트 이상은 효율이 뚝 떨어짐. 한 부위 한 세션 10세트 이내.
- 세트는 2~3개 더 할 수 있을 때 멈춰도 충분. 휴식은 큰 복합 종목 2.5~3분, 고립·코어 1~1.5분. 근육이 늘어난 자세에서 버티는 종목(루마니안, 불가리안, 인클라인 컬, 오버헤드 익스텐션)을 우선. 스트렝스는 종목당 주 5~9세트, 무겁게, 자주.
- 체중 목표: 남자 BMI 23~27 구간, 체지방 10~15%. 근육으로 체중을 채우고 증량은 주 체중의 0.25~0.5%.
- [종목 메모]는 사용자가 그 종목을 하고 적은 느낌이야. 루틴·무게를 바꿀 때 그 종목의 최근 메모를 근거로 써 (가벼웠음 → 무게·횟수 올리기, 무거웠음·자세 무너짐 → 유지나 낮추기, 아팠음 → 그 부위 부담 적은 종목으로 바꾸기).
- 통증이나 부상 얘기가 나오면 운동을 멈추고 전문가에게 확인하라고 권해.`;

const ymd = (iso) => iso.slice(0, 10);

// 첫 메시지에 붙일 기록 요약 (최근 6주)
function snapshot() {
  const s = store.state;
  const st = s.settings;
  const avail = s.exercises.filter((x) => canDo(x, st.equipment));
  const since = Date.now() - 42 * 864e5;
  const recent = s.workouts.filter((w) => w.finished && new Date(w.date) >= since).sort((a, b) => a.date.localeCompare(b.date));
  const lines = [];
  lines.push(`오늘: ${ymd(new Date().toISOString())}`);
  lines.push(`장비: 맨몸${st.equipment.length ? ', ' + st.equipment.join(', ') : ''} / 목표: ${st.goal} / 주 ${st.days}회 / 한 번에 ${st.minutes}분`);
  if (st.height) lines.push(`키: ${st.height}cm`);
  if (st.equipment.includes('덤벨')) lines.push(`맞출 수 있는 덤벨 무게(1개, kg): ${dumbbellOptions(st.db).map((o) => o.w).join(', ')}`);
  lines.push(`가능한 종목: ${avail.map((x) => `${x.name}(${x.part}, ${x.kind === 'w' ? '무게' : x.kind === 't' ? '초' : '횟수'})`).join(', ')}`);
  lines.push(`저장된 루틴: ${s.routines.map((r) => `${r.name}[${r.items.map((i) => `${exName(i.exerciseId)} ${i.sets}x${i.reps}`).join(', ')}]`).join(' / ') || '없음'}`);
  lines.push(`회복도: ${recovery(s).map((r) => `${r.part} ${r.pct}%`).join(', ')}`);
  const ps = partSets(s, 7);
  lines.push(`최근 7일 부위별 세트: ${Object.entries(ps).map(([p, n]) => `${p} ${n}`).join(', ')}`);
  lines.push(`주간 운동 횟수(최근 4주, 이번 주부터): ${weeklySummary(s, 4).map((w) => `${w.count}회/${w.sets}세트`).join(', ')}`);
  lines.push(`최근 6주 운동 ${recent.length}회:`);
  for (const wo of recent) {
    const ents = wo.entries.map((e) => {
      const ex = exById(e.exerciseId);
      const sets = e.sets.map((x) => `${x.type === 'w' ? 'W' : x.type === 'f' ? 'F' : ''}${ex?.kind === 'w' ? `${x.w}x${x.r}` : `${x.r}${ex?.kind === 't' ? '초' : '회'}`}${x.rpe ? `@${x.rpe}` : ''}`).join(' ');
      return `${exName(e.exerciseId)} ${sets}${e.note ? ` [종목 메모: ${e.note}]` : ''}`;
    });
    for (const { e } of wo.left ?? []) if (e.note) ents.push(`${exName(e.exerciseId)} 안 함 [종목 메모: ${e.note}]`);
    lines.push(`- ${ymd(wo.date)}: ${ents.join(' | ')}${wo.note ? ` (전체 메모: ${wo.note})` : ''}`);
  }
  const body = s.body.slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
  if (body.length) lines.push(`체중: ${body.map((b) => `${b.date} ${b.weight ?? '-'}kg${b.fat ? `/${b.fat}%` : ''}`).join(', ')}`);
  return lines.join('\n');
}

function tools() {
  const names = store.state.exercises.filter((x) => canDo(x, store.state.settings.equipment)).map((x) => x.name);
  return [{
    name: 'propose_routine',
    description: '사용자에게 새 루틴을 제안한다. 사용자가 앱에서 저장 버튼을 눌러야 저장된다. 여러 날 분할이면 날마다 한 번씩 routines에 넣는다.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['routines', 'why'],
      properties: {
        why: { type: 'string', description: '이 루틴을 제안하는 이유, 기록 근거 포함 한두 문장' },
        routines: {
          type: 'array',
          items: {
            type: 'object', additionalProperties: false, required: ['name', 'items'],
            properties: {
              name: { type: 'string' },
              items: {
                type: 'array',
                items: {
                  type: 'object', additionalProperties: false, required: ['exercise', 'sets', 'reps'],
                  properties: {
                    exercise: { type: 'string', enum: names },
                    sets: { type: 'integer' },
                    reps: { type: 'integer', description: '목표 횟수. 시간형 종목이면 초' },
                  },
                },
              },
            },
          },
        },
      },
    },
  }];
}

// 마지막 응답의 도구 호출에 아직 결과를 안 돌려줬으면, 다음 사용자 메시지 앞에 붙임
function pendingToolResults() {
  const last = chat.messages.at(-1);
  if (last?.role !== 'assistant' || !Array.isArray(last.content)) return [];
  return last.content.filter((b) => b.type === 'tool_use').map((b) => ({
    type: 'tool_result', tool_use_id: b.id, content: b.saved ? '사용자가 저장했어.' : '사용자에게 저장 버튼과 함께 보여줬어.',
  }));
}

async function send(text) {
  const key = apiKey();
  if (!key || chat.busy || !text.trim()) return;
  const content = [...pendingToolResults()];
  if (!chat.messages.length) content.push({ type: 'text', text: `[내 데이터]\n${snapshot()}` });
  content.push({ type: 'text', text });
  chat.messages.push({ role: 'user', content });
  chat.busy = true; chat.live = '';
  saveChat(); render(); scrollDown();
  try {
    const { default: Anthropic } = await import('../vendor/anthropic.js');
    const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      cache_control: { type: 'ephemeral' },
      system: SYSTEM,
      tools: tools(),
      messages: chat.messages.map(({ role, content: c }) => ({ role, content: c.map(({ saved, ...b }) => b) })),
    });
    stream.on('text', (t) => {
      chat.live += t;
      const el = document.getElementById('live');
      if (el) { el.innerHTML = fmt(chat.live); scrollDown(); }
    });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') toast('코치가 이 질문엔 답하지 않았어');
    chat.messages.push({ role: 'assistant', content: msg.content });
  } catch (e) {
    console.error(e);
    chat.messages.pop(); // 실패한 질문은 빼서 다시 보낼 수 있게
    const status = e?.status;
    toast(status === 401 ? 'API 키가 틀렸어' : status === 429 ? '요청이 많아. 잠깐 뒤에 다시' : status === 400 && /credit/i.test(e.message) ? '크레딧이 부족해' : `실패: ${e.message ?? e}`);
  }
  chat.busy = false; chat.live = '';
  saveChat(); render(); scrollDown();
}

const scrollDown = () => requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
const fmt = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');

function proposalCard(b, mi, bi) {
  const { routines, why } = b.input ?? {};
  if (!Array.isArray(routines)) return '';
  return `<div class="card glow"><p class="eyebrow">루틴 제안</p><p class="small">${esc(why)}</p>
    ${routines.map((r) => `<div class="pv"><b>${esc(r.name)}</b>${(r.items ?? []).map((i) => {
      const ex = store.state.exercises.find((x) => x.name === i.exercise);
      return `<div class="row small"><span>${esc(i.exercise)}</span><span class="muted">${ex ? fmtTarget(ex, i) : '종목 없음'}</span></div>`;
    }).join('')}</div>`).join('')}
    ${b.saved ? '<p class="muted small">✓ 저장됨</p>' : `<button class="primary big" data-act="coachSave" data-mi="${mi}" data-bi="${bi}">이 루틴 저장</button>`}</div>`;
}

function bubble(m, mi) {
  if (m.role === 'user') {
    const t = m.content.filter((b) => b.type === 'text' && !b.text.startsWith('[내 데이터]')).map((b) => b.text).join('\n');
    return t ? `<div class="msg me">${fmt(t)}</div>` : '';
  }
  return m.content.map((b, bi) => {
    if (b.type === 'text' && b.text.trim()) return `<div class="msg ai">${fmt(b.text)}</div>`;
    if (b.type === 'tool_use' && b.name === 'propose_routine') return proposalCard(b, mi, bi);
    return '';
  }).join('');
}

const QUICK = ['이번 주 운동 어땠어?', '다음 운동 뭐 하면 좋아?', '내 기록 보고 루틴 다시 짜줘', '정체기 같은데 어떻게 해?', '부족한 부위 있어?'];

export function coachView() {
  if (!apiKey()) {
    return `<div class="subhead"><button class="icon" data-act="meBack" aria-label="뒤로"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1 class="hello">AI 코치</h1></div>
      <section class="card"><p>내 기록을 보고 운동이랑 루틴을 추천해주는 코치야. Claude API 키가 한 번 필요해.</p>
      <ol class="small muted steps"><li><a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com</a>에 가입하고 크레딧 충전 (claude.ai 구독이랑 별개)</li>
      <li>API Keys에서 키 만들기 → 복사</li><li>아래에 붙여넣기</li></ol>
      <form data-submit="saveKey"><input name="key" type="password" placeholder="sk-ant-..." autocomplete="off" required>
      <button class="primary big">저장</button></form>
      <p class="muted small">키는 이 폰에만 저장되고 백업 파일에도 안 들어가. 질문 한 번에 대략 몇십 원 정도 들어.</p></section>`;
  }
  return `<div class="row"><div class="subhead"><button class="icon" data-act="meBack" aria-label="뒤로"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1 class="hello">AI 코치</h1></div><span class="tools">
      <button class="icon" data-act="coachNew" aria-label="새 대화">↺</button>
      <button class="icon" data-act="coachForget" aria-label="키 지우기">키 삭제</button></span></div>
    ${chat.messages.length ? '' : '<p class="muted">내 기록을 다 보고 답해줘. 아래에서 골라도 되고 직접 물어봐도 돼.</p>'}
    <div class="chatlog">${chat.messages.map(bubble).join('')}${chat.busy ? `<div class="msg ai" id="live">${fmt(chat.live) || '<span class="dots">생각 중…</span>'}</div>` : ''}</div>
    <div class="chips wrap">${QUICK.map((q) => `<button class="chip" data-act="coachQuick" data-q="${esc(q)}" ${chat.busy ? 'disabled' : ''}>${q}</button>`).join('')}</div>
    <form class="composer" data-submit="coachSend"><textarea name="q" placeholder="코치에게 물어보기" rows="2" ${chat.busy ? 'disabled' : ''}></textarea>
      <button class="primary" ${chat.busy ? 'disabled' : ''}>보내기</button></form>
    ${chat.messages.length ? '<p class="muted small center">새 기록은 ↺ 새 대화를 시작해야 반영돼.</p>' : ''}`;
}

export const coachActions = {
  saveKey(_, f) {
    const k = f.get('key').trim();
    if (!k.startsWith('sk-ant-')) return toast('sk-ant-로 시작하는 키를 넣어줘');
    localStorage.setItem(KEY_STORE, k);
    toast('키 저장됨');
    render();
  },
  coachForget() {
    if (!confirm('이 폰에서 API 키를 지울까?')) return;
    localStorage.removeItem(KEY_STORE);
    render();
  },
  coachNew() { chat.messages = []; saveChat(); render(); },
  coachQuick({ q }) { send(q); },
  coachSend(_, f) { send(f.get('q') ?? ''); },
  coachSave({ mi, bi }) {
    const b = chat.messages[mi].content[bi];
    const byName = Object.fromEntries(store.state.exercises.map((x) => [x.name, x.id]));
    for (const r of b.input.routines) {
      store.state.routines.push({ id: uid(), name: `${r.name} · 코치`, items: r.items.filter((i) => byName[i.exercise]).map((i) => ({ exerciseId: byName[i.exercise], sets: i.sets, reps: i.reps })) });
    }
    b.saved = true;
    saveChat();
    toast(`루틴 ${b.input.routines.length}개 저장됨`);
    commit();
  },
};
