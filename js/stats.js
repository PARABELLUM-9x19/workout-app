// 통계 계산(순수 함수). 나중에 추천 기능은 이 함수들의 결과를 입력으로 쓰면 됨.

// Epley 공식 추정 1RM
export const e1rm = (w, r) => (r <= 1 ? w : w * (1 + r / 30));

export const setsVolume = (sets) => sets.reduce((s, x) => s + x.w * x.r, 0);

export const workoutVolume = (wo) => wo.entries.reduce((s, e) => s + setsVolume(e.sets), 0);

const finishedDesc = (state) =>
  state.workouts.filter((w) => w.finished).sort((a, b) => b.date.localeCompare(a.date));

// 해당 종목의 가장 최근 완료 세션 세트 (입력 기본값/힌트용)
export function lastSets(state, exerciseId) {
  for (const wo of finishedDesc(state)) {
    const e = wo.entries.find((x) => x.exerciseId === exerciseId && x.sets.length);
    if (e) return e.sets;
  }
  return null;
}

// 종목별 세션 기록, 오래된 순
export function exerciseHistory(state, exerciseId) {
  return finishedDesc(state).reverse().flatMap((wo) => {
    const sets = wo.entries.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets);
    if (!sets.length) return [];
    const best = Math.max(...sets.map((s) => e1rm(s.w, s.r)));
    const top = sets.reduce((a, b) => (b.w > a.w || (b.w === a.w && b.r > a.r) ? b : a));
    return [{ date: wo.date, e1rm: Math.round(best * 10) / 10, top, volume: setsVolume(sets) }];
  });
}

// 월요일 시작 주 단위 요약 (최근 n주)
export function weeklySummary(state, weeks = 4, now = new Date()) {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const out = [];
  for (let i = 0; i < weeks; i++) {
    const start = new Date(monday); start.setDate(start.getDate() - 7 * i);
    const end = new Date(start); end.setDate(end.getDate() + 7);
    const wos = state.workouts.filter((w) => w.finished && new Date(w.date) >= start && new Date(w.date) < end);
    out.push({ start, count: wos.length, volume: wos.reduce((s, w) => s + workoutVolume(w), 0) });
  }
  return out;
}
