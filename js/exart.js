// 종목 근육 그림: Everkinetic 선화 2장(이완·수축, img/ex/, CC BY-SA 4.0)과 쓰는 근육(주·보조). g로 시작하는 번호는 직접 그린 것(js/exgen.js).
// 그림 [번호, 시작 자세]: 시작 자세는 스틱맨 애니메이션 첫 장면과 같은 쪽(r 이완, t 수축)
import { targetOf } from './target.js';
import { GEN_ART, GEN_HEAT } from './exgen.js';

export const ART = {
  '덤벨컬': ['0224', 'r'], '해머컬': ['0227', 'r'], '인클라인 덤벨 컬': ['0214', 'r'],
  '오버헤드 트라이셉스 익스텐션': ['0198', 't'], '라잉 트라이셉스 익스텐션': ['0184', 't'], '덤벨 킥백': ['0204', 'r'],
  '덤벨 슈러그': ['0005', 'r'], '덤벨 루마니안 데드리프트': ['0107', 't'], '덤벨 런지': ['0115', 'r'],
  '벤치 원암 덤벨로우': ['0024', 'r'], '사이드 레터럴 레이즈': ['0018', 'r'], '체스트 서포티드 리어 델트 플라이': ['0032', 'r'],
  '덤벨 플라이': ['0056', 'r'], '인클라인 덤벨 플라이': ['0062', 'r'], '덤벨 벤치프레스': ['0055', 't'], '인클라인 덤벨 프레스': ['0061', 't'],
  '덤벨 풀오버': ['0046', 't'], '글루트 브릿지': ['0109', 'r'], '크런치': ['0291', 'r'], '레그 레이즈': ['0021', 't'],
  '푸시업': ['0077', 't'], '디클라인 푸시업': ['0075', 't'], '다이아몬드 푸시업': ['0188', 't'],
  // 장비나 자세가 조금 달라도 같은 움직임이면 같은 그림 (사용자: 스틱맨보다 선화)
  '덤벨 숄더프레스': ['0038', 't'], '시티드 덤벨 숄더프레스': ['0031', 't'], '아놀드 프레스': ['0031', 't'],
  '고블릿 스쿼트': ['0152', 't'], '맨몸 스쿼트': ['0130', 't'], '점프 스쿼트': ['0130', 't'],
  '맨몸 런지': ['0115', 'r'], '리버스 런지': ['0129', 'r'], '덤벨 스텝업': ['0137', 't'],
  '디클라인 싯업': ['0292', 't'], '니 푸시업': ['0077', 't'], '아처 푸시업': ['0077', 't'], '무릎 AB 롤아웃': ['0286', 'r'],
  '덤벨 벤트오버 로우': ['0024', 'r'], '원암 덤벨로우': ['0024', 'r'], '벤트오버 리어 델트 플라이': ['0032', 'r'], '인클라인 사이드 레터럴 레이즈': ['0018', 'r'],
  '덤벨 플로어 프레스': ['0055', 't'], '덤벨 플로어 플라이': ['0056', 'r'], '덤벨 힙 쓰러스트': ['0109', 'r'], '싱글레그 글루트 브릿지': ['0109', 'r'],
  // 스틱맨 없는 종목 (그림만)
  '의자 딥스': ['0162', 'r'], '슈퍼맨': ['0105', 'r'], '사이드 플랭크': ['0113', 'r'],
  ...GEN_ART, // 직접 그린 그림 (scripts/gen-art.mjs)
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

// 근육 위치 (그림 좌표): [그림 크기, 이완 장면, 수축 장면]. '근육:모양 모양|...'
// 모양 e중심x,y,반지름x,y,회전 / s시작x,y,끝x,y,굵기(팔다리처럼 길쭉한 것). delt = 어깨(앞·뒤 공통)
const HEAT = {
  ...GEN_HEAT,
  '0005': ['153 275', 'trapezius:s40,47,30,52,6 s62,47,74,52,6|forearm:s25,100,27,130,6 s93,100,98,125,6', 'trapezius:s42,45,30,49,7 s62,45,74,49,7|forearm:s25,98,27,128,6 s93,98,98,123,6'],
  '0018': ['246 275', 'delt:e92,70,7,9,0 e146,70,7,9,0|trapezius:s104,58,96,62,4 s132,58,140,62,4', 'delt:e100,72,8,8,0 e150,66,8,8,0|trapezius:s112,62,103,66,4 s138,62,147,64,4'],
  '0021': ['230 200', 'abs:e150,135,14,5,-15|obliques:e150,140,12,3,-15', 'abs:e150,140,14,5,-10|obliques:e150,145,12,3,-10'],
  '0024': ['222 225', 'upper_back:e110,58,22,9,-10|trapezius:e135,45,10,5,-10|delt:e95,60,8,8,0|biceps:s115,70,122,118,6', 'upper_back:e115,58,22,9,-10|trapezius:e140,45,10,5,-10|delt:e102,50,8,8,0|biceps:s100,45,108,75,7'],
  '0031': ['207 275', 'delt:e72,118,8,7,0 e110,105,8,7,0|triceps:s60,125,50,135,6 s115,110,120,95,6|trapezius:e92,100,8,4,-20', 'delt:e52,100,7,7,0 e100,95,7,7,0|triceps:s50,95,48,65,6 s103,92,110,60,6|trapezius:e78,92,8,4,-20'],
  '0032': ['215 250', 'delt:e70,65,9,8,0 e115,60,8,8,0|upper_back:e105,50,20,8,-10|trapezius:e122,42,10,4,-10', 'delt:e72,58,8,7,0 e142,58,8,7,0|upper_back:e110,52,22,8,-5|trapezius:e125,45,10,4,0'],
  '0038': ['175 300', 'delt:e66,103,8,7,0|triceps:s52,108,40,120,6|trapezius:s80,98,70,100,4', 'delt:e72,103,7,8,0|triceps:s62,95,56,62,6|trapezius:s82,100,72,102,4'],
  '0046': ['276 225', 'chest:e120,110,22,9,5|upper_back:e120,130,18,6,10|triceps:s160,115,178,150,7', 'chest:e115,112,22,9,5|upper_back:e120,130,16,6,10|triceps:s148,120,150,75,7 s165,120,168,80,6'],
  '0055': ['207 275', 'chest:e85,118,20,9,-15|triceps:s45,135,62,125,7 s100,118,115,110,7|delt:e62,122,7,7,0 e102,112,7,7,0', 'chest:e85,122,18,9,-10|triceps:s58,108,55,75,7 s100,108,105,75,7|delt:e62,112,7,7,0 e100,110,7,7,0'],
  '0056': ['263 275', 'chest:e115,105,20,10,20|delt:e82,108,7,7,0 e140,95,7,7,0', 'chest:e115,108,18,10,20|delt:e98,94,7,7,0 e132,96,7,7,0'],
  '0061': ['263 275', 'chest:e115,112,18,9,20|triceps:s92,112,68,118,7 s120,102,135,92,7|delt:e95,108,7,7,0 e125,100,7,7,0', 'chest:e110,112,15,10,30|triceps:s88,100,86,70,7 s112,100,118,70,7|delt:e90,95,7,7,0 e115,95,7,7,0'],
  '0062': ['263 275', 'chest:e115,108,18,9,20|delt:e85,112,7,7,0 e140,100,7,7,0', 'chest:e110,112,15,10,30|delt:e90,92,7,7,0 e120,92,7,7,0'],
  '0075': ['241 225', 'chest:e78,130,16,7,-20|triceps:s100,120,102,150,7|delt:e100,115,7,7,0|abs:e125,105,14,5,-30', 'chest:e70,82,14,6,-5|triceps:s95,85,100,125,7 s40,90,35,115,5|delt:e95,80,7,7,0|abs:e125,78,14,5,-5'],
  '0077': ['241 225', 'chest:e75,135,16,7,-10|triceps:s100,128,103,155,7|delt:e95,125,7,7,0|abs:e115,128,14,5,-10', 'chest:e65,105,14,6,0|triceps:s90,105,95,140,7 s40,105,35,128,5|delt:e88,100,7,7,0|abs:e115,100,14,5,0'],
  '0105': ['300 100', 'lower_back:e168,58,12,4,0|gluteal:e140,57,10,5,0|hamstring:s95,62,130,62,6', 'lower_back:e165,57,12,4,0|gluteal:e135,54,10,5,0|hamstring:s95,54,128,56,6'],
  '0107': ['162 275', 'hamstring:s128,135,118,190,9|gluteal:e132,122,10,12,0|lower_back:e110,112,14,6,0|forearm:s70,150,72,195,5', 'hamstring:s80,165,82,200,7|gluteal:e80,145,7,10,0|lower_back:e80,120,5,10,0|forearm:s98,120,100,145,5'],
  '0109': ['218 125', 'gluteal:e108,100,10,7,0|hamstring:s112,92,135,62,7', 'gluteal:e110,70,10,7,-30|hamstring:s120,65,145,50,7'],
  '0113': ['277 150', 'obliques:e170,75,18,6,-5|abs:e175,70,14,4,-5|gluteal:e130,75,10,7,0', 'obliques:e175,70,18,6,-10|abs:e180,64,14,4,-10|gluteal:e135,68,10,7,-10'],
  '0115': ['184 275', 'quadriceps:s45,165,42,205,9 s72,165,78,205,9|adductor:s55,175,52,200,4 s63,175,66,200,4', 'quadriceps:s75,185,150,190,10 s56,192,50,232,9|adductor:s70,195,90,200,4'],
  '0129': ['184 275', 'quadriceps:s45,165,42,205,9 s72,165,78,205,9|adductor:s55,175,52,200,4 s63,175,66,200,4', 'quadriceps:s75,185,150,190,10 s56,192,50,232,9|adductor:s70,195,90,200,4'],
  '0130': ['194 300', 'quadriceps:s92,208,112,225,9 s105,205,125,222,8|gluteal:e75,212,8,9,0|calves:s95,240,98,265,5', 'quadriceps:s71,186,72,222,8 s100,186,101,222,8|adductor:s82,190,80,216,4 s92,190,94,216,4|calves:s70,250,72,270,5 s108,250,110,270,5'],
  '0137': ['185 300', 'quadriceps:s55,155,52,185,8 s75,155,80,185,8|adductor:s62,160,60,180,3', 'quadriceps:s72,145,115,145,9 s52,155,50,190,8|adductor:s70,152,95,155,3'],
  '0152': ['167 250', 'quadriceps:s58,165,35,172,9 s105,165,125,170,9|adductor:s65,175,55,185,4 s98,175,108,185,4', 'quadriceps:s60,160,50,205,8 s100,160,115,205,8|adductor:s70,170,62,200,4 s92,170,100,200,4'],
  '0162': ['284 208', 'triceps:s232,92,238,130,7|chest:e200,100,14,6,0|delt:e222,90,7,7,0', 'triceps:s230,72,235,108,7|chest:e195,85,12,6,0|delt:e225,70,7,7,0'],
  '0184': ['225 222', 'triceps:s128,100,136,72,8 s145,100,152,72,7', 'triceps:s130,100,128,68,8 s148,100,150,68,7'],
  '0188': ['241 225', 'chest:e75,132,16,7,-10|triceps:s90,135,80,150,6|delt:e90,128,7,7,0|abs:e115,125,14,5,-10', 'chest:e65,85,14,6,0|triceps:s72,90,68,125,6 s85,90,80,125,6|delt:e75,82,7,7,0|abs:e115,85,14,5,0'],
  '0198': ['227 300', 'triceps:s80,60,80,95,8 s140,60,138,90,8', 'triceps:s80,45,80,95,8 s132,45,135,95,8'],
  '0204': ['222 225', 'triceps:s112,48,88,52,8|delt:e115,46,8,7,0', 'triceps:s108,52,80,52,8|delt:e113,48,8,7,0'],
  '0214': ['180 250', 'biceps:s118,65,120,100,8 s98,65,85,78,7|forearm:s122,102,124,130,6 s85,78,70,72,6', 'biceps:s118,65,126,92,8 s92,66,86,95,7|forearm:s128,95,124,78,6 s86,96,84,110,5'],
  '0224': ['221 275', 'biceps:s72,80,72,115,7 s133,82,137,120,7|forearm:s68,122,66,150,6 s140,125,146,142,6', 'biceps:s75,75,77,108,9 s128,75,134,93,8|forearm:s82,112,88,92,6 s138,92,150,78,6'],
  '0227': ['221 275', 'biceps:s72,80,72,115,7 s133,82,137,120,7|forearm:s68,122,66,150,6 s140,125,146,142,6', 'biceps:s70,72,70,105,8 s120,72,128,100,8|forearm:s75,105,85,88,6 s130,100,128,80,6'],
  '0286': ['317 250', 'abs:e150,95,15,6,20|obliques:e150,100,12,4,20|upper_back:e140,65,15,6,15|triceps:s95,80,90,120,5', 'abs:e140,125,20,5,5|obliques:e140,128,16,3,5|upper_back:e130,108,18,5,5|triceps:s115,130,100,155,5'],
  '0291': ['236 125', 'abs:e75,85,18,6,0|obliques:e75,92,16,4,0', 'abs:e85,85,16,7,-10|obliques:e85,90,14,4,-10'],
  '0292': ['250 200', 'abs:e110,112,18,6,-25|obliques:e108,118,15,4,-25', 'abs:e125,85,7,18,-10|obliques:e120,90,6,15,-10'],
};

export const hasArt = (name) => !!ART[name];
// 근육 히트맵: 쓰는 근육 위치에 번진 색 (주동 빨강, 보조 주황)
function heat(id, k, [prim, sec]) {
  const [size, r, t] = HEAT[id];
  const has = (l, m) => l.includes(m) || (m === 'delt' && l.some((x) => x.endsWith('_deltoids')));
  const shapes = (k === 'r' ? r : t).split('|').flatMap((part) => {
    const [m, list] = part.split(':'), lv = has(prim, m) ? 1 : has(sec, m) ? 2 : 0;
    if (!lv) return [];
    return list.split(' ').map((sh) => {
      const v = sh.slice(1).split(',').map(Number);
      let [cx, cy, rx, ry, rot] = v;
      if (sh[0] === 's') { const [x1, y1, x2, y2, w] = v; cx = (x1 + x2) / 2; cy = (y1 + y2) / 2; rx = Math.hypot(x2 - x1, y2 - y1) / 2 + w / 2; ry = w * 0.65; rot = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI; }
      return `<ellipse cx="${cx}" cy="${cy}" rx="${+rx.toFixed(1)}" ry="${+ry.toFixed(1)}" transform="rotate(${+rot.toFixed(1)} ${cx} ${cy})" fill="var(${lv === 1 ? '--danger' : '--warn'})"${lv === 2 ? ' fill-opacity=".75"' : ''}/>`;
    });
  });
  return shapes.length ? `<svg class="heat" viewBox="0 0 ${size}" aria-hidden="true">${shapes.join('')}</svg>` : '';
}

// 시작 자세(fa)와 반대 자세(fb) 그림·히트맵을 겹쳐 두고 --p(0~1)로 오감
export function artHtml(name, mus = MUSCLES[name]) {
  const [id, start] = ART[name], other = start === 'r' ? 't' : 'r';
  const frame = (k, cls) => `${mus ? heat(id, k, mus).replace('class="heat"', `class="heat ${cls}"`) : ''}<img class="${cls}" src="img/ex/${id}-${k}.svg" alt="" decoding="async">`;
  return `<div class="ex-art" style="--p:0">${frame(start, 'fa')}${frame(other, 'fb')}</div>`;
}
