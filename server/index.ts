import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { coachHandlerFromEnv } from './coach.ts';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const envFile = path.join(root, '.env.local');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const coach = coachHandlerFromEnv(process.env);

const server = createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    if (pathname === '/api/coach') return await coach(req, res);

    const file = path.join(dist, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    if (!file.startsWith(dist + path.sep)) throw new Error('dist 밖의 경로');
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

const port = Number(process.env.PORT) || 3000;
// 인증이 없으므로 기본은 이 컴퓨터에서만 접속된다. 외부 공개는 HOST로 명시한다.
const host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => console.log(`http://${host}:${port}`));
