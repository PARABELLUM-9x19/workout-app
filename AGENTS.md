# 핏로그 (workout-app) — Codex 규칙

빌드 없는 vanilla JS PWA, localStorage 저장. 사용자는 한국어 반말, 보고는 짧게(결과 먼저).
넘기는 작업 목록·실행법: `docs/codex-handoff.md` (먼저 읽기). Codex 우선, 막히거나 사용자가 말하면 Claude도 같은 일을 처리함.

## 규칙
- 완료 기준: `npm run ship-check` 통과 (= `npm test` + sw 점검). "다 했다"는 통과 출력으로 증명.
- 작업은 새 브랜치 → PR. **main에 직접 푸시·머지 금지**(머지는 사용자 확인 후).
- 배포되는 파일을 바꿨으면 `npm run bump`(sw.js VERSION +1).
- 이 레포는 public: 개인 건강·운동 수치(체중, 기록, 무게), API 키·토큰, 남의 게시물 원문을 넣지 마. `workout-data`는 private, 내용을 이 레포로 복사 금지.
- 설계·머지·배포 결정·개인 수치·키 취급은 하지 말고 PR 본문에 질문으로 남겨. 영양값은 근거(출처) 없이 바꾸지 마.
- 건드리지 마: `js/vendor/`, `native/`, 기록 데이터 스키마(`store.js` 마이그레이션).
- 수정은 요청한 것만. 주변 코드 정리·리팩터링 금지. 기존 스타일(들여쓰기·한국어 주석) 맞춰.
