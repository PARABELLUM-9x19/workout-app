// 타이머 알림음. 폰 브라우저는 처음 터치 때 오디오를 풀어놔야 타이머 끝에서 소리가 남 (안 풀면 무음). 미디어 볼륨을 따름
import { store } from './store.js';

export const BEEP_LEVELS = { off: ['끔', 0], low: ['작게', 0.15], mid: ['보통', 0.45], high: ['크게', 0.9] };
let ctx = null;
export const unlockAudio = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch { /* 오디오 없음 */ } };
document.addEventListener('pointerdown', unlockAudio, { capture: true });

export function beep() {
  const vol = BEEP_LEVELS[store.state.settings.beepVol]?.[1] ?? 0.9;
  if (!vol) return;
  try {
    unlockAudio();
    [0, 0.4, 0.8, 1.2].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'square'; o.frequency.value = t === 1.2 ? 1320 : 990;
      g.gain.setValueAtTime(vol, ctx.currentTime + t); g.gain.linearRampToValueAtTime(0, ctx.currentTime + t + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
    });
  } catch { /* 소리 못 내도 진동으로 충분 */ }
}
