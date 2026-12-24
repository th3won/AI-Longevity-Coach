import { test as base, expect } from '@playwright/test';

// No test may reach the network: Gemini is stubbed per test, the rest is blocked.
// The Tailwind CDN is blocked too, so these tests do not cover styling.
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(url => url.hostname !== 'localhost', route => route.abort());
    await use(context);
  },
});
export { expect };
