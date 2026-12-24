# 설계

## 구조
```
index.tsx → App (탭 전환)
             ├─ DailyLog ──(제출할 때 로드)──→ services/geminiService → Gemini API
             └─ WeeklyReport (탭을 열 때 로드, recharts)
```

- 서버가 없다. 브라우저가 Gemini를 직접 호출한다.
- 상태는 컴포넌트 안에만 있다. 탭을 바꾸면 입력값도 초기화된다.
- recharts와 Gemini SDK는 필요할 때 불러온다. 첫 화면 번들에 다시 넣지 않는다.
- Gemini 클라이언트는 호출할 때 만든다. 모듈 최상위에서 만들면 키가 없을 때 앱 전체가 뜨지 않는다.

## 오류 처리
- 사용자에게 그대로 보여줄 메시지는 `CoachingError`로 던진다.
- 그 밖의 오류는 콘솔에 남기고 화면에는 일반 안내를 보여준다.

## UI
- 강조색은 emerald, 안내는 sky, 오류는 red. 카드는 흰 배경, `rounded-lg`, 회색 테두리.
- 모든 입력에 `label`을 연결한다.

## 외부 의존
`index.html`은 Tailwind Play CDN과 AI Studio용 import map을 쓴다. Vite 빌드는 import map을 쓰지 않는다. Tailwind를 빌드에 포함하면 CDN 의존이 사라지지만, AI Studio에서 계속 편집할지 먼저 정해야 한다.
