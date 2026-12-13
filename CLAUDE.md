# 핏로그 (workout-app)

빌드 없는 vanilla JS PWA, localStorage 저장. 테스트 `npm test`. main 머지 → GitHub Pages 자동 배포, 배포 전 `npm run bump -- <PR번호>`: 앱 버전 = 그 배포 PR 번호 (PR 올려 번호 본 뒤 sw.js VERSION을 vPR번호로).
사용자는 반말, 짧은 보고 선호. 작은 변경은 PR → 바로 머지·배포.

## 작업 원칙
- 손대기 전에 관련 코드·테스트부터 읽는다. 주제가 바뀌면 새 세션.
- 이 파일은 짧게. 꼭 지킬 규칙은 `.claude/settings.json`의 hook·권한으로 강제한다.
- 세고 거르는 정해진 일은 스크립트로, 판단만 모델이. 자주 보는 데이터는 전용 스크립트로 필요한 것만 읽는다.
- 큰 작업은 계획 모드로 쪼개 확인받고 실행. 조사·검증은 서브에이전트 병렬(잡일은 haiku, 어려운 건 큰 모델).
- 브랜치마다 워크트리 따로 (`claude --worktree <이름>`).
- "다 했어요" 금지: `npm test` 통과해야 완료 (Stop hook `done-gate.mjs`가 강제). 결과는 diff·표·스크린샷으로.
- 삭제류 명령은 권한으로 막혀 있다(배포는 허용). `js/vendor/`(압축된 SDK)는 읽기 차단.
- 세 번 넘게 반복한 지시는 `.claude/skills/`에 스킬로 묶는다.
- 화면 바꾼 뒤엔 `browser-qa` 스킬로 콘솔 오류·모바일 화면 확인.
