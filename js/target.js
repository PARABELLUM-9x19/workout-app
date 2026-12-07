// 종목 타겟 부위 라벨(색 점) + 편측·좌우 횟수 세는 법. 운동 카드·기록 화면 공용.
import { muscleLoad } from './config.js';

// 부위 색 (어두운 배경용). 민트는 앱 강조색이라 안 씀
export const PART_COLOR = { 가슴: '#ff6b6b', 등: '#4dabf7', 하체: '#ffa94d', 어깨: '#b197fc', 팔: '#ffd43b', 코어: '#f783ac' };
const PART_OF = { 대퇴사두: '하체', 둔근: '하체', 햄스트링: '하체', 종아리: '하체', 전면어깨: '어깨', 측면어깨: '어깨', 후면어깨: '어깨', 이두: '팔', 삼두: '팔' };
// 패턴만으론 안 맞는 종목: 풀오버는 가슴·등 둘 다 주동
const OVERRIDE = { '덤벨 풀오버': { 가슴: 1, 등: 1 } };

// [{ m: '둔근', part: '하체', main: true }, ...] 주동 먼저
export function targetOf(ex) {
  const load = OVERRIDE[ex?.name] ?? muscleLoad(ex);
  return Object.entries(load).map(([m, v]) => ({ m, part: PART_OF[m] ?? m, main: v >= 1 })).sort((a, b) => b.main - a.main);
}

export function targetTags(ex) {
  const t = targetOf(ex);
  if (!t.length) return '';
  return `<span class="tgt">${t.map((x) => `<span class="${x.main ? 'main' : 'sub'}" style="--c:${PART_COLOR[x.part] ?? '#8b95a1'}"><i></i>${x.m}</span>`).join('')}</span>`;
}

// 횟수 세는 법: 한쪽씩 하는 종목은 다리(팔)당 횟수, 좌우 번갈아 하는 종목은 왕복 1번 = 1회
const ONE_SIDE = /런지|스텝업|스플릿|싱글레그|원암|피스톨|사이드 플랭크/;
const ALT = /러시안 트위스트|마운틴 클라이머/;
export function countNote(ex) {
  const n = ex?.name ?? '';
  if (ALT.test(n)) return '좌우 한 번씩 = 1회';
  if (ONE_SIDE.test(n)) return ex.kind === 't' ? '한쪽씩, 시간은 한쪽 기준' : `한쪽 ${/원암/.test(n) ? '팔' : '다리'}당 횟수, 양쪽 다 하면 1세트`;
  return '';
}

// 기록 목록용: 종목 이름 앞 주동 부위 색 점
export function targetDots(ex) {
  const t = targetOf(ex).filter((x) => x.main);
  return t.length ? `<span class="tdots" title="${t.map((x) => x.m).join('·')}">${t.map((x) => `<i style="--c:${PART_COLOR[x.part] ?? '#8b95a1'}"></i>`).join('')}</span>` : '';
}
