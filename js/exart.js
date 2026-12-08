// 종목 근육 그림: Everkinetic 선화 2장(이완·수축, img/ex/, CC BY-SA 4.0)과 쓰는 근육(주·보조).
// 그림 [번호, 시작 자세]: 시작 자세는 스틱맨 애니메이션 첫 장면과 같은 쪽(r 이완, t 수축)
import { targetOf } from './target.js';

export const ART = {
  '덤벨컬': ['0224', 'r'], '해머컬': ['0227', 'r'], '인클라인 덤벨 컬': ['0214', 'r'],
  '오버헤드 트라이셉스 익스텐션': ['0198', 't'], '라잉 트라이셉스 익스텐션': ['0184', 't'], '덤벨 킥백': ['0204', 'r'],
  '덤벨 슈러그': ['0005', 'r'], '덤벨 루마니안 데드리프트': ['0107', 't'], '덤벨 런지': ['0115', 'r'],
  '벤치 원암 덤벨로우': ['0024', 'r'], '사이드 레터럴 레이즈': ['0018', 'r'], '체스트 서포티드 리어 델트 플라이': ['0032', 'r'],
  '덤벨 플라이': ['0056', 'r'], '인클라인 덤벨 플라이': ['0062', 'r'], '덤벨 벤치프레스': ['0055', 't'], '인클라인 덤벨 프레스': ['0061', 't'],
  '덤벨 풀오버': ['0046', 't'], '글루트 브릿지': ['0109', 'r'], '크런치': ['0291', 'r'], '레그 레이즈': ['0021', 't'],
  '푸시업': ['0077', 't'], '디클라인 푸시업': ['0075', 't'], '다이아몬드 푸시업': ['0188', 't'],
  // 스틱맨 없는 종목 (그림만)
  '의자 딥스': ['0162', 'r'], '슈퍼맨': ['0105', 'r'], '사이드 플랭크': ['0113', 'r'],
};

// [주로 쓰는 근육, 보조 근육] — 이름은 js/muscles.js 지도 이름. 종목 카드 부위 라벨(target.js)보다 자세히, 주동은 라벨과 맞춤
const M = (p, s = '') => [p.split(' '), s ? s.split(' ') : []];
const press = M('chest', 'triceps front_deltoids'), row = M('upper_back', 'back_deltoids biceps trapezius'), lunge = M('quadriceps', 'gluteal adductor hamstring');
const squat = M('quadriceps', 'gluteal adductor hamstring'), calf = M('calves'), bridge = M('gluteal', 'hamstring'), pushup = M('chest', 'triceps front_deltoids abs');
const fly = M('chest', 'front_deltoids'), ohp = M('front_deltoids', 'triceps trapezius'), lat = M('front_deltoids back_deltoids', 'trapezius'), rear = M('back_deltoids', 'upper_back trapezius');
export const MUSCLES = {
  '덤벨컬': M('biceps', 'forearm'), '해머컬': M('biceps forearm'), '인클라인 덤벨 컬': M('biceps', 'forearm'),
  '오버헤드 트라이셉스 익스텐션': M('triceps'), '라잉 트라이셉스 익스텐션': M('triceps'), '덤벨 킥백': M('triceps', 'back_deltoids'),
  '덤벨 슈러그': M('trapezius', 'forearm'), '덤벨 카프 레이즈': calf, '카프 레이즈': calf, '싱글레그 덤벨 카프 레이즈': calf,
  '고블릿 스쿼트': squat, '맨몸 스쿼트': squat, '점프 스쿼트': M('quadriceps', 'gluteal hamstring calves'), '월 싯': M('quadriceps', 'gluteal'),
  '덤벨 루마니안 데드리프트': M('hamstring gluteal', 'lower_back forearm'),
  '덤벨 런지': lunge, '맨몸 런지': lunge, '리버스 런지': lunge, '덤벨 불가리안 스플릿 스쿼트': lunge, '맨몸 불가리안 스플릿 스쿼트': lunge, '덤벨 스텝업': lunge,
  '덤벨 벤트오버 로우': row, '원암 덤벨로우': row, '벤치 원암 덤벨로우': row, '체스트 서포티드 로우': row,
  '사이드 레터럴 레이즈': lat, '인클라인 사이드 레터럴 레이즈': lat, '벤트오버 리어 델트 플라이': rear, '체스트 서포티드 리어 델트 플라이': rear,
  '덤벨 플라이': fly, '인클라인 덤벨 플라이': fly, '덤벨 플로어 플라이': fly,
  '덤벨 숄더프레스': ohp, '시티드 덤벨 숄더프레스': ohp, '아놀드 프레스': ohp,
  '덤벨 벤치프레스': press, '덤벨 플로어 프레스': press, '인클라인 덤벨 프레스': press, '덤벨 풀오버': M('chest upper_back', 'triceps'),
  '덤벨 힙 쓰러스트': bridge, '글루트 브릿지': bridge, '싱글레그 글루트 브릿지': bridge,
  '덤벨 러시안 트위스트': M('obliques', 'abs'), '크런치': M('abs', 'obliques'), '디클라인 싯업': M('abs', 'obliques'), '레그 레이즈': M('abs', 'obliques'),
  '플랭크': M('abs', 'obliques front_deltoids'), '무릎 AB 롤아웃': M('abs', 'obliques upper_back triceps'),
  '푸시업': pushup, '니 푸시업': pushup, '디클라인 푸시업': pushup, '아처 푸시업': pushup, '다이아몬드 푸시업': M('triceps chest', 'front_deltoids'),
  '의자 딥스': M('triceps', 'chest front_deltoids'), '슈퍼맨': M('lower_back', 'gluteal hamstring'), '사이드 플랭크': M('obliques', 'abs gluteal'),
};

// 표에 없는 종목(직접 추가한 것 등)은 부위 라벨에서
const TAG = { 가슴: 'chest', 등: 'upper_back', 대퇴사두: 'quadriceps', 둔근: 'gluteal', 햄스트링: 'hamstring', 종아리: 'calves', 전면어깨: 'front_deltoids', 측면어깨: 'front_deltoids back_deltoids', 후면어깨: 'back_deltoids', 이두: 'biceps', 삼두: 'triceps', 코어: 'abs obliques' };
export function musclesOf(ex) {
  if (MUSCLES[ex?.name]) return MUSCLES[ex.name];
  const t = targetOf(ex), pick = (main) => t.filter((x) => x.main === main && TAG[x.m]).flatMap((x) => TAG[x.m].split(' '));
  return t.length ? [pick(true), pick(false)] : null;
}

export const hasArt = (name) => !!ART[name];
// 시작 자세 그림 위에 반대 자세 그림을 겹쳐 두고, 위 그림 투명도로 오감
export function artHtml(name) {
  const [id, start] = ART[name];
  const other = start === 'r' ? 't' : 'r';
  return `<div class="ex-art"><img src="img/ex/${id}-${start}.svg" alt="" decoding="async"><img src="img/ex/${id}-${other}.svg" alt="" decoding="async" style="opacity:0"></div>`;
}
