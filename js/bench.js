// 각도조절 벤치를 쓰는 종목의 권장 각도(도). 벤치마다 구멍 간격이 달라서 "몇 번째 구멍"은 사용자가 한 번 정해 두면 종목별로 기억함.
export const BENCH_ANGLE = {
  '인클라인 덤벨 프레스': 30, '인클라인 덤벨 플라이': 30,
  '인클라인 원암 덤벨로우': 40, '인클라인 사이드 레터럴 레이즈': 40, '체스트 서포티드 리어 델트 플라이': 40,
  '인클라인 덤벨 컬': 50,
};

export const benchHole = (settings, name) => (settings.benchHole ?? {})[name] || '';

// 운동 화면 한 줄: 권장 각도 + 내 구멍 번호(없으면 입력 유도)
export function benchLine(settings, name, esc) {
  const a = BENCH_ANGLE[name];
  if (!a) return '';
  const h = benchHole(settings, name);
  return `<div class="benchset row small"><span>🛏 벤치 <b>${a}°</b>${h ? ` → <b class="accent">${h}번째 구멍</b>` : ' <span class="muted">(내 벤치 구멍 번호를 적어두면 기억해)</span>'}</span>
    <label class="muted">구멍 <input class="benchin" inputmode="numeric" data-change="benchHole" data-name="${esc(name)}" value="${h}" placeholder="번호" aria-label="${esc(name)} 벤치 구멍 번호"></label></div>`;
}
