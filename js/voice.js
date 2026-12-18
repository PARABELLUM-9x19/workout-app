// 음성 안내: 세트 기록·휴식 끝을 짧게 읽어줌 (기기 TTS, 설정에서 끔)
import { store } from './store.js';
export { setLine } from './nudge.js';

export function speak(text) {
  if (store.state.settings.voice === false || !window.speechSynthesis) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR';
    speechSynthesis.speak(u);
  } catch { /* 음성 없음 */ }
}
