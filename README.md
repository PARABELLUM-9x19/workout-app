# workout-app

혼자 쓰는 운동 기록 앱. 빌드 없는 PWA라서 폰(홈 화면에 추가)과 PC 브라우저 둘 다 쓸 수 있어.

## 가정 (바꾸기 쉬움)
- **형태: PWA.** 네이티브 앱이 아니라 웹앱을 폰에 설치해서 씀.
- **운동 종류: 웨이트 중심.** 세트 = 무게 × 횟수. 기본 종목, 단위(kg), +/- 증감량은 `js/config.js`에서 바꾸면 됨.
- **추천 기능은 아직 없음.** 넣게 되면 `js/stats.js`의 `exerciseHistory`, `lastSets` 결과를 입력으로 받는 `js/recommend.js`를 만들고, 오늘 탭의 입력 기본값(`draftFor` in `js/app.js`)에 연결하면 됨.

## 기능 (MVP)
- **기록:** 종목마다 무게/횟수가 지난 세트(또는 지난번 운동) 값으로 미리 채워져 있어서, 같은 세트를 반복하면 `✓ 세트` 한 번만 누르면 됨. +/-로 2.5kg, 1회씩 조정.
- **루틴:** 종목 묶음을 저장해두고 한 번에 시작.
- **통계:** 주간 운동 횟수/볼륨, 종목별 추정 1RM(Epley) 추이와 탑세트.
- **백업:** 데이터는 이 기기 브라우저(localStorage)에만 저장. JSON 백업 받기/불러오기, CSV(엑셀) 내보내기. 마지막 백업이 7일 넘으면 경고.

## 실행
```
npm start        # http://localhost:5173
npm test         # 통계/백업 로직 테스트
```
폰에서 쓰려면 HTTPS로 호스팅해야 설치·오프라인이 됨. 가장 쉬운 건 GitHub Pages(레포 Settings → Pages → main 브랜치 / root).
파일을 고친 뒤엔 `sw.js`의 `VERSION`을 올려야 설치된 앱이 새 버전을 받아.

## 구조
```
index.html, css/app.css, manifest.webmanifest, sw.js, icon.svg
js/config.js   가정값(종목, 단위, 증감량)
js/db.js       로컬 저장
js/stats.js    통계 계산 (순수 함수)
js/backup.js   JSON/CSV 내보내기, 불러오기 검증
js/app.js      화면과 동작
```
