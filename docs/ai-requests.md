# AI 요청 처리 (식단 사진·말로 적기·레시피)

앱(득근)은 API 키 없이 AI 기능을 쓰려고, 비공개 데이터 레포(`PARABELLUM-9x19/workout-data`, main 브랜치)에 요청 파일을 올린다.
예약된 Claude 세션(3시간마다, 06:50~21:50 KST)이 처리해서 결과 파일을 같은 레포에 올리고, 앱이 동기화 때 받아간다.

## 파일
| 경로 | 누가 | 내용 |
|---|---|---|
| `requests/<id>.json` | 앱 | 요청 본문 |
| `requests/<id>.jpg` | 앱 | 사진 요청일 때 사진 (긴 변 1024px) |
| `responses/<id>.json` | 처리 세션 | 결과. **이 파일이 있으면 처리 끝** |

멱등 규칙: 처리 세션은 `responses/<id>.json`이 이미 있는 요청은 건너뛴다. 결과는 한 요청에 한 번만 쓴다(덮어쓰지 않음).
재고·식단 반영은 앱이 결과를 받을 때 한 번만 한다(요청 상태 sent → done 전환 때). 그래서 회차가 실패하거나 겹쳐도 이중 차감이 안 생긴다.
처리 못 한 요청은 그대로 남아서 다음 회차가 처리한다. 요청 파일은 지우지 않는다.

## 요청 (`requests/<id>.json`)
공통: `id`, `type`(`photo` | `note` | `recipe` | `import`), `createdAt`(ISO)

- `photo`: `slot`(아침·점심·저녁·간식), `date`(YYYY-MM-DD). 같은 이름의 `.jpg`가 사진
- `note`: `text`(사용자가 아무렇게나 쓴 문장: 장보기·먹은 것·남은 양), `date`, `pantry`(보낼 때의 재고 `[{name, qty, unit}]`)
- `recipe`: `pantry`(재고), `goal`(근비대=벌크업 | 근력 | 체력=커팅), `meal`(아침·점심·저녁, 사용자가 고르거나 시각으로 자동), `time`(HH:MM 보낸 시각), `left`(`{kcal, p, goalP, mealP}` 오늘 남은 칼로리·단백질, 하루 단백질 목표, 이번 끼니에 채울 단백질. 없을 수 있음)
- `import`: `urls`(링크 1~10개, 주로 인스타 게시물·릴스), `text`(공유할 때 같이 온 글, 없을 수 있음). 인스타 공유 메뉴·링크 붙여넣기·저장 목록 내보내기에서 옴. 앱이 이미 보낸 링크는 다시 안 보냄

## 결과 (`responses/<id>.json`)
모두 `id`, `type`을 그대로 넣고, 숫자는 숫자로. kcal 정수, 단백질·탄수·지방(p·c·f) g 소수 1자리.

- `photo`:
  `{ "items": [{ "name", "serving", "kcal", "p", "c", "f", "confidence": "high|mid|low" }], "note": "추정 근거나 주의 한 줄" }`
  음식이 안 보이면 `items: []`와 `note`에 이유.
- `note`:
  `{ "reply": "반영한 내용 한 줄 (반말)", "pantry": [{ "name", "qty", "unit" }], "meals": [{ "name", "serving", "kcal", "p", "c", "f", "slot", "date" }] }`
  `pantry`의 qty는 **변화량**(산 것 +, 먹거나 쓴 것 −). "이제 5개 남음"처럼 남은 양을 말하면 보낸 `pantry`와 비교해 차이를 넣는다.
  재고 이름은 보낸 `pantry`에 있는 이름을 그대로 쓴다(새 재료는 짧은 일반 이름). 단위는 개·g·kg·팩·봉·ml·L·장·줌 중에서.
  먹은 것은 `meals`에도 넣는다(시간이 없으면 slot은 문장으로 짐작, 모르면 "간식"). 장보기만이면 `meals: []`.
- `recipe`:
  `{ "recipes": [{ "title", "minutes", "kcal", "p", "c", "f", "uses": [{ "name", "qty", "unit" }], "missing": [{ "name", "qty", "unit" }], "steps": ["..."] }] }`
  3개. 1인분 기준. 재고에 있는 재료 위주(`uses`는 재고 이름·단위 그대로), 없는 건 `missing`. 벌크업이면 단백질 많이, `left`에 맞춰서.
  끼니별로 다르게:
  - 아침: 간단하게. 조리 5~10분(`minutes` ≤ 10), 재료 3~4개, 불 거의 안 쓰는 것(그릭요거트·계란·두부·프로틴 등). 단백질은 `mealP` 정도.
  - 점심: 15~20분 이내 보통 한 끼. 단백질 `mealP` 정도.
  - 저녁: 제대로 요리하는 것(볶음·찜·구이 등, 30분 안팎 괜찮음). 남은 단백질 `mealP`(= 오늘 남은 단백질, 기록된 외식 점심은 이미 빠짐)를 이 한 끼로 최대한 채우기. 많으면 2인분 분량·사이드(계란·두부 추가)도 제안.
  `meal`이 없는 옛 요청은 `time`/`createdAt`(KST)으로 끼니 짐작.

- `import`:
  `{ "recipes": [{ "title", "minutes", "kcal", "p", "c", "f", "uses": [{ "name", "qty", "unit" }], "missing": [], "steps": ["..."], "source": "<요청의 url 그대로>" }], "failed": [{ "url", "reason" }] }`
  링크마다 게시물 캡션을 읽어서 레시피로 정리 (1인분 기준으로 환산, 영양은 추정). `uses`엔 재료 전부(이름·양·단위), `missing`은 빈 배열.
  읽는 순서: WebFetch로 링크 → 안 되면 `https://www.instagram.com/p/<코드>/embed/captioned/` (릴스도 같은 코드) → 그래도 안 되면 요청의 `text`.
  레시피가 아닌 게시물(운동 영상 등)이거나 캡션을 못 읽으면 `failed`에 짧은 이유(반말, 예: "캡션을 못 읽었어. 캡션 복사해서 링크랑 같이 붙여넣어줘", "레시피 게시물이 아니야").
  모든 링크는 `recipes` 아니면 `failed` 중 하나에 꼭 들어가야 함. 앱은 결과를 받으면 레시피북에 바로 넣음(같은 source면 건너뜀).

영양값은 식약처 식품영양성분 DB·일반 평균값 기준으로 추정. 사진은 정확하지 않으니 confidence를 솔직하게.
