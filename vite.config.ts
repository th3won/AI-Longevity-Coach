import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createCoachHandler } from './server/coach';

// The key stays in this Node process. Never pass it to `define`: that would write it into the public bundle.
const coachApi = (apiKey: string | undefined): Plugin => {
  const handler = createCoachHandler(apiKey);
  return {
    name: 'coach-api',
    configureServer: server => { server.middlewares.use('/api/coach', handler); },
    configurePreviewServer: server => { server.middlewares.use('/api/coach', handler); },
  };
};

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        // Saved records belong to one address, port included. On another port they would seem lost.
        strictPort: true,
        host: '0.0.0.0',
      },
      plugins: [react(), coachApi(env.GEMINI_API_KEY)],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
