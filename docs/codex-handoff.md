# Codex에 넘기는 작업

가능한 한 많이 Codex로 넘긴다. 넘긴 일도 사용자가 말하면 Claude가 같은 방식으로 처리할 수 있다.
공통: 레포 루트 `AGENTS.md` 규칙, 완료 기준은 `npm run ship-check` 통과, 결과는 PR(머지는 사용자).

## 넘길 작업 (Codex 우선, 사용자가 말하면 Claude도 그대로 처리 가능)

| # | 작업 | 명령·방법 | 완료 기준 |
|---|---|---|---|
| 1 | 재료표 빈칸 채우기 | `npm run ingr-audit -- <workout-data/backup.json>`로 표에 없는 재료 목록 → `js/ingredients.js`의 `T`에 추가 | 목록 재실행 시 줄어듦, `npm test` 통과 |
| 2 | 재료표 값 점검 | `js/ingredients.js` 각 줄을 식약처·농진청 성분표와 대조, 어긋나면 수정 | 바꾼 줄마다 PR에 `재료: 전→후, 출처`. 원본 못 열면 "추정" 주석 |
| 3 | 22:00 식단 처리 중 정해진 부분 | `docs/ai-requests.md`의 성분표 대조·표에 없는 재료 추가 규칙대로: 식단 기록 훑기 → 어긋난 kcal·단백질 정정(`reply`에 전→후·근거) → 빠진 재료 재료표 PR | 정정 목록 + PR, 모르는 값은 "추정" |
| 4 | 22:00 요청 처리 본체 | `requests/` 중 `responses/`에 없는 것(`photo`·`note`·`recipe`·`ex_note`·`cardio_capture`)을 `docs/ai-requests.md` 형식대로 `responses/<id>.json` 작성 (workout-data 쓰기 권한 있을 때) | 이미 있는 응답은 덮어쓰기 금지, JSON 형식 검증 |
| 5 | 배포 전 정리 | `npm run bump` → `npm run ship-check` | 전부 ✓ |
| 6 | 테스트 보강 | 순수 함수(`js/*.js`) 중 `test/`에 없는 것에 테스트 추가 | `npm test` 통과, 기존 테스트 안 바꿈 |
| 7 | 화면 QA 반복 | `.claude/skills/browser-qa` 절차(Playwright, 폰 412×915)로 콘솔 오류·가로 스크롤 확인 | 오류 목록 + 스크린샷(`/tmp`, 레포 커밋 금지) |
| 8 | 일괄 변경 | 정해진 규칙으로 이름·문자열 찾아 바꾸기, 데이터 파일 정리 | `git diff --stat`가 예상 범위, 테스트 통과 |
| 9 | 버그 수정·소규모 기능 | 사용자가 증상·원하는 동작을 구체적으로 말한 것만. 테스트 먼저 쓰고 고침 | 재현 테스트 통과, 화면 바꿨으면 QA(7) |
| 10 | 문서·주석 정리, 의존성 점검 | README·docs 최신화 | 코드 동작 변화 없음 |

## Claude에 남김 (사용자 판단·민감)
- 화면 디자인·기능 설계, 추천·루틴 생성 규칙 방향 결정
- 머지·배포 결정
- 개인 기록(`workout-data`) 해석, 개인 수치가 들어가는 일
- API 키·토큰·Secrets 취급

## 하지 말 것
- main 푸시, 테스트 건너뛰기·삭제·스킵, 실패를 숨기고 "완료" 보고
- 개인 수치·키·토큰 커밋 (public 레포)
- 요청 밖 리팩터링, `js/vendor/`·`native/` 수정

## 보고 형식
결과 먼저 한 줄 → 바뀐 파일 표/diff 요약 → `ship-check` 출력 끝부분. 모르는 값은 추측 말고 "추정"이라고 표시.
