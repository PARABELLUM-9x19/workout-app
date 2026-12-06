# 핏로그 (workout-app)

빌드 없는 vanilla JS PWA. localStorage 저장. 테스트: `npm test` (node --test). main 머지 → GitHub Pages 자동 배포, 배포 시 `sw.js` VERSION 올리기.
사용자는 반말, 짧은 보고 선호. 작은 변경은 PR → 바로 머지·배포.

## 작업 원칙
- 프롬프트보다 맥락: 손대기 전에 관련 코드·테스트부터 읽는다.
- 이 파일은 짧게. 꼭 지킬 규칙은 `.claude/settings.json`의 hook·권한으로 강제한다.
- 세고 거르는 정해진 일은 스크립트로, 판단만 모델이 한다.
- 주제가 바뀌면 새 세션. 큰 작업은 계획 모드로 쪼개고 확인받은 뒤 실행.
- 조사·검증은 서브에이전트 여러 개 병렬. 잡일 서브에이전트는 싼 모델(haiku), 어려운 건 큰 모델.
- 브랜치마다 워크트리 따로 (`claude --worktree <이름>`).
- "다 했어요" 금지: `npm test` 통과해야 완료 (Stop hook이 강제).
- 삭제류 명령(rm -rf, force push, reset --hard 등)은 권한으로 막혀 있다. 배포는 막지 않음.
- 세 번 넘게 반복한 지시는 스킬(`.claude/skills/`)로 묶는다.
- 자주 보는 데이터는 전용 스크립트로 필요한 것만 읽는다.
- 결과는 diff·표·스크린샷으로 보고한다.
- 화면 바꾼 뒤엔 `browser-qa` 스킬(ECC에서 이것만 가져옴)로 콘솔 오류·모바일 화면 확인.
