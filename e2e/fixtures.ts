import { createServer } from 'node:http';
import { test as base, expect } from '@playwright/test';

export const KEY = 'e2e-dummy-key';
export const GEMINI_PORT = 4175;

/** Stands in for Gemini. The app's server is pointed at it in playwright.config.ts. */
export interface Gemini {
  requests: { url: string; key: unknown; body: string }[];
  status: number;
  answer: object;
}

// No test may reach the network: the app's server gets the stand-in for Gemini, the browser only the app.
// The Tailwind CDN is blocked too, so these tests do not cover styling.
export const test = base.extend<{ gemini: Gemini }>({
  context: async ({ context }, use) => {
    await context.route(url => url.hostname !== 'localhost', route => route.abort());
    await use(context);
  },
  // One port, so tests that use this must be in one file that runs in order.
  gemini: async ({}, use) => {
    const gemini: Gemini = {
      requests: [],
      status: 200,
      answer: { candidates: [{ content: { role: 'model', parts: [{ text: '## 오늘의 추천\n- 저녁 산책 20분' }] } }] },
    };
    const server = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk);
      gemini.requests.push({ url: req.url!, key: req.headers['x-goog-api-key'], body: Buffer.concat(chunks).toString() });
      res.writeHead(gemini.status, { 'Content-Type': 'application/json' }).end(JSON.stringify(gemini.answer));
    });
    await new Promise<void>((resolve, reject) => server.once('error', reject).listen(GEMINI_PORT, resolve));
    await use(gemini);
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  },
});
export { expect };
