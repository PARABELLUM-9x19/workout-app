// 재료 단위 영양 계산 (순수 함수): 재료 조정 화면에서 −/＋로 양을 바꾸면 합계를 바로 다시 계산
// 영양표: 생재료 100g당 평균 근사값 [이름, 별칭, kcal, 단백질, 탄수, 지방, 수분%, 단위 무게(g)]
// 더 구체적인 이름이 위에 와야 함 (첫 번째로 맞는 걸 씀. 예: 계란흰자 → 흰자, 닭가슴살 소시지 → 소시지)
const T = [
  // ---- 운동하는 사람들이 자주 먹는 재료 (100g당 평균 근사값. 이름만 같아야 잡히는 건 별칭 없음) ----
  ['블루베리', ['블루베리'], 57, 0.7, 14.5, 0.3, 84, { 줌: 50 }],
  ['딸기', ['딸기'], 32, 0.7, 7.7, 0.3, 91, { 개: 15 }],
  ['라즈베리', ['라즈베리'], 52, 1.2, 12, 0.7, 86, { 줌: 40 }],
  ['믹스베리', ['믹스베리', '혼합베리'], 50, 0.8, 12, 0.3, 86, { 줌: 50 }],
  ['포도', ['포도', '샤인머스켓'], 69, 0.7, 18, 0.2, 81, { 송이: 300 }],
  ['오렌지', ['오렌지'], 47, 0.9, 12, 0.1, 87, { 개: 150 }],
  ['귤', ['귤', '감귤', '한라봉', '천혜향'], 45, 0.7, 11.5, 0.1, 88, { 개: 80 }],
  ['수박', ['수박'], 30, 0.6, 7.6, 0.2, 91, {}],
  ['파인애플', ['파인애플'], 50, 0.5, 13, 0.1, 86, {}],
  ['망고', ['망고'], 60, 0.8, 15, 0.4, 83, { 개: 200 }],
  ['복숭아', ['복숭아'], 39, 0.9, 10, 0.3, 89, { 개: 150 }],
  ['체리', ['체리'], 63, 1, 16, 0.2, 82, {}],
  ['건포도', ['건포도', '레이즌'], 299, 3.1, 79, 0.5, 15, { 줌: 30 }],
  ['아몬드', [], 579, 21, 22, 50, 4, { 줌: 25, 개: 1.2 }],
  ['호두', [], 654, 15, 14, 65, 4, { 줌: 25, 개: 4 }],
  ['캐슈넛', ['캐슈'], 553, 18, 30, 44, 5, { 줌: 25 }],
  ['땅콩', [], 567, 26, 16, 49, 6, { 줌: 25 }],
  ['피스타치오', ['피스타치오'], 560, 20, 27, 45, 4, { 줌: 25 }],
  ['마카다미아', ['마카다미아'], 718, 8, 14, 76, 1, { 줌: 25 }],
  ['해바라기씨', ['해바라기씨'], 584, 21, 20, 51, 5, { 큰술: 9 }],
  ['호박씨', ['호박씨'], 559, 30, 11, 49, 5, { 큰술: 9 }],
  ['치아씨드', ['치아씨드', '치아씨'], 486, 17, 42, 31, 6, { 큰술: 12 }],
  ['아마씨', ['아마씨', '플랙스씨드'], 534, 18, 29, 42, 7, { 큰술: 10 }],
  ['퀴노아', ['퀴노아'], 368, 14, 64, 6, 13, {}],
  ['곤약', ['곤약', '실곤약'], 5, 0, 2, 0, 97, {}],
  ['옥수수', ['옥수수'], 96, 3.4, 21, 1.5, 73, { 개: 200, 캔: 150 }],
  ['단호박', ['단호박'], 40, 1.4, 9.5, 0.1, 88, {}],
  ['콘플레이크', ['콘플레이크', '시리얼'], 357, 7.5, 84, 0.4, 3, { 컵: 30 }],
  ['그래놀라', ['그래놀라', '뮤즐리'], 471, 10, 64, 20, 4, { 컵: 60 }],
  ['아스파라거스', ['아스파라거스'], 20, 2.2, 3.9, 0.1, 93, {}],
  ['콜리플라워', ['콜리플라워'], 25, 1.9, 5, 0.3, 92, {}],
  ['가지', ['가지'], 25, 1, 6, 0.2, 92, { 개: 150 }],
  ['셀러리', ['셀러리', '샐러리'], 14, 0.7, 3, 0.2, 95, {}],
  ['무', [], 18, 0.6, 4, 0.1, 94, {}],
  ['연근', ['연근'], 74, 2.6, 17, 0.1, 80, {}],
  ['우엉', ['우엉'], 72, 1.5, 17, 0.1, 80, {}],
  ['비트', ['비트'], 43, 1.6, 10, 0.2, 88, { 개: 150 }],
  ['병아리콩', ['병아리콩', '렌틸', '렌틸콩'], 164, 8.9, 27, 2.6, 60, { 캔: 200 }],
  ['완두콩', ['완두콩', '완두'], 81, 5, 14, 0.4, 79, {}],
  ['에다마메', ['에다마메', '풋콩'], 121, 11, 9, 5, 73, {}],
  ['템페', ['템페'], 192, 20, 8, 11, 60, {}],
  ['대구', ['대구', '명태', '동태'], 82, 18, 0, 0.7, 81, {}],
  ['훈제연어', ['훈제연어', '스모크연어'], 117, 18, 0, 4.3, 70, {}],
  ['틸라피아', ['틸라피아'], 96, 20, 0, 1.7, 78, {}],
  ['크림치즈', ['크림치즈'], 342, 6, 4, 34, 54, { 큰술: 15 }],
  ['생크림', ['생크림', '휘핑크림'], 340, 2.8, 2.8, 36, 57, { 큰술: 15 }],
  ['다크초콜릿', ['다크초콜릿', '초콜릿'], 598, 7.8, 46, 43, 1, { 개: 5 }],
  ['코코아파우더', ['코코아', '카카오파우더'], 228, 20, 58, 14, 3, { 큰술: 6 }],
  ['머스타드', ['머스타드'], 66, 4, 6, 4, 80, { 큰술: 15 }],
  ['스리라차', ['스리라차', '핫소스', '타바스코'], 93, 2, 19, 1, 75, { 큰술: 17 }],
  ['발사믹식초', ['발사믹'], 88, 0.5, 17, 0, 76, { 큰술: 16 }],
  ['토마토소스', ['토마토소스', '파스타소스', '토마토페이스트'], 50, 1.5, 9, 1, 85, { 큰술: 15 }],
  ['올리브', ['올리브'], 115, 0.8, 6, 11, 75, {}],
  ['커피', ['커피', '아메리카노'], 1, 0.1, 0, 0, 99, { 컵: 240 }],
  ['제로음료', ['제로콜라', '제로사이다', '탄산수'], 0, 0, 0, 0, 100, { 캔: 250 }],
  ['코코넛워터', ['코코넛워터'], 19, 0.7, 3.7, 0.2, 95, { 컵: 240 }],
  ['닭가슴살 소시지', ['소시지', '비엔나'], 140, 15, 5, 6, 65, { 개: 70 }],
  ['달걀 흰자', ['흰자'], 48, 10.5, 0.7, 0.1, 88, { 개: 33 }],
  ['달걀', ['계란', '달걀', '메추리알'], 145, 12.4, 0.7, 10, 76, { 개: 50 }],
  ['닭가슴살', ['닭가슴살', '닭가슴', '닭안심'], 109, 23, 0, 1.2, 75, { 팩: 100, 개: 100, 덩이: 100 }],
  // 닭다리살: 껍질 뺀 생고기 기준 약 120~130kcal/100g (농진청·식약처 식품성분표 대략치, 추정). 껍질 붙으면 ~200
  ['닭다리살', ['닭다리', '닭정육', '닭고기', '닭'], 125, 19.5, 0, 5, 74, { 개: 100 }],
  ['소고기 우삼겹', ['우삼겹', '차돌박이'], 370, 14, 0, 35, 50, {}],
  ['소고기 등심', ['등심', '채끝', '차돌', '갈비살', '부채살'], 280, 17, 0, 23, 58, {}],
  ['소고기', ['소고기', '쇠고기', '우둔', '홍두깨', '양지', '사태', '다짐육', '다진고기'], 170, 20, 0, 10, 68, {}],
  ['삼겹살', ['삼겹', '대패', '오겹'], 330, 17, 0, 29, 52, {}],
  ['돼지 목살', ['목살', '항정'], 230, 17, 0, 18, 64, {}],
  ['돼지 안심', ['안심', '등심(돼지)'], 115, 22, 0, 2.5, 73, {}],
  ['돼지고기', ['돼지', '앞다리', '뒷다리', '제육', '불고기'], 180, 19, 0, 11, 68, {}],
  ['베이컨', ['베이컨'], 400, 13, 1, 38, 40, { 장: 15, 줄: 15 }],
  ['햄', ['햄', '스팸'], 300, 13, 3, 26, 55, { 장: 20 }],
  ['연어', ['연어'], 200, 20, 0, 13, 66, {}],
  ['참치캔', ['참치'], 120, 25, 0, 2, 70, { 캔: 100, 개: 100 }],
  ['고등어', ['고등어'], 200, 19, 0, 13, 66, {}],
  ['새우', ['새우', '칵테일새우'], 85, 19, 0, 0.6, 79, { 마리: 15, 개: 15 }],
  ['오징어', ['오징어', '한치', '낙지', '쭈꾸미', '주꾸미'], 85, 18, 1, 1, 80, { 마리: 250 }],
  ['맛살', ['맛살', '게살'], 95, 8, 14, 0.5, 75, { 개: 20 }],
  ['어묵', ['어묵', '오뎅'], 135, 9, 15, 4, 70, { 장: 30 }],
  ['연두부', ['연두부', '순두부'], 50, 5, 2, 2.7, 89, { 팩: 250, 개: 250 }],
  ['두부', ['두부'], 84, 9, 2, 5, 85, { 모: 300, 팩: 300 }],
  ['그릭요거트', ['그릭'], 97, 9, 4, 5, 81, { 컵: 100, 개: 100 }],
  ['요거트', ['요거트', '요구르트'], 65, 3.5, 6, 3, 85, { 컵: 100, 개: 85 }],
  ['아몬드 우유', ['아몬드우유', '아몬드브리즈', '오트밀크', '귀리우유'], 18, 0.5, 2, 1.2, 96, { 컵: 200, 팩: 190 }],
  ['저지방 우유', ['저지방'], 46, 3.4, 5, 1.2, 90, { 컵: 200, 팩: 200 }],
  ['두유', ['두유'], 58, 3.2, 4.7, 2.6, 88, { 컵: 200, 팩: 190, 개: 190 }],
  ['우유', ['우유'], 65, 3.2, 4.8, 3.7, 88, { 컵: 200, 팩: 200 }],
  ['코티지 치즈', ['코티지', '리코타'], 98, 11, 3.4, 4.3, 79, {}],
  ['모짜렐라', ['모짜렐라', '모차렐라', '피자치즈'], 280, 22, 3, 20, 50, { 줌: 20 }],
  ['치즈', ['치즈', '파마산'], 310, 18, 2, 25, 45, { 장: 20 }],
  ['프로틴 파우더', ['프로틴', '단백질파우더', '단백질보충제', '보충제', '웨이'], 390, 78, 10, 5, 5, { 스쿱: 30, 개: 30 }],
  ['현미밥', ['현미밥', '잡곡밥', '곤약밥'], 148, 3.1, 31, 1.1, 60, { 공기: 210, 개: 210 }],
  ['밥', ['밥', '햇반'], 150, 2.7, 33, 0.3, 60, { 공기: 210, 개: 210 }],
  ['쌀', ['쌀', '현미'], 360, 6.7, 79, 0.6, 12, { 컵: 160 }],
  ['오트밀', ['오트', '귀리', '오트밀'], 380, 13, 67, 7, 10, {}],
  ['통밀빵', ['통밀빵', '호밀빵', '깜빠뉴'], 250, 10, 45, 3.5, 35, { 장: 35 }],
  ['또띠아', ['또띠아', '토르티야', '랩'], 300, 8, 50, 7, 30, { 장: 40, 개: 40 }],
  ['베이글', ['베이글'], 260, 10, 51, 1.5, 33, { 개: 100 }],
  ['식빵', ['식빵', '빵'], 270, 9, 49, 4, 35, { 장: 35, 개: 35 }],
  ['고구마', ['고구마'], 130, 1.4, 31, 0.2, 66, { 개: 150 }],
  // 아래 줄은 별칭 때문에 엉뚱한 재료(감자전분→감자 75kcal, 우삼겹→돼지 삼겹살 등)로 잡히던 걸 바로잡은 값. 식품성분표 대략치(추정)
  ['전분', ['전분', '감자전분', '옥수수전분', '타피오카'], 350, 0.2, 86, 0.1, 13, { 큰술: 9 }],
  ['카레가루', ['카레가루', '카레분말'], 440, 8, 55, 20, 5, { 큰술: 7 }],
  ['감자', ['감자'], 75, 2, 17, 0.1, 80, { 개: 150 }],
  ['바나나', ['바나나'], 90, 1.1, 23, 0.3, 75, { 개: 100 }],
  ['파스타면', ['파스타', '스파게티', '펜네', '면(건)'], 370, 13, 75, 1.5, 10, { 인분: 100 }],
  // 아래 줄은 재료표에 없어서 영양이 0으로 나오던 것: 식품성분표·제품 라벨 대략치 (추정, 원본 표로 확인 못 함)
  ['닭날개', ['닭날개', '닭윙'], 200, 18, 0, 14, 67, { 개: 40 }],
  ['만두', ['만두'], 200, 8, 25, 7, 55, { 개: 25 }],
  ['라면', ['라면'], 420, 9, 64, 15, 5, { 봉: 120, 개: 120 }],
  ['소면', ['소면', '국수'], 356, 10, 75, 1, 12, { 인분: 100 }],
  ['연유', ['연유'], 321, 8, 54, 8.7, 27, { 큰술: 20 }],
  ['두반장', ['두반장'], 60, 3, 8, 2, 70, { 큰술: 18 }],
  ['우동면', ['우동', '칼국수', '생면'], 105, 2.6, 22, 0.4, 75, { 개: 200, 봉: 200 }],
  ['당면', ['당면'], 350, 0.1, 86, 0.1, 13, {}],
  ['떡', ['떡'], 230, 4, 51, 0.5, 45, {}],
  ['양파', ['양파'], 37, 1, 8.5, 0.1, 90, { 개: 200 }],
  ['대파', ['파', '쪽파'], 30, 1.5, 6, 0.3, 90, { 대: 100, 개: 100 }],
  ['마늘', ['마늘'], 125, 6, 27, 0.2, 60, { 쪽: 5, 개: 5, 톨: 5 }],
  ['생강', ['생강'], 80, 1.8, 18, 0.8, 79, { 쪽: 5 }],
  ['양배추', ['양배추'], 30, 1.3, 6, 0.1, 92, {}],
  ['브로콜리', ['브로콜리'], 34, 2.8, 7, 0.4, 89, { 개: 300, 송이: 300 }],
  ['시금치', ['시금치'], 27, 2.9, 3.6, 0.4, 91, {}],
  ['버섯', ['버섯', '느타리', '새송이', '양송이', '표고', '팽이'], 30, 3, 5, 0.3, 90, { 개: 50, 봉: 150 }],
  ['당근', ['당근'], 35, 0.9, 8, 0.2, 89, { 개: 150 }],
  ['애호박', ['호박'], 25, 1.2, 5, 0.2, 93, { 개: 300 }],
  ['오이', ['오이'], 15, 0.7, 3, 0.1, 95, { 개: 200 }],
  ['방울토마토', ['방울'], 25, 1, 5, 0.2, 92, { 개: 15 }],
  ['토마토', ['토마토'], 18, 0.9, 3.9, 0.2, 94, { 개: 150 }],
  ['파프리카', ['파프리카', '피망'], 30, 1, 6, 0.3, 92, { 개: 150 }],
  ['고추', ['고추', '청양'], 30, 2, 6, 0.4, 90, { 개: 10 }],
  ['콩나물', ['콩나물', '숙주'], 25, 3, 4, 0.5, 92, { 봉: 300 }],
  ['김치', ['김치'], 30, 2, 5, 0.5, 88, {}],
  ['잎채소', ['상추', '양상추', '샐러드', '채소', '로메인', '케일', '깻잎', '부추', '루꼴라', '청경채', '배추'], 18, 1.5, 3, 0.2, 93, { 장: 5, 줌: 30 }],
  ['아보카도', ['아보카도'], 160, 2, 8.5, 15, 73, { 개: 140 }],
  ['사과', ['사과'], 52, 0.3, 14, 0.2, 85, { 개: 200 }],
  ['베리', ['블루베리', '딸기', '베리'], 57, 0.7, 14, 0.3, 84, { 줌: 50 }],
  ['키위', ['키위'], 60, 1, 14, 0.5, 83, { 개: 80 }],
  ['땅콩버터', ['땅콩버터', '피넛버터'], 590, 25, 20, 50, 1, { 큰술: 16 }],
  ['견과', ['아몬드', '견과', '호두', '땅콩', '캐슈', '피스타치오'], 600, 20, 20, 52, 4, { 줌: 20, 개: 1.2 }],
  ['버터', ['버터'], 717, 0.9, 0.1, 81, 16, { 큰술: 14 }],
  ['식용유', ['올리브유', '오일', '기름', '참기름', '들기름', '식용유', '카놀라', '아보카도유'], 884, 0, 0, 100, 0, { 큰술: 13, 작은술: 4.5 }],
  ['마요네즈', ['마요'], 680, 1, 1, 75, 15, { 큰술: 14 }],
  ['간장', ['간장'], 60, 6, 8, 0, 70, { 큰술: 18, 작은술: 6 }],
  ['고추장', ['고추장'], 220, 4, 45, 2, 40, { 큰술: 18 }],
  ['된장', ['된장', '쌈장'], 190, 12, 20, 6, 50, { 큰술: 18 }],
  ['고춧가루', ['고춧가루'], 300, 12, 55, 6, 10, { 큰술: 7, 작은술: 2.5 }],
  ['굴소스', ['굴소스'], 120, 2, 25, 0.3, 60, { 큰술: 18 }],
  ['케첩', ['케첩', '케찹'], 110, 1.5, 26, 0.2, 68, { 큰술: 17 }],
  ['알룰로스', ['알룰로스', '스테비아', '에리스리톨', '스위트너', '제로슈가'], 20, 0, 5, 0, 30, { 큰술: 15 }],
  ['꿀', ['꿀', '올리고당', '물엿', '조청', '메이플', '시럽'], 300, 0.3, 80, 0, 20, { 큰술: 20, 작은술: 7 }],
  ['설탕', ['설탕'], 387, 0, 100, 0, 0, { 큰술: 12, 작은술: 4 }],
  ['맛술', ['맛술', '미림', '청주', '소주'], 230, 0.3, 40, 0, 50, { 큰술: 15 }],
  ['식초', ['식초', '레몬즙'], 20, 0, 1, 0, 94, { 큰술: 15 }],
  ['참깨', ['깨'], 570, 18, 26, 50, 5, { 큰술: 8 }],
  ['밀가루', ['밀가루', '부침가루', '튀김가루', '빵가루'], 350, 8, 75, 1, 12, { 큰술: 9, 컵: 120 }],
  ['김', ['김'], 400, 40, 40, 3, 3, { 장: 2 }],
  ['육수', ['육수', '다시', '스톡', '치킨스톡'], 5, 0.5, 0.5, 0.2, 98, { 개: 5 }],
  ['멸치', ['멸치'], 290, 45, 1, 8, 15, {}], // 마른 멸치 (추정)
  ['소금·후추', ['소금', '후추', '허브', '파슬리', '바질', '오레가노', '시나몬', '계피', '굴림'], 0, 0, 0, 0, 0, {}],
  ['물', ['물', '얼음'], 0, 0, 0, 0, 100, { 컵: 200 }],
];
export const INGREDIENTS = T.map(([name, alias, kcal, p, c, f, w, units]) => ({ name, alias, kcal, p, c, f, w, units }));

