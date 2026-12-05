// 인터벌 타이머 (타바타 등): 운동/휴식 반복, 소리·진동, 화면 꺼짐 방지
import { store, commit, render, clock, go, toast } from '../store.js';
import { uid } from '../db.js';

const PRESETS = [
  { name: '타바타', work: 20, rest: 10, rounds: 8 },
  { name: '40/20', work: 40, rest: 20, rounds: 10 },
  { name: 'EMOM 10분', work: 50, rest: 10, rounds: 10 },
];
const iv = { work: 20, rest: 10, rounds: 8, run: false, round: 0, phase: 'ready', end: 0, left: 0, lock: null, id: 0 };

function beep(freq = 880, n = 1) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = freq; g.gain.value = 0.25; o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.2); o.stop(ctx.currentTime + i * 0.2 + 0.12);
    }
  } catch { /* 무음 */ }
}

function next() {
  if (iv.phase === 'ready' || iv.phase === 'rest') {
    iv.round += 1; iv.phase = 'work'; iv.end = Date.now() + iv.work * 1000; beep(1200, 2);
  } else if (iv.round >= iv.rounds) {
    stop(); iv.phase = 'done'; beep(880, 3); navigator.vibrate?.([300, 150, 300]);
    save();
  } else {
    iv.phase = 'rest'; iv.end = Date.now() + iv.rest * 1000; beep(600, 1);
  }
  navigator.vibrate?.(200);
}

function tick() {
  if (!iv.run) return;
  if (Date.now() >= iv.end) { next(); render(); return; }
  const left = Math.ceil((iv.end - Date.now()) / 1000);
  if (left <= 3 && left !== iv.left) beep(700);
  iv.left = left;
  const el = document.getElementById('ivT');
  if (el) el.textContent = clock(left);
}

// 끝까지 하면 기록으로 남김 → 그날 출석(연속 일수)에 들어감
function save() {
  const end = new Date();
  const total = iv.rounds * iv.work + (iv.rounds - 1) * iv.rest;
  store.state.workouts.push({ id: uid(), date: new Date(end - total * 1000).toISOString(), end: end.toISOString(), routineId: 'interval', finished: true,
    note: `인터벌 ${iv.work}초/${iv.rest}초 × ${iv.rounds}라운드`, entries: [] });
  commit();
  toast('기록했어. 오늘 출석 인정');
}

function stop() {
  iv.run = false; clearInterval(iv.id);
  iv.lock?.release?.(); iv.lock = null;
}

export function intervalView() {
  const label = { ready: '준비', work: '운동', rest: '휴식', done: '끝. 수고했어' }[iv.phase];
  const total = iv.rounds * iv.work + (iv.rounds - 1) * iv.rest;
  const showT = iv.run ? clock(Math.max(0, Math.ceil((iv.end - Date.now()) / 1000))) : clock(iv.work);
  return `<div class="row"><h1 class="hello">인터벌 타이머</h1><button class="icon" data-act="ivBack" aria-label="닫기">✕</button></div>
    <section class="card iv ${iv.phase}"><p class="phase">${label}${iv.round ? ` · ${iv.round}/${iv.rounds}라운드` : ''}</p>
      <div class="big-t" id="ivT">${iv.phase === 'done' ? '✓' : showT}</div>
      <p class="muted small">운동 ${iv.work}초 · 휴식 ${iv.rest}초 · ${iv.rounds}라운드 (총 ${clock(total)})</p>
      ${iv.run ? '<button class="big danger" data-act="ivStop">정지</button>' : '<button class="big primary" data-act="ivStart">시작</button>'}</section>
    ${iv.run ? '' : `<section class="card"><h3>프리셋</h3><div class="chips wrap">${PRESETS.map((p, i) => `<button class="chip ${p.work === iv.work && p.rest === iv.rest && p.rounds === iv.rounds ? 'on' : ''}" data-act="ivPreset" data-i="${i}">${p.name}</button>`).join('')}</div>
      <label>운동(초) <input type="number" inputmode="numeric" data-change="ivSet" data-k="work" value="${iv.work}"></label>
      <label>휴식(초) <input type="number" inputmode="numeric" data-change="ivSet" data-k="rest" value="${iv.rest}"></label>
      <label>라운드 <input type="number" inputmode="numeric" data-change="ivSet" data-k="rounds" value="${iv.rounds}"></label></section>`}`;
}

export const intervalActions = {
  ivBack() { stop(); iv.phase = 'ready'; iv.round = 0; go('#today'); },
  ivPreset({ i }) { Object.assign(iv, PRESETS[i]); render(); },
  ivSet({ k }, el) { iv[k] = Math.max(k === 'rest' ? 0 : 1, Math.round(Number(el.value) || 0)); render(); },
  async ivStart() {
    Object.assign(iv, { run: true, round: 0, phase: 'ready', end: Date.now() + 5000 });
    clearInterval(iv.id); iv.id = setInterval(tick, 250);
    try { iv.lock = await navigator.wakeLock?.request('screen'); } catch { /* 지원 안 함 */ }
    render();
  },
  ivStop() { stop(); iv.phase = 'ready'; iv.round = 0; render(); },
};
