import { test, expect } from './fixtures';

test('without an API key the app renders and explains what to set', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '오늘의 건강 기록' })).toBeVisible();
  await page.getByLabel('오늘의 목표').fill('숙면하기');
  await page.getByRole('button', { name: 'AI 코칭 받기' }).click();
  await expect(page.getByText('GEMINI_API_KEY')).toBeVisible();
});