// 단위 → g (재료별 값이 없을 때)
const UNIT_G = { g: 1, ml: 1, cc: 1, kg: 1000, L: 1000, l: 1000, 큰술: 15, T: 15, 밥숟가락: 15, 작은술: 5, t: 5, 티스푼: 5, 컵: 200, 스쿱: 30, 줌: 20, 개: 50, 장: 20, 팩: 200, 봉: 100, 캔: 100, 쪽: 5, 공기: 210, 모: 300, 꼬집: 0.5, 대: 100, 인분: 150 };

// 자주 부르는 함수라 결과를 기억해 둠 (레시피 카드마다 재료×재고를 수백 번 비교함)
const normCache = new Map();
const norm = (s) => {
  const k = String(s ?? '');
  let v = normCache.get(k);
  if (v === undefined) { v = k.replace(/[\s()·]/g, '').toLowerCase(); normCache.set(k, v); }
  return v;
};
// 사이시옷 무시: 받침 ㅅ을 뗌 (고춧가루=고추가루, 깻잎=깨잎, 후춧가루=후추가루). 맞춤법 차이로 같은 재료가 따로 놀지 않게. 띄어쓰기는 norm이 뗌
const sp = (s) => s.replace(/[가-힣]/g, (ch) => { const c = ch.charCodeAt(0) - 0xac00; return c % 28 === 19 ? String.fromCharCode(ch.charCodeAt(0) - 19) : ch; });
const keyCache = new Map();
const key = (s) => { const n = norm(s); let v = keyCache.get(n); if (v === undefined) { v = sp(n); keyCache.set(n, v); } return v; };
const findCache = new Map();
const find0 = (n) => INGREDIENTS.find((x) => key(x.name) === n) ?? INGREDIENTS.find((x) => x.alias.some((a) => n.includes(key(a)))) ?? null;
export function findIngr(name) {
  const n = key(name);
  if (!n) return null;
  if (!findCache.has(n)) findCache.set(n, find0(n) ?? (synOf.has(n) ? find0(synOf.get(n)) : null)); // 소세지 → 소시지
  return findCache.get(n);
}
// 양 → g. 모르는 단위면 개(50g)로 침
export function gramsOf(qty, unit, ing) {
  const q = Number(qty) || 0;
  return q * (ing?.units?.[unit] ?? UNIT_G[unit] ?? 50);
}

