import { defineConfig } from '@playwright/test';
import { GEMINI_PORT, KEY } from './e2e/fixtures';

// Two production builds: one with a dummy key, one with no key at all.
const server = (name: string, port: number, key: string) => ({
  command: `npx vite build --outDir .e2e/${name} --logLevel error && npx vite preview --outDir .e2e/${name} --port ${port} --strictPort`,
  url: `http://localhost:${port}`,
  env: {
    GEMINI_API_KEY: key,
    GOOGLE_GEMINI_BASE_URL: `http://localhost:${GEMINI_PORT}`,
    GOOGLE_VERTEX_BASE_URL: `http://localhost:${GEMINI_PORT}`,
    GOOGLE_GENAI_USE_VERTEXAI: 'true', // as on a computer set up for Google Cloud: the app must not follow it
  },
  reuseExistingServer: false,
});

export default defineConfig({
  testDir: './e2e',
  timeout: 20_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // Korea is ahead of UTC, so a day computed in UTC by mistake shows up in the tests.
  use: { trace: 'retain-on-failure', locale: 'ko-KR', timezoneId: 'Asia/Seoul' },
  projects: [
    { name: 'with-key', testIgnore: 'no-key.spec.ts', use: { baseURL: 'http://localhost:4173' } },
    { name: 'no-key', testMatch: 'no-key.spec.ts', use: { baseURL: 'http://localhost:4174' } },
  ],
  webServer: [server('with-key', 4173, KEY), server('no-key', 4174, '')],
});
