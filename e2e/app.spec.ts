import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const GEMINI = 'https://generativelanguage.googleapis.com/**';
const submit = (page: Page) => page.getByRole('button', { name: 'AI 코칭 받기' }).click();
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('sends the entered data and photo, then shows the coaching', async ({ page }) => {
  let body = '';
  await page.route(GEMINI, route => {
    body = route.request().postData() ?? '';
    return route.fulfill({
      json: { candidates: [{ content: { role: 'model', parts: [{ text: '## 오늘의 추천\n- 저녁 산책 20분' }] } }] },
    });
  });
  await page.goto('/');
  await page.getByLabel('오늘의 목표').fill('숙면하기');
  await page.locator('#file-upload').setInputFiles({ name: 'meal.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByAltText('Meal preview')).toBeVisible();
  await submit(page);
  await expect(page.getByRole('heading', { name: '오늘의 추천' })).toBeVisible();
  await expect(page.getByText('저녁 산책 20분')).toBeVisible();
  expect(body).toContain('숙면하기');
  expect(body).toContain(PNG.toString('base64'));
});

test('shows an error when Gemini fails', async ({ page }) => {
  await page.route(GEMINI, route => route.fulfill({ status: 400, json: { error: { code: 400, message: 'bad' } } }));
  await page.goto('/');
  await submit(page);
  await expect(page.getByText('피드백을 생성하는 중 오류가 발생했습니다')).toBeVisible();
});

test('shows an error when Gemini returns no text', async ({ page }) => {
  await page.route(GEMINI, route => route.fulfill({ json: { candidates: [] } }));
  await page.goto('/');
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

test('weekly report draws both charts and its summary matches the data', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '주간 리포트' }).click();
  await expect(page.getByText('6.8 시간')).toBeVisible();
  await expect(page.getByText('3.9 / 5')).toBeVisible();
  await expect(page.getByText('-0.9 kg')).toBeVisible();
  await expect(page.locator('.recharts-line')).toHaveCount(2);
  await expect(page.locator('.recharts-bar-rectangle')).toHaveCount(7);
});