// 재료 한 줄: { name, qty, unit, per } — per는 "qty 1"당 영양 { kcal, p, c, f, w }. 없으면 영양 모름(0으로 계산)
export function perUnit(ing, unit) {
  if (!ing) return null;
  const g = gramsOf(1, unit, ing) / 100;
  return { kcal: ing.kcal * g, p: ing.p * g, c: ing.c * g, f: ing.f * g, w: ing.w * g };
}
// mine: 라벨 값으로 넣은 내 재료 [{ name, unit, per1: { kcal, p, c, f, w }, est?, srch? }] (그 단위 1당 영양, est = 제미나이 추정, srch = 제미나이가 검색으로 찾은 값). 같은 이름·단위면 표보다 먼저
export const myIngrOf = (mine, name, unit) => mine.find((x) => norm(x.name) === norm(name) && (!unit || x.unit === unit));
export function item(name, qty, unit, mine = []) {
  const my = myIngrOf(mine, name, unit);
  return { name: String(name).trim(), qty: Number(qty) || 0, unit: unit || 'g', per: my ? { ...my.per1 } : perUnit(findIngr(name), unit || 'g'), ...(my?.est ? { est: true } : {}), ...(my?.srch ? { srch: true } : {}) };
}
// 라벨 값(기준 양 base·단위 unit 당 kcal·p·c·f) → 내 재료
export function labelIngr({ name, base, unit, kcal, p, c, f, w }) {
  const b = Number(base) || (unit === 'g' || unit === 'ml' ? 100 : 1);
  const d = (x) => (Number(x) || 0) / b;
  return { name: String(name).trim(), unit, per1: { kcal: d(kcal), p: d(p), c: d(c), f: d(f), w: w != null && w !== '' ? d(w) : (unit === 'ml' ? 0.9 : d(kcal) * 0.4) } };
}

