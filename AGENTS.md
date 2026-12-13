# 핏로그 (workout-app) — Codex 규칙

빌드 없는 vanilla JS PWA, localStorage 저장. 사용자는 한국어 반말, 보고는 짧게(결과 먼저).
Codex가 코드·문서·QA와 정해진 반복 작업의 주 담당이다. 작업 목록은 `docs/codex-handoff.md`.
Gemini는 private `workout-data`의 기존 GitHub Actions에서 인입 AI 요청을 처리한다. Claude는 실제 연결이 제공될 때만 보조 작업자로 쓴다.

## 규칙
- 완료 기준: `npm run ship-check` 통과 (= `npm test` + sw 점검). "다 했다"는 통과 출력으로 증명.
- 작업은 새 브랜치 → PR. main에 직접 푸시 금지. 사용자가 병합을 지시했으면 체크 통과 후 Codex가 병합할 수 있다.
- 배포되는 파일을 바꿨으면 PR 올린 뒤 `npm run bump -- <PR번호>`(앱 버전 = PR 번호, sw.js VERSION을 vPR번호로).
- 이 레포는 public: 개인 건강·운동 수치(체중, 기록, 무게), API 키·토큰, 남의 게시물 원문을 넣지 마. 개인 요청/기록은 private `workout-data` 안에서만 다룬다.
- 사용자가 맡긴 작업이면 `docs/ai-requests.md`의 규칙으로 기록과 인입 요청을 처리할 수 있다. 결과에 불확실성이 있으면 추정이라고 표시하고, 데이터 내용은 public 레포·PR·로그에 복사하지 않는다.
- 운동 추천·루틴 생성은 기존 사용자 설정과 문서화된 규칙을 따른다. 목표나 생성 규칙을 새로 설계·변경할 때는 사용자 요청을 받는다. 영양값은 근거 출처를 확인한다.
- API 키·Secrets는 읽거나 출력하지 않고, 저장소의 Secrets 설정만 사용한다.
- 건드리지 마: `js/vendor/`, `native/`, 기록 데이터 스키마(`store.js` 마이그레이션).
- 수정은 요청한 것만. 주변 코드 정리·리팩터링 금지. 기존 스타일(들여쓰기·한국어 주석) 맞춰.
