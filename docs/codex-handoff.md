# Codex에 넘기는 작업

토큰은 많이 먹고 판단은 적은 반복 작업만 넘긴다. 설계·머지 결정·개인 수치는 Claude/사용자에게 남긴다.
공통: 레포 루트 `AGENTS.md` 규칙, 완료 기준은 `npm run ship-check` 통과, 결과는 PR(머지는 사용자).

## 넘길 작업

| # | 작업 | 명령 | 완료 기준 |
|---|---|---|---|
| 1 | 재료표 빈칸 채우기 | `npm run ingr-audit -- <workout-data/backup.json>` 로 표에 없는 재료 목록 → `js/ingredients.js`의 `T`에 추가 | 목록 재실행 시 줄어듦, `npm test` 통과 |
| 2 | 재료표 값 점검 | `js/ingredients.js` 각 줄을 식약처·농진청 성분표와 대조, 어긋나면 수정 | 바꾼 줄마다 PR에 `재료: 전→후, 출처`. 원본 못 열면 "추정" 주석 |
| 3 | 배포 전 정리 | `npm run bump` → `npm run ship-check` | 전부 ✓ |
| 4 | 테스트 보강 | 순수 함수(`js/*.js`) 중 `test/`에 없는 것에 테스트 추가 | `npm test` 통과, 기존 테스트 안 바꿈 |
| 5 | 화면 QA 반복 | `.claude/skills/browser-qa` 절차(Playwright, 폰 412×915)로 콘솔 오류·가로 스크롤 확인 | 오류 목록 + 스크린샷(`/tmp`, 레포에 커밋 금지) |
| 6 | 대량 문자열·이름 일괄 변경 | 정해진 규칙으로 찾아 바꾸기 | `git diff --stat`가 예상 범위, 테스트 통과 |

## 넘기지 않는 것 (Claude에 남김)
- 22:00 식단 AI 요청 처리(`docs/ai-requests.md`, 사진·문장 해석은 판단, 데이터 레포 쓰기 권한도 Claude 쪽)
- 화면 디자인·기능 설계, 루틴 생성·추천 규칙(generator, recommend)
- 머지·배포 결정, 개인 기록(`workout-data`) 해석

## 하지 말 것
- main 푸시, 테스트 건너뛰기·삭제·스킵, 실패를 숨기고 "완료" 보고
- 개인 수치·키·토큰 커밋 (public 레포)
- 요청 밖 리팩터링, `js/vendor/`·`native/` 수정

## 보고 형식
결과 먼저 한 줄 → 바뀐 파일 표/diff 요약 → `ship-check` 출력 끝부분. 모르는 값은 추측 말고 "추정"이라고 표시.
