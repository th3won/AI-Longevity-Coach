import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildUserPrompt, createCoachHandler } from '../server/coach';
import type { Generate } from '../server/coach';
import type { CoachRequest } from '../types';

const valid: CoachRequest = {
  goal: '숙면', sleepHours: 6.5, stress: '높음', exercise: '', mealDescription: '샐러드', weightKg: null, energy: 3,
};

let server: Server | undefined;
afterEach(() => { server?.close(); vi.restoreAllMocks(); });

const post = async (generate: Generate | null, body: string, headers: Record<string, string> = { 'Content-Type': 'application/json' }) => {
  server = createServer(createCoachHandler(generate));
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, { method: 'POST', headers, body });
  return { status: res.status, body: await res.json() };
};

describe('POST /api/coach', () => {
  it('검증된 입력을 넘기고 피드백을 돌려준다', async () => {
    const generate = vi.fn<Generate>(async () => '## 리포트');
    const image = { mimeType: 'image/png', data: 'AAAA' };
    expect(await post(generate, JSON.stringify({ ...valid, mealImage: image }))).toEqual({ status: 200, body: { feedback: '## 리포트' } });
    expect(generate).toHaveBeenCalledWith({ ...valid, mealImage: image });
  });

  it.each([
    ['깨진 JSON', '{'],
    ['범위 밖 수면', JSON.stringify({ ...valid, sleepHours: 25 })],
    ['잘못된 스트레스 값', JSON.stringify({ ...valid, stress: 'x' })],
    ['지원하지 않는 이미지', JSON.stringify({ ...valid, mealImage: { mimeType: 'image/gif', data: 'AAAA' } })],
    ['너무 긴 글', JSON.stringify({ ...valid, goal: 'a'.repeat(2001) })],
  ])('%s은(는) 400이고 AI를 호출하지 않는다', async (_, body) => {
    const generate = vi.fn<Generate>();
    expect((await post(generate, body)).status).toBe(400);
    expect(generate).not.toHaveBeenCalled();
  });

  it('JSON이 아니면 415, 키가 없으면 503', async () => {
    expect((await post(async () => 'ok', JSON.stringify(valid), { 'Content-Type': 'text/plain' })).status).toBe(415);
    server?.close();
    expect((await post(null, JSON.stringify(valid))).status).toBe(503);
  });

  it('업스트림 오류의 세부 내용을 노출하지 않는다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const failed = await post(async () => { throw new Error('secret detail'); }, JSON.stringify(valid));
    expect(failed.status).toBe(502);
    expect(JSON.stringify(failed.body)).not.toContain('secret');
    server?.close();
    const limited = await post(async () => { throw Object.assign(new Error(), { status: 429 }); }, JSON.stringify(valid));
    expect(limited.status).toBe(429);
  });

  it('빈 답변은 502', async () => {
    expect((await post(async () => undefined, JSON.stringify(valid))).status).toBe(502);
  });
});

it('비어 있는 항목은 "기록 없음"으로 전달한다', () => {
  const prompt = buildUserPrompt(valid);
  expect(prompt).toContain('어제 수면 시간: 6.5시간');
  expect(prompt).toContain('어제 운동: 기록 없음');
  expect(prompt).toContain('오늘 체중: 기록 없음');
});
