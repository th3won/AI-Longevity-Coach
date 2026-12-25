import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const GEMINI = 'https://generativelanguage.googleapis.com/**';
const submit = (page: Page) => page.getByRole('button', { name: 'AI 코칭 받기' }).click();
const ANSWER = { candidates: [{ content: { role: 'model', parts: [{ text: '## 오늘의 추천\n- 저녁 산책 20분' }] } }] };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('sends the entered data and photo, then shows the coaching', async ({ page }) => {
  let body = '';
  let url = '';
  await page.route(GEMINI, route => {
    url = route.request().url();
    body = route.request().postData() ?? '';
    return route.fulfill({ json: ANSWER });
  });
  await page.goto('/');
  await page.getByLabel('오늘의 목표').fill('숙면하기');
  await page.getByLabel('오늘 체중 (kg)').fill('70.5');
  await page.getByLabel('오늘 에너지').selectOption('4');
  await page.locator('#file-upload').setInputFiles({ name: 'meal.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByAltText('Meal preview')).toBeVisible();
  await submit(page);
  await expect(page.getByRole('heading', { name: '오늘의 추천' })).toBeVisible();
  await expect(page.getByText('저녁 산책 20분')).toBeVisible();
  expect(url).toContain('/models/gemini-3.5-flash-lite:generateContent');
  expect(body).toContain('오늘의 목표: 숙면하기');
  expect(body).toContain('오늘 체중: 70.5 kg');
  expect(body).toContain('오늘 에너지: 4 / 5');
  expect(body).toContain('어제 운동: 기록 없음');
  expect(body).toContain(PNG.toString('base64'));
});

test('the coaching is marked as no medical advice, and Gemini is told to give none', async ({ page }) => {
  let body = '';
  await page.route(GEMINI, route => {
    body = route.request().postData() ?? '';
    return route.fulfill({ json: ANSWER });
  });
  await page.goto('/');
  await expect(page.getByText('사진에 촬영 위치가 들어 있으면 함께 전송됩니다.')).toBeVisible();
  await expect(page.getByText('무료 Gemini 키로 보내면 Google이 제품 개선에 쓰고 사람이 읽을 수 있습니다.')).toBeVisible();
  await expect(page.getByText('답변은 AI가 만든 참고용이며 의료 조언이 아닙니다.')).toBeVisible();
  await page.getByLabel('오늘의 목표').fill('숙면하기');
  await submit(page);
  // One element holds the notice and then the answer, so that neither can be shown alone.
  await expect(page.getByText(/^의료 조언이 아닙니다.*저녁 산책 20분$/)).toBeVisible();
  await expect(page.getByText(/^AI가 만든 .*먼저 의사와 상의하세요.*119에 전화하세요\.$/)).toBeVisible();
  // The rules travel apart from what the user typed, and outrank every other instruction.
  const { systemInstruction, contents } = JSON.parse(body);
  const safety = JSON.stringify(systemInstruction).split('[안전]')[1];
  for (const rule of ['보다 우선합니다', '병이 있는지', '약을 권하거나', '의사와 상의하라고', '119에 전화하라는 안내만']) {
    expect(safety).toContain(rule);
  }
  expect(JSON.stringify(contents)).toContain('숙면하기');
  expect(JSON.stringify(contents)).not.toContain('병이 있는지');
});

test('shows an error when Gemini fails', async ({ page }) => {
  await page.route(GEMINI, route => route.fulfill({ status: 400, json: { error: { code: 400, message: 'bad' } } }));
  await page.goto('/');
  await page.getByLabel('오늘의 목표').fill('숙면하기');
  await submit(page);
  await expect(page.getByText('피드백을 생성하는 중 오류가 발생했습니다')).toBeVisible();
  await expect(page.getByLabel('오늘의 목표')).toHaveValue('숙면하기');
});

test('shows an error when Gemini returns no text', async ({ page }) => {
  await page.route(GEMINI, route => route.fulfill({ json: { candidates: [] } }));
  await page.goto('/');
  await page.getByLabel('오늘의 목표').fill('숙면하기');
  await submit(page);
  await expect(page.getByText('피드백을 생성하는 중 오류가 발생했습니다')).toBeVisible();
});

test('accepts a dropped photo', async ({ page }) => {
  await page.goto('/');
  const dataTransfer = await page.evaluateHandle(b64 => {
    const dt = new DataTransfer();
    dt.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'meal.png', { type: 'image/png' }));
    return dt;
  }, PNG.toString('base64'));
  await page.getByTestId('meal-dropzone').dispatchEvent('drop', { dataTransfer });
  await expect(page.getByAltText('Meal preview')).toBeVisible();
});

test('rejects photos over 10MB and files that are not images', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#file-upload');
  await input.setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await expect(page.getByText('10MB 이하만')).toBeVisible();
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
  await expect(page.getByText('이미지 파일만')).toBeVisible();
  await expect(page.getByAltText('Meal preview')).toHaveCount(0);
});

test('does not call Gemini with an empty form or a refused number', async ({ page }) => {
  let calls = 0;
  await page.route(GEMINI, route => {
    calls++;
    return route.abort();
  });
  await page.goto('/');
  await submit(page);
  await expect(page.getByText('기록을 한 가지 이상 입력한 뒤')).toBeVisible();
  await page.getByLabel('오늘 체중 (kg)').fill('752');
  await submit(page);
  await expect(page.getByLabel('오늘 체중 (kg)')).toBeFocused();
  await expect(page.getByText('20~300 사이의 숫자만')).toBeVisible();
  expect(calls).toBe(0);
});
