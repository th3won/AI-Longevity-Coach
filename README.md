<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1-4bbtkcvptfXko5nDxgAyEXIYyUiS7-j

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key. Use a key from a project with billing enabled: with a free key, Google may use your health records to improve its products and people may read them, and the [terms](https://ai.google.dev/gemini-api/terms) ask you not to send personal information
3. Run the app:
   `npm run dev`

Records are saved in the browser, for the address you opened (`http://localhost:3000`). Another browser, device or port starts empty. To back them up or move them, use **기록 내보내기** and **기록 가져오기** at the bottom of **주간 리포트**.

> The key stays in the Vite process and is not part of the built files. The coaching works with `npm run dev` and `npm run preview`, not when `dist` is put on a static host or when the app runs only in the browser. Do not open the server to the internet: anyone who reaches it can use your quota. See [docs/SECURITY.md](docs/SECURITY.md).

## Verify

`npm run verify` runs the typecheck and the end-to-end tests. No API key is needed. The first time, run `npx playwright install chromium`.
