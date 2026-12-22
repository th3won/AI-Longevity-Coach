<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# AI Longevity Coach

식사, 수면, 스트레스, 운동, 체중을 기록하면 Gemini가 한국어로 생활 습관 피드백을 주는 웹 앱입니다.

- **오늘의 코칭**: 하루 기록과 식사 사진(선택)을 바탕으로 AI 피드백을 받습니다. AI 없이 기록만 저장할 수도 있습니다.
- **주간 리포트**: 저장한 최근 7일 기록으로 평균과 추이를 보여줍니다.

일반적인 건강 정보이며 의학적 진단이나 치료를 대신하지 않습니다.

## 실행

Node.js 22.18 이상이 필요합니다.

1. `npm install`
2. 프로젝트 루트에 `.env.local` 파일을 만들고 `GEMINI_API_KEY=발급받은_키`를 넣습니다.
3. `npm run dev` 실행 후 http://localhost:3000 접속

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 검사 후 `dist/` 생성 |
| `npm start` | 빌드 결과와 API를 함께 제공하는 운영 서버 |
| `npm test` | 테스트 |

| 환경 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `GEMINI_API_KEY` | 없음 | 필수. 서버에서만 읽습니다. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | 사용할 Gemini 모델 |
| `PORT` | `3000` | `npm start` 포트 |
| `HOST` | `127.0.0.1` | `npm start` 주소. 외부에 열려면 `0.0.0.0` |

## 구조와 데이터

- 브라우저는 `/api/coach`만 호출하고, `server/coach.ts`가 입력을 검증한 뒤 Gemini를 호출합니다. API 키는 브라우저로 전달되지 않습니다.
- 정적 호스팅(GitHub Pages 등)만으로는 AI 기능이 동작하지 않습니다. Node 서버가 필요합니다.
- 기록은 브라우저의 localStorage에만 저장됩니다. 코칭을 요청하면 그날의 입력과 사진이 Gemini API로 전송됩니다.
- `/api/coach`에는 로그인과 호출 제한이 없습니다. 인터넷에 공개하기 전에 앞단에 인증이나 호출 제한을 두세요.
