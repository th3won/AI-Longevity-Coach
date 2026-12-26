# 설계

## 구조
```
index.tsx → App (탭 전환)
             ├─ DailyLog (날짜 이동) → DailyForm (하루치 입력)
             │                          ├─ 입력할 때마다 ──→ services/records → localStorage
             │                          └─ 제출할 때 ─────→ services/coachService → POST /api/coach
             │                                              └→ FeedbackDisplay (제출할 때 로드, react-markdown)
             └─ WeeklyReport (탭을 열 때 로드, recharts) ←── services/records
                 └─ RecordStorage (내보내기, 가져오기, 삭제) → services/backup → services/records

vite (개발 서버, preview) → server/coach → Gemini API
```

- 서버가 하는 일은 `/api/coach` 하나다. 브라우저에서 받은 오늘 기록과 사진을 API 키와 함께 Gemini로 넘기고 답을 돌려준다. 아무것도 저장하지 않는다. Vite 플러그인(`vite.config.ts`)이라 `npm run dev`와 `npm run preview`에서만 돈다. `dist`만 정적 호스팅에 올리면 기록은 되지만 코칭은 되지 않는다.
- API 키는 `server/`에서만 쓴다. `define`이나 `VITE_` 변수로 브라우저에 넘기지 않는다. 브라우저 코드에서 `server/`를 불러오지 않는다.
- 기록은 localStorage에 있다. 사진, 답변, 오류는 컴포넌트 상태라 날짜나 탭을 바꾸면 사라진다.
- recharts와 react-markdown은 필요할 때 불러온다. 첫 화면 번들에 다시 넣지 않는다. Gemini SDK는 서버에만 있다.
- 답변은 `FeedbackDisplay`로만 보여준다. 의료 조언이 아니라는 안내가 그 안에 있다. 안내와 지시문의 `[안전]` 항목은 같은 말을 해야 하므로 함께 고친다.
- 답변의 마크다운은 `react-markdown`으로 그린다. `remark-cjk-friendly`는 `**물(2L)**를`처럼 굵은 글씨 뒤에 조사가 붙어도 별표가 남지 않게 한다. 문장 바로 아래의 `---`가 문장을 제목으로 만들거나 들여쓴 문장이 코드가 되지 않게 두 규칙을 끈다. 답변 전체를 감싼 코드 블록은 벗긴다. 표와 취소선(`remark-gfm`)은 지원하지 않는다. `7~8시간`의 물결표가 취소선으로 읽힐 수 있어서다.
- 지시문은 `server/coach.ts`에 있고 `systemInstruction`으로, 기록과 사진은 `contents`로 보낸다. 사용자가 쓰거나 가져온 글이 지시문과 섞이지 않는다.
- 사진은 `services/coachService.ts`의 `redrawPhoto`를 거쳐서만 보낸다. 새로 그리면서 숨은 정보를 빼고, 방향을 바로잡고, 긴 변을 2048px로 줄인다. 원본 파일을 보내는 길을 따로 만들지 않는다.
- Gemini 클라이언트는 호출할 때 만든다. 키가 없어도 앱은 뜨고, 코칭을 요청할 때 무엇을 설정할지 알린다.

## 기록 저장
- localStorage는 `services/records.ts`에서만 다룬다. 하루에 항목 하나, 키는 `ai-longevity-coach:v1:YYYY-MM-DD`다. 옛 코드가 읽을 수 없게 모양을 바꾸면 버전을 올리고 옛 항목을 옮긴다.
- 날짜는 사용자의 현지 날짜다(`services/days.ts`). `toISOString()`은 UTC 날짜라 한국에서는 오전 9시 전에 어제가 된다.
- 저장할 때는 바뀐 필드만 고친다. 탭을 두 개 열어도 서로의 입력을 지우지 않는다.
- 범위를 벗어난 숫자는 빈칸으로 저장하고 화면에 알린다. 읽을 때도 다시 검사하므로 손상된 항목은 그날만 빈 기록이 된다.
- 날짜가 바뀐 뒤 화면으로 돌아오면 새 날짜의 폼을 연다. 화면을 보는 중에 자정이 지나면 폼을 그대로 두고 지난 날짜로 표시한다.
- localStorage는 포트까지 포함한 주소마다 따로다. 그래서 개발 서버는 3000번 포트가 사용 중이면 다른 포트로 넘어가지 않고 멈춘다(`strictPort`).

## 기록 파일
- `services/backup.ts`가 만들고 읽는다. 모양은 `{ app, version, records: { "YYYY-MM-DD": { … } } }`인 JSON이다. 옛 코드가 읽을 수 없게 바꾸면 `version`을 올린다. 더 높은 버전의 파일은 읽지 않고 알린다.
- 가져오기는 빈칸만 채운다. 기록에 입력 시각이 없어서 두 값 중 어느 쪽이 새것인지 알 수 없다. 값이 다르면 브라우저의 값을 두고 그 날짜를 알린다.
- 파일의 값을 쓰려면 그 칸을 비우고 다시 가져온다. 같은 이유로, 지운 값도 파일에 있으면 되살아난다.
- 폼으로 입력할 수 있는 값만 받는다. 저장된 값을 읽을 때와 같은 규칙(`toRecord`)이고, 뺀 값이 있으면 알린다.
- 다 저장하지 못하면 아무것도 바꾸지 않는다. 가져온 직후에는 되돌릴 수 있고, 그사이 고친 값은 그대로 둔다. 엉뚱한 파일을 골라도 확인 창 없이 되돌리게 하려는 것이다.

## 오류 처리
- 사용자에게 그대로 보여줄 메시지는 `CoachingError`나 `BackupError`로 던진다. 서버는 그런 메시지만 `{ error }`에 담는다.
- 그 밖의 오류는 콘솔에 남기고 화면에는 일반 안내를 보여준다. Gemini 오류의 내용은 서버를 띄운 터미널에만 남는다.

## UI
- 강조색은 emerald, 안내는 sky, 오류는 red. 카드는 흰 배경, `rounded-lg`, 회색 테두리.
- 모든 입력에 `label`을 연결한다.
- 입력칸에는 예시 값을 넣지 않고 `placeholder`로만 보여준다. 넣으면 사용자의 기록으로 저장된다.
- 차트 하나에 축은 하나다. 막대는 0부터 그리고, 체중 선은 값의 범위에 맞춘다. 색은 같은 항목의 요약 카드와 맞춘다. 차트의 모든 값은 표로도 보여준다.

## 외부 의존
`index.html`은 Tailwind Play CDN과 AI Studio용 import map을 쓴다. Vite 빌드는 import map을 쓰지 않는다. Tailwind를 빌드에 포함하면 CDN 의존이 사라지지만, AI Studio에서 계속 편집할지 먼저 정해야 한다.