const KEYS = ['kcal', 'p', 'c', 'f', 'w'];
export function totals(items) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, w: 0 };
  for (const x of items) if (x.per) for (const k of KEYS) t[k] += x.per[k] * x.qty;
  return { kcal: Math.round(t.kcal), p: Math.round(t.p * 10) / 10, c: Math.round(t.c * 10) / 10, f: Math.round(t.f * 10) / 10, w: Math.round(t.w) };
}

// 레시피 → 재료 줄. 레시피 합계(1인분 kcal·p·c·f)가 처음 열었을 때 그대로 나오게 맞춤:
// 표에 있는 재료는 표 값, 없는 재료는 (레시피 합계 − 표 재료 합)을 무게 비율로 나눠 가짐.
// 모르는 재료가 없으면 표 재료를 레시피 합계에 맞춰 비례 조정. 그 뒤로는 양에 비례해서 바뀜
export function recipeItems(recipe, uses = recipe.uses ?? []) {
  const sv = Number(recipe.servings) > 1 ? Number(recipe.servings) : 1; // 가져온 레시피는 재료가 통째 양, kcal·단백질은 1인분 → 재료 양을 1인분으로 나눠야 표 값과 맞음
  if (sv > 1) uses = uses.map((u) => ({ ...u, qty: Math.round((Number(u.qty) / sv) * 100) / 100 }));
  uses = uses.map((u) => (!+u.qty && defUnit(u.name) ? { ...u, unit: defUnit(u.name) } : u)); // 양 없는 재료는 그 재료에 맞는 단위로 (계란 0g → 0개)
  const rows = uses.map((u) => ({ ...item(u.name, u.qty, u.unit), ...(+u.qty ? {} : { blank: true }), g: gramsOf(u.qty, u.unit, findIngr(u.name)) }));
  const known = rows.filter((x) => x.per), unknown = rows.filter((x) => !x.per && x.qty > 0);
  const unkG = unknown.reduce((n, x) => n + x.g, 0);
  for (const k of ['kcal', 'p', 'c', 'f']) {
    const want = Number(recipe[k]);
    if (!Number.isFinite(want)) continue;
    const have = known.reduce((n, x) => n + x.per[k] * x.qty, 0);
    for (const x of unknown) x.per ??= { kcal: 0, p: 0, c: 0, f: 0, w: 0 };
    if (unkG > 0 && have <= want) {
      for (const x of unknown) x.per[k] = ((want - have) * (x.g / unkG)) / x.qty;
    } // 표 재료만으로 이미 레시피 합계를 넘거나 같으면 표 값 그대로: 재료 기준이 정확하니 레시피 합계에 맞춰 깎지 않음 (모르는 재료는 0)
  }
  for (const x of unknown) { x.per.w = (x.g * 0.6) / x.qty; x.est = true; } // 모르는 재료 수분은 무게의 60%로
  return rows.map(({ g, ...x }) => x);
}
// 레시피의 내 버전(mine = [{name, qty, unit}]) → 재료 줄. 원본에 있던 재료는 원본에서 맞춘 영양을 그대로 씀
export function mineItems(recipe, mine, my = []) {
  const base = recipeItems(recipe);
  return mine.map((u) => { const o = base.find((x) => x.name === u.name && x.unit === u.unit); return o ? { ...o, qty: Number(u.qty) || 0, blank: !Number(u.qty) || undefined } : item(u.name, u.qty, u.unit, my); });
}

// 인분 바꿀 때 양: g·ml은 정수, 개·스푼 같은 건 0.5 단위 (0.5보다 작으면 소수 그대로)
export function scaleQty(qty, unit, n) {
  const v = (Number(qty) || 0) * n;
  if (n === 1 || !v) return Number(qty) || 0;
  if (['g', 'ml', 'cc'].includes(unit)) return Math.max(1, Math.round(v));
  return Math.round(v * 2) / 2 || Math.round(v * 100) / 100;
}
export const scaleUses = (uses, n) => uses.map((u) => (typeof u === 'string' ? u : { ...u, qty: scaleQty(u.qty, u.unit, n) }));

// −/＋ 한 번에 바뀌는 양
export const stepOf = (unit) => ({ g: 10, ml: 10, cc: 10, kg: 0.1, L: 0.1, l: 0.1 })[unit] ?? 0.5;

// 재료 줄에서 고를 수 있는 단위. 스푼·컵은 재료별 무게가 표에 있으면 그걸로, 없으면 일반 환산(작은술 5g, 큰술 15g, 컵 200g)
const UNITS = ['g', 'ml', '개', '작은술', '큰술', '컵', '꼬집', '장', '스쿱'];
export const UNIT_LABEL = { 작은술: '작은술(t)', 큰술: '큰술(T)' };
export const unitOpts = (name, unit) => [...new Set([unit, ...Object.keys(findIngr(name)?.units ?? {}), ...UNITS])];
// 이 재료·단위의 g 환산이 일반값(추정)인지. g·ml·kg·L은 정확
export const unitGuess = (name, unit) => !['g', 'ml', 'cc', 'kg', 'L', 'l'].includes(unit) && findIngr(name)?.units?.[unit] == null;
// 단위 바꾸기: 같은 양(무게)을 유지하게 수량 환산, 영양(per)도 단위당으로 다시
export function convertUnit(x, unit) {
  const ing = findIngr(x.name);
  const f = gramsOf(1, unit, ing) / (gramsOf(1, x.unit, ing) || 1);
  const st = stepOf(unit);
  const qty = x.qty ? Math.max(st, Math.round(x.qty / f / st) * st) : 0;
  const per = x.per && Object.fromEntries(Object.entries(x.per).map(([k, v]) => [k, v * f]));
  return { ...x, unit, qty: Math.round(qty * 100) / 100, per };
}
export const defUnit = (name) => DEF_UNIT[findIngr(name)?.name];

