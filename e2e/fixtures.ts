import { test as base, expect } from '@playwright/test';

// No test may reach the network: Gemini is stubbed per test, the rest is blocked.
// The Tailwind CDN is blocked too, so these tests do not cover styling.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route(url => url.hostname !== 'localhost', route => route.abort());
    await use(page);
  },
});
export { expect };
