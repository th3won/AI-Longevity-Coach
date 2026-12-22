import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import type { Plugin } from 'vite';
import { coachHandlerFromEnv } from './server/coach.ts';

// API 키는 개발 서버(Node) 안에서만 쓴다. define으로 넘기면 브라우저 번들에 그대로 노출된다.
const coachApi = (env: Record<string, string>): Plugin => ({
  name: 'coach-api',
  configureServer(server) {
    server.middlewares.use('/api/coach', coachHandlerFromEnv(env));
  },
});

export default defineConfig(({ mode }) => ({
  server: { port: 3000 },
  plugins: [react(), tailwindcss(), coachApi(loadEnv(mode, '.', ''))],
}));