// 재료 추가할 때 처음 단위 (없으면 g)
const DEF_UNIT = { 달걀: '개', '달걀 흰자': '개', '닭가슴살 소시지': '개', 바나나: '개', 사과: '개', 키위: '개', 고구마: '개', 감자: '개', 아보카도: '개', 베이글: '개', 식빵: '장', 통밀빵: '장', 또띠아: '장', '프로틴 파우더': '스쿱', 밥: '공기', 현미밥: '공기', 우유: 'ml', '저지방 우유': 'ml', 두유: 'ml', '아몬드 우유': 'ml', 물: 'ml', 식용유: '큰술', 간장: '큰술', 고추장: '큰술', 꿀: '큰술', 땅콩버터: '큰술', 마늘: '쪽', 김: '장', 치즈: '장', 참치캔: '캔' };
// 재료 검색 (조정 화면에서 재료 추가): 냉장고 재고 먼저, 그다음 영양표
export function searchIngr(q, pantry = [], mine = []) {
  const r = searchIngr0(q, pantry, mine);
  const q2 = String(q ?? '').replace(/\s/g, '').replace(/^(냉동|냉장|생|신선|무가당|국산|수입)/, ''); // 냉동블루베리 → 블루베리
  return r.length || q2 === norm(q) || !q2 ? r : searchIngr0(q2, pantry, mine);
}
function searchIngr0(q, pantry, mine) {
  const m = matcher(q);
  const fromMine = mine.filter((x) => m(x.name)).map((x) => ({ name: x.name, unit: x.unit, mine: true }));
  const fromPantry = pantry.filter((x) => m(x.name)).map((x) => ({ name: x.name, unit: x.unit === 'kg' ? 'g' : x.unit === 'L' ? 'ml' : x.unit, pantry: true, storage: x.storage }));
  const starts = (x) => (norm(x.name).startsWith(norm(q)) || chosung(norm(x.name)).startsWith(norm(q)) ? 0 : 1);
  const fromTable = INGREDIENTS.filter((x) => !fromPantry.some((y) => findIngr(y.name) === x) && (m(x.name) || x.alias.some(m))).sort((a, b) => starts(a) - starts(b) || a.name.length - b.name.length).map((x) => ({ name: x.name, unit: DEF_UNIT[x.name] ?? 'g' }));
  return [...fromMine, ...fromPantry.filter((x) => !fromMine.some((y) => norm(y.name) === norm(x.name))), ...fromTable];
}

