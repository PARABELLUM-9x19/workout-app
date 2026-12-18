// 알림용 한 줄 계산 (순수 함수): 밤 단백질 알림, 일요일 밤 다음 주 계획
import { nutritionTargets, dayTotals, mealsOn } from './nutrition.js';
import { lookOf } from './fridge.js';
import { weeklyReport } from './report.js';
import { deloadAdvice } from './stats.js';
import { ymd } from './remind.js';

export const NUDGE_HOUR = 21;
const MAX_PICK = 3;

// 단백질이 20g 넘게 모자라면 냉장고의 고기·생선·달걀·유제품 재료를 골라 한 줄
export function proteinNudge(state, now = new Date()) {
  const tg = nutritionTargets(state, now);
  if (!tg) return null;
  const left = Math.round(tg.p - dayTotals(mealsOn(state, ymd(now))).p);
  if (left < 20) return null;
  const picks = (state.pantry ?? []).filter((x) => (Number(x.qty) || 0) > 0 && 'md'.includes(lookOf(x)[0]) && x.name !== '프로틴 파우더').slice(0, MAX_PICK).map((x) => x.name);
  return { left, body: `단백질 ${left}g 남았어.${picks.length ? ` 냉장고 ${picks.join('·')}로 채워봐.` : ' 프로틴 한 잔이라도 챙기자.'}` };
}

// 일요일 밤: 늘릴 부위 · 디로드 · 목표 칼로리
export function weekPlanLine(state, now = new Date()) {
  const r = weeklyReport(state, 0, now);
  const bits = [];
  if (deloadAdvice(state, now)?.active) bits.push('다음 주는 가볍게(디로드)');
  else if (r.lacking.length) bits.push(`${r.lacking.join('·')} 세트 늘리기`);
  else bits.push('이번 주 세트 균형 좋아, 그대로');
  const tg = nutritionTargets(state, now);
  if (tg) bits.push(`목표 ${tg.kcal}kcal · 단백질 ${tg.p}g`);
  return `다음 주: ${bits.join(' · ')}`;
}

// 음성 안내 한 줄 (voice.js가 다시 내보냄)
export const setLine = (n, w, r) => `${n}세트 ${w > 0 ? `${Math.round(w * 100) / 100}킬로 ` : ''}${r}회`;
