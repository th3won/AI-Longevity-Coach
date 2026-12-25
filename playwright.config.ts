import { defineConfig } from '@playwright/test';

// Two production builds: one with a dummy key, one with no key at all.
const server = (name: string, port: number, key: string) => ({
  command: `npx vite build --outDir .e2e/${name} --logLevel error && npx vite preview --outDir .e2e/${name} --port ${port} --strictPort`,
  url: `http://localhost:${port}`,
  env: { GEMINI_API_KEY: key },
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
  webServer: [server('with-key', 4173, 'e2e-dummy-key'), server('no-key', 4174, '')],
});