// ---------- 검색: 초성 + 여러 단어 ----------
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export const chosung = (s) => [...String(s ?? '')].map((ch) => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
const isCho = (s) => /^[ㄱ-ㅎ]+$/.test(s);
// 단어 하나가 글에 맞는지: 초성만 쓴 단어면 초성끼리, 아니면 글자 포함
export function matcher(word) {
  const w = norm(word);
  if (!w) return () => true;
  return (text) => { const t = norm(text); return isCho(w) ? chosung(t).includes(w) : t.includes(w) || key(t).includes(key(w)); }; // 고추가루로 쳐도 고춧가루
}
// 레시피 검색: 띄어쓴 단어마다 제목·재료·태그에서 찾음. 많이 맞은 것 → 즐겨찾기 → 가진 재료로 만들 수 있는 비율 순
// 반환: [{ r, i, hits, have }]
export function searchRecipes(book, q, pantry = []) {
  const words = String(q ?? '').trim().split(/[\s,]+/).filter(Boolean);
  const inPantry = (name) => pantry.some((x) => pantryMatch(x, name));
  return book.map((r, i) => {
    const fields = [r.title, ...(r.tags ?? []), ...(r.uses ?? []).map((u) => u.name)];
    const hits = words.filter((w) => fields.some(matcher(w))).length;
    const uses = (r.uses ?? []).filter((u) => Number(u.qty) > 0);
    const have = uses.length ? uses.filter((u) => inPantry(u.name)).length / uses.length : 0;
    return { r, i, hits, have };
  }).filter((x) => !words.length || x.hits > 0)
    .sort((a, b) => b.hits - a.hits || !!b.r.fav - !!a.r.fav || b.have - a.have);
}

// 먹은 재료만큼 냉장고에서 뺌. 이름이 같거나 영양표에서 같은 재료면(계란=달걀) 같은 걸로 봄.
// 단위가 달라도(두부 1모 ↔ 200g) 무게로 바꿔서 뺌. 0 이하면 목록에서 지움. 뺀 재료 이름 반환
// log를 주면 실제로 뺀 칸별 양(그 칸의 이름·단위·보관·기한)을 넣어 줌 → 기록 지울 때 돌려놓기용
export function deductPantry(pantry, uses, log) {
  const out = [];
  for (const u of uses) {
    let rem = Number(u.qty);
    if (!(rem > 0)) continue;
    const ing = findIngr(u.name);
    // 냉장·냉동·실온에 나뉘어 있어도 합쳐서 뺌: 앞 칸이 모자라면 다음 칸에서 이어서
    // 순서: 이름이 정확히 같은 것 먼저 → 소비기한 빠른 것(기한 없으면 뒤) → 나머지 비슷한 이름. 부족분은 다음 칸에서 이어서
    const xs = pantry.filter((y) => pantryMatch(y, u.name))
      .sort((a, b) => (norm(a.name) === norm(u.name) ? 0 : 1) - (norm(b.name) === norm(u.name) ? 0 : 1) || String(a.exp || '9999').localeCompare(String(b.exp || '9999')));
    const gu = gramsOf(1, u.unit, ing);
    for (const x of xs) {
      if (rem <= 0) break;
      const gx = gramsOf(1, x.unit, findIngr(x.name));
      const same = x.unit === u.unit;
      const inUse = same ? x.qty : (gx && gu ? (x.qty * gx) / gu : 0); // 이 칸 재고를 쓴 단위로
      if (!same && !inUse) continue;
      const take = x === xs[xs.length - 1] ? rem : Math.min(rem, inUse);
      const d = same ? take : (take * gu) / gx;
      if (log && x.qty > 0) log.push({ name: x.name, qty: Math.round(Math.min(d, x.qty) * 1000) / 1000, unit: x.unit, ...(x.storage ? { storage: x.storage } : {}), ...(x.exp ? { exp: x.exp } : {}) });
      x.qty = Math.round((x.qty - d) * 1000) / 1000;
      rem -= take;
      if (x.qty <= 0.0005) pantry.splice(pantry.indexOf(x), 1);
      out.push(x.name);
    }
  }
  return out;
}

// 빼기 전에 보여줄 요약: 어떤 칸에서 얼마 빠지는지 (실제 재고는 안 건드림)
export function previewDeduct(pantry, uses) {
  const copy = structuredClone(pantry);
  deductPantry(copy, uses);
  return pantry.map((x, i) => ({ x, d: Math.round((x.qty - (copy.find((y) => y.id === x.id && y.name === x.name)?.qty ?? 0)) * 100) / 100 })).filter(({ d }) => d > 0)
    .map(({ x, d }) => `${x.name} −${d}${x.unit}`);
}

// ---------- 재료로 만들기: 가진 재료로 만들 수 있는 레시피 ----------
// 양념·물은 집에 있다고 치고 개수에서 뺌 (레시피 글마다 소금·후추·간장이 거의 다 있어서 안 빼면 일치율이 다 낮아짐)
const STAPLES = ['물', '소금', '후추', '설탕', '간장', '맛술', '미림', '굴소스', '알룰로스', '스테비아', '올리고당', '물엿', '꿀', '식용유', '참기름', '들기름', '올리브유', '올리브오일', '식초', '참치액', '액젓', '케첩', '마요네즈', '깨', '통깨', '고춧가루', '고추장', '된장', '쯔유', '치킨스톡', '야채스톡', '미원', '다시다', '전분', '전분가루', '감자전분', '레몬즙', '파슬리', '크러쉬드 페퍼', '면수', '카레가루', '머스타드', '스리라차'].map(key);
export const isStaple = (name) => { const n = key(name); return STAPLES.some((s) => n === s || (s.length >= 2 && n.includes(s))); };
// 같은 재료인지: 이름이 서로 포함(두 글자 이상)하거나 영양표에서 같은 재료 (계란 = 달걀, 다진마늘 ⊃ 마늘)
// 같은 재료 판단: 브랜드·상태(다진·냉동·삶은·무염…)만 떼고 이름이 같으면 한 재료. 그 밖의 "이름에 포함"은 안 침
// (마늘 ≠ 마늘종, 버터 ≠ 땅콩버터, 우유 ≠ 아몬드우유, 소금 ≠ 후추). 동의어 묶음은 SYN
const PROCESSED = /소스|케찹|케첩|페이스트|주스|즙|잼|장국|육수|시즈닝/;
const BRAND = /^(백설|오뚜기|청정원|피코크|해찬들|샘표|동원|cj|씨제이|비비드|김단단|꼬기다|사세|널담|더칼로리|풀무원|종가|대상|롯데|농심|하인즈|노브랜드|서울|매일)/;
const MOD = /^(다진|냉동|통|깐|삶은|반숙|무염|볶은|생|건조|저당|저염|저지방|무지방|골드|국산|수입|드링킹|스틱|수비드|찰)/;
const SYN = [['계란', '달걀'], ['소고기', '쇠고기'], ['미림', '맛술'], ['케찹', '케첩', '토마토케찹', '토마토케첩'], ['전분', '전분가루', '감자전분'],
  ['간장', '양조간장', '진간장'], ['고춧가루', '청양고춧가루'], ['닭정육', '닭다리살'], ['생강가루', '생강분말'], ['파스타면', '파스타건면', '스파게티면'], ['알룰로스', '알룰로스가루', '가루알룰로스', '올리고당'], ['밥', '햇반'],
  // 자주 틀리게 쓰는 표기 (사이시옷·띄어쓰기는 따로 자동 처리)
  ['소시지', '소세지'], ['주꾸미', '쭈꾸미', '쭈구미'], ['셀러리', '샐러리'], ['어묵', '오뎅'], ['마요네즈', '마요네스', '마요'], ['돈가스', '돈까스'], ['바비큐소스', '바베큐소스'],
  ['브로콜리', '브로컬리'], ['모짜렐라', '모차렐라', '모짜렐라치즈', '모차렐라치즈'], ['파마산', '파르메산', '파마산치즈', '파르메산치즈'], ['로즈메리', '로즈마리'], ['참깨', '깨']];
const synOf = new Map(SYN.flatMap((g) => g.map((n) => [sp(n), sp(g[0])])));
const coreCache = new Map();
function core(name) {
  const k = String(name ?? '');
  let v = coreCache.get(k);
  if (v === undefined) {
    let t = k.trim().toLowerCase();
    for (let i = 0; i < 3; i++) {
      const u = t.replace(BRAND, '').trim().replace(MOD, '').trim();
      if (u.replace(/\s/g, '').length < 2 || u === t) break;
      t = u;
    }
    v = sp(t.replace(/\s/g, ''));
    v = synOf.get(v) ?? v;
    coreCache.set(k, v);
  }
  return v;
}
export function sameIngr(a, b) {
  const x = key(a), y = key(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (PROCESSED.test(x) !== PROCESSED.test(y)) return false; // 토마토 ≠ 토마토스파게티소스
  const cx = core(a), cy = core(b);
  return cx === cy || (cx === '식초' && cy.endsWith('식초')) || (cy === '식초' && cx.endsWith('식초')); // 그냥 '식초'는 사과·화이트식초 아무거나
}
// ---------- 대분류: 매번 사는 제품이 달라도(피코크 에이클래스 우유, 매일 바이오 요거트) 레시피의 '우유'·'요거트'로 묶음 ----------
// 추측: 이름이 영양표 재료 이름(두 글자 이상)으로 끝나면 그 재료. 구체적인 이름이 표에서 위에 있어서 먼저 잡힘(그릭요거트 → 그릭요거트, 요거트 아님).
// 앞부분이 다른 재료 이름으로 끝나면(바나나우유, 블루베리 그릭요거트) 맛 들어간 다른 제품이라 묶지 않음
const CAT_ROWS = INGREDIENTS.map((x) => [x.name, norm(x.name)]).filter(([, n]) => n.length >= 2);
export function guessCat(name) {
  const n = norm(name);
  const hit = CAT_ROWS.find(([, r]) => n.endsWith(r));
  if (!hit) return '';
  const pre = n.slice(0, n.length - hit[1].length);
  return pre && CAT_ROWS.some(([, r]) => pre.endsWith(r)) ? '' : hit[0];
}
// 재료의 대분류: 직접 고른 값(x.cat, 빈 글자 = 대분류 없음)이 있으면 그것, 없으면 이름으로 추측
export const catOf = (x) => (typeof x?.cat === 'string' ? x.cat.trim() : guessCat(x?.name));
// 같은 재료: 이름이 같은 종류 · 사용자가 연결한 레시피 이름 · 대분류 이름
export const pantryMatch = (stock, name) => sameIngr(stock?.name, name) || (stock?.recipeAliases ?? []).some((x) => sameIngr(x, name)) || (!!catOf(stock) && sameIngr(catOf(stock), name));
// ---------- 직접 한 연결 기억: 레시피 이름 연결(recipeAliases)·직접 고른 대분류(cat)를 제품 이름으로 state.ingrLinks에 둠 ----------
// 재고 칸에만 붙어 있으면 다 먹어 칸이 없어진 뒤 같은 제품을 새로 살 때 연결이 사라짐. 저장할 때마다 맞춤(db.js save)
// ingrLinks: [{ id: 이름 정규화(기기끼리 같은 id라 동기화 때 합쳐짐), name, aliases?, cat?, no?: 비슷해도 다르다고 한 레시피 이름 }]
const linkOf = (state, name) => (state.ingrLinks ?? []).find((l) => l.id === norm(name));
export function syncLinks(state) {
  const L = (state.ingrLinks ??= []), P = state.pantry ?? [];
  // 1) 재고 칸에 있는 연결을 기억으로 (처음엔 기존 연결이 이렇게 옮겨짐)
  for (const x of P) {
    const al = x.recipeAliases ?? [], hasCat = typeof x.cat === 'string';
    if (!x.name || (!al.length && !hasCat)) continue;
    let l = linkOf(state, x.name);
    if (!l) L.push((l = { id: norm(x.name), name: String(x.name).trim() }));
    for (const a of al) if (!(l.aliases ??= []).includes(a)) l.aliases.push(a);
    if (hasCat) l.cat = x.cat;
  }
  // 1-1) 아이콘(이모지 x.icon·작은 사진 x.img)도 이름으로 기억 (기억에 아직 없을 때만, 바꾸기·지우기는 setIcon)
  for (const x of P) {
    if (!x.name || !(x.icon || x.img)) continue;
    let l = linkOf(state, x.name);
    if (!l) L.push((l = { id: norm(x.name), name: String(x.name).trim() }));
    if (!l.icon && !l.img) { if (x.img) { l.img = x.img; if (x.alt) l.alt = x.alt; } else l.icon = x.icon; }
  }
  // 2) 기억을 재고 칸에: 새로 산 칸에 다시 붙임 (같은 이름 칸끼리도 맞춤). 칸에서 직접 고른 대분류는 안 덮음
  for (const x of P) {
    const l = x.name && linkOf(state, x.name);
    if (!l) continue;
    for (const a of l.aliases ?? []) if (!(x.recipeAliases ??= []).includes(a)) x.recipeAliases.push(a);
    if (x.recipeAliases && !x.recipeAliases.length) delete x.recipeAliases;
    if (typeof l.cat === 'string' && typeof x.cat !== 'string') x.cat = l.cat;
    if (!x.icon && !x.img) { if (l.img) { x.img = l.img; if (l.alt) x.alt = l.alt; } else if (l.icon) x.icon = l.icon; }
  }
  return state;
}
// 연결 해제: 기억과 같은 이름 칸 모두에서 뺌 (안 그러면 다른 칸·기억에서 다시 붙음)
export function forgetLink(state, name, alias) {
  const l = linkOf(state, name);
  if (l) { l.aliases = (l.aliases ?? []).filter((a) => a !== alias); if (!l.aliases.length) delete l.aliases; }
  for (const x of state.pantry ?? []) if (norm(x.name) === norm(name) && x.recipeAliases) {
    x.recipeAliases = x.recipeAliases.filter((a) => a !== alias); if (!x.recipeAliases.length) delete x.recipeAliases;
  }
  dropEmpty(state);
}
// 직접 고른 대분류 지우기(자동으로): 기억과 같은 이름 칸 모두
export function forgetCat(state, name) {
  const l = linkOf(state, name);
  if (l) delete l.cat;
  for (const x of state.pantry ?? []) if (norm(x.name) === norm(name)) delete x.cat;
  dropEmpty(state);
}
// 대분류 직접 고름: 같은 이름 칸 모두·기억에 같은 값
export function setCat(state, name, cat) {
  for (const x of state.pantry ?? []) if (norm(x.name) === norm(name)) x.cat = cat;
  syncLinks(state);
  const l = linkOf(state, name);
  if (l) l.cat = cat;
}
// 아이콘 고름(이모지 icon / 사진 img, 둘 다 없으면 자동으로): 같은 이름 칸 모두·기억에 같은 값 → 다 먹고 다시 사도 그 아이콘
// alt: 사진에서 만든 아이콘의 다른 쪽(원본 사진 ↔ 이모지). 칩 하나로 둘을 바꿔 씀
export function setIcon(state, name, { icon, img, alt } = {}) {
  const put = (o) => { delete o.icon; delete o.img; delete o.alt; if (img) { o.img = img; if (alt) o.alt = alt; } else if (icon) o.icon = icon; };
  for (const x of state.pantry ?? []) if (norm(x.name) === norm(name)) put(x);
  const L = (state.ingrLinks ??= []);
  let l = linkOf(state, name);
  if (!l && (icon || img)) L.push((l = { id: norm(name), name: String(name).trim() }));
  if (l) put(l);
  dropEmpty(state);
}
const dropEmpty = (state) => { state.ingrLinks = (state.ingrLinks ?? []).filter((l) => l.aliases?.length || typeof l.cat === 'string' || l.no?.length || l.icon || l.img); };
// ---------- 비슷한 이름 묻기: 레시피 재료가 재고랑 안 이어졌는데 이름이 비슷한 재고가 있으면 "○○랑 같은 거야?" ----------
// 비슷함: 한쪽이 다른 쪽을 품음(다진 돼지고기 ⊃ 돼지고기) · 한 글자 차이(네 글자 이상) · 두 글자 차이(여섯 글자 이상) ·
// 영양표에서 같은 재료인데 한쪽이 그 재료 이름 자체(돼지고기 ↔ 앞다리살). 영양표에 둘 다 딱 있는 다른 재료(버터 ↔ 땅콩버터)는 안 물음
const lev = (a, b) => {
  let p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const q = [i];
    for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = q;
  }
  return p[b.length];
};
// 이름이 영양표 재료 이름·별칭과 딱 같을 때만 그 재료 (findIngr는 '빨간파프리카'⊃'파'처럼 글자 포함으로도 잡아서 "다르다" 판단엔 못 씀)
const exactRow = (c) => INGREDIENTS.find((x) => key(x.name) === c || x.alias.some((y) => key(y) === c));
const saidNo = (state, stockName, name) => (linkOf(state, stockName)?.no ?? []).some((n) => key(n) === key(name));
export function similarStock(state, name) {
  const P = state?.pantry ?? [];
  if (!name || isStaple(name) || P.some((x) => pantryMatch(x, name))) return null;
  const a = core(name), fa = findIngr(name), ea = exactRow(a);
  if (a.length < 2) return null;
  let best = null, bs = 9;
  for (const x of P) {
    if (!x?.name || saidNo(state, x.name, name)) continue;
    const b = core(x.name), fb = findIngr(x.name), eb = exactRow(b);
    if (b.length < 2 || (ea && eb && ea !== eb)) continue;
    const m = Math.min(a.length, b.length), d = lev(a, b);
    const sc = a.includes(b) || b.includes(a) ? 1 : (d === 1 && m >= 4) || (d === 2 && m >= 6) ? d
      : fa && fa === fb && (key(fa.name) === key(name) || key(fa.name) === key(x.name)) ? 3 : 9;
    if (sc < bs) { best = x; bs = sc; }
  }
  return best;
}
// "아니, 달라": 그 제품 이름으로 기억해서 다시 안 물음 (다 먹고 다시 사도)
export function notSame(state, stockName, name) {
  const L = (state.ingrLinks ??= []);
  let l = linkOf(state, stockName);
  if (!l) L.push((l = { id: norm(stockName), name: String(stockName).trim() }));
  if (!(l.no ??= []).some((n) => key(n) === key(name))) l.no.push(String(name).trim());
}
// 냉장고 화면용: 같은 대분류 제품이 2개 이상이면 한 칸으로 묶음. 순서는 그대로, 묶음은 첫 제품 자리에
// xs: [{ x, d }] → [{ x, d } | { cat, items: [{ x, d }...], x: 첫 제품, d: 가장 급한 기한 }]
export function groupByCat(xs) {
  const by = new Map();
  for (const p of xs) { const c = norm(catOf(p.x)); if (c) (by.get(c) ?? by.set(c, []).get(c)).push(p); }
  const out = [], seen = new Set();
  for (const p of xs) {
    const c = norm(catOf(p.x)), g = c && by.get(c);
    if (!g || g.length < 2) { out.push(p); continue; }
    if (seen.has(c)) continue;
    seen.add(c);
    const ds = g.map((q) => q.d).filter((d) => d != null);
    out.push({ cat: catOf(g[0].x), items: g, x: g[0].x, d: ds.length ? Math.min(...ds) : null });
  }
  return out;
}
// 냉장고에서 빼고 기록할 때 영양: 실제로 빠질 제품 기준(내 재료 라벨 → 영양표). 냉장고에 모자란 만큼·영양 모르는 제품은 원래 줄 영양 그대로
export function stockItems(items, pantry, mine = []) {
  const copy = structuredClone(pantry ?? []);
  return items.map((x) => {
    if (!(x.qty > 0)) return x;
    const log = [];
    deductPantry(copy, [{ name: x.name, qty: x.qty, unit: x.unit }], log);
    if (!log.some((e) => norm(e.name) !== norm(x.name))) return x;
    const gx = gramsOf(x.qty, x.unit, findIngr(x.name));
    if (!(gx > 0)) return x;
    const perG = x.per ? Object.fromEntries(KEYS.map((k) => [k, (x.per[k] * x.qty) / gx])) : null;
    const t = { kcal: 0, p: 0, c: 0, f: 0, w: 0 };
    let left = gx, known = false;
    for (const e of log) {
      const y = item(e.name, e.qty, e.unit, mine), g = Math.min(left, gramsOf(e.qty, e.unit, findIngr(e.name)));
      left -= g;
      if (y.per) { known = true; for (const k of KEYS) t[k] += y.per[k] * y.qty; } else if (perG) for (const k of KEYS) t[k] += perG[k] * g;
    }
    if (!known) return x;
    if (perG && left > 0) for (const k of KEYS) t[k] += perG[k] * left;
    return { ...x, per: Object.fromEntries(KEYS.map((k) => [k, t[k] / x.qty])) };
  });
}
// 냉장고 재료 후보: 검색어와 이름이 겹치는 순 (공백·괄호 무시). 검색어가 비면 전부
export function rankPantry(pantry, q) {
  const nn = (x) => String(x ?? '').replace(/[\s()·]/g, '').toLowerCase();
  const query = nn(q);
  const score = (stock) => {
    const n = nn(stock.name);
    const shared = new Set([...query].filter((c) => n.includes(c))).size;
    return (query && (n.includes(query) || query.includes(n)) ? 100 : 0) + shared * 5 - Math.abs(n.length - query.length);
  };
  return (pantry ?? []).map((x) => ({ x, score: score(x) })).filter(({ score: sc }) => (query ? sc > 0 : true))
    .sort((a, b) => b.score - a.score || a.x.name.localeCompare(b.x.name));
}
// 이름 검색 (검색해서 고르는 창 공용): 띄어쓴 단어가 모두 이름에 들어간 것만 (초성 OK). 검색어 비면 없음. 앞에서 맞는 것 → 짧은 이름 순
export function searchNames(items, q, nameOf = (x) => x.name) {
  const words = String(q ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits = words.map(matcher), first = norm(words[0]), cho = isCho(first);
  const head = (x) => { const n = norm(nameOf(x)); return (cho ? chosung(n) : n).startsWith(first); };
  return (items ?? []).filter((x) => hits.every((h) => h(nameOf(x))))
    .sort((a, b) => !head(a) - !head(b) || nameOf(a).length - nameOf(b).length || nameOf(a).localeCompare(nameOf(b)));
}
// 가진 재료 검색 (재료 바꿔 끼우기). 냉장·냉동·실온 다 봄 (pantry 하나에 storage로 나뉨)
export const searchPantry = (pantry, q) => searchNames(pantry, q);
// 대체 후보: 지금 줄과 이름 같은 건 빼고, 뺀 게 있으면 same으로 알려 줌 ("지금 넣은 것뿐" 안내용)
export function swapCandidates(pantry, q, cur) {
  const all = searchPantry(pantry, q);
  return { rows: all.filter((y) => y.name !== cur), same: all.filter((y) => y.name === cur) };
}
// 재료 줄을 냉장고 재료(name)로 바꿔 끼움: 양·단위는 그대로, 영양은 새 이름 기준(내 재료 라벨 → 영양표).
// 내 재료 라벨이 다른 단위로만 있으면 그 단위로 환산. 새 이름 영양을 모르면 원래 줄 영양을 '추정'으로 유지 (0으로 떨어지지 않게)
export function swapItem(x, name, mine = []) {
  let { qty, unit } = x;
  const my = myIngrOf(mine, name);
  if (my && !myIngrOf(mine, name, unit)) {
    const ing = findIngr(name) ?? findIngr(x.name);
    qty = Math.round((gramsOf(qty, unit, ing) / (gramsOf(1, my.unit, ing) || 1)) * 100) / 100;
    unit = my.unit;
  }
  const y = { ...item(name, qty, unit, mine), from: x.name, ...(x.blank ? { blank: true } : {}) };
  return y.per || !x.per ? y : { ...y, per: { ...x.per }, est: true };
}
// have: 고른 재료 이름들, soon: 그중 기한 급한 것. 반환 [{ r, i, got, miss, total, soonHit }]
// 순서: 부족한 재료 적은 것(바로 만들 수 있는 것) → 고른 재료 많이 쓰는 것 → 급한 재료 쓰는 것 → 단백질. 고른 재료를 하나도 안 쓰면 뺌
export function cookable(book, have, soon = []) {
  return book.map((r, i) => {
    if (r.linkOnly) return null;
    const seen = new Set();
    const uses = (r.uses ?? []).filter((u) => u?.name && !isStaple(u.name) && !seen.has(norm(u.name)) && seen.add(norm(u.name)));
    if (!uses.length) return null;
    const got = uses.filter((u) => have.some((h) => sameIngr(h, u.name) || (h && typeof h === 'object' && pantryMatch(h, u.name))));
    if (!got.length) return null;
    const soonHit = got.filter((u) => soon.some((h) => sameIngr(h, u.name) || (h && typeof h === 'object' && pantryMatch(h, u.name)))).length;
    return { r, i, got, miss: uses.filter((u) => !got.includes(u)), total: uses.length, soonHit };
  }).filter(Boolean)
    .sort((a, b) => a.miss.length - b.miss.length || b.got.length - a.got.length || b.soonHit - a.soonHit || (b.r.p ?? 0) - (a.r.p ?? 0));
}
// 레시피북에 자주 나오는 주재료 (양념 빼고) — 냉장고가 비었을 때 골라 보라고 보여줌
export function bookIngrs(book, n = 12) {
  const c = new Map();
  for (const r of book) for (const u of new Set((r.uses ?? []).map((x) => x?.name).filter((x) => x && !isStaple(x)))) c.set(u, (c.get(u) ?? 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1]).map(([k]) => k).filter((k, j, xs) => !xs.slice(0, j).some((y) => sameIngr(y, k))).slice(0, n);
}

// AI가 적어 둔 '없는 재료' 중 지금 냉장고·냉동고·실온(보관 위치 상관없이)에 있거나 양념인 건 뺌 (AI 판단은 그때 기준이라 오래되거나 틀릴 수 있음)
export const stillMissing = (missing, pantry) => (missing ?? []).filter((m) => { const n = typeof m === 'string' ? m : m?.name; return n && !isStaple(n) && !(pantry ?? []).some((x) => pantryMatch(x, n)); });
