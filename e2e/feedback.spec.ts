import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { goal, press } from './helpers';

/** Opens the app and has Gemini answer with this text. Returns the box that holds the answer. */
const answer = async (page: Page, text: string) => {
  await page.route('https://generativelanguage.googleapis.com/**', route =>
    route.fulfill({ json: { candidates: [{ content: { role: 'model', parts: [{ text }] } }] } }));
  await page.goto('/');
  await goal(page).fill('숙면하기');
  await press(page, 'AI 코칭 받기');
  const box = page.getByTestId('feedback');
  await expect(box).toBeVisible();
  return box;
};

test('the markdown of an answer is shown as headings, lists and bold text', async ({ page }) => {
  const box = await answer(page, [
    '안녕하세요, 웰비예요!',
    '',
    '## 오늘의 추천',
    '- **저녁 산책** 20분',
    '- 물 마시기',
    '  - 식사 전 한 잔',
    '',
    '### 이유',
    '1. 혈당이 안정됩니다',
    '2. 잠이 잘 옵니다',
    '',
    '# 다음 목표',
    '* 7~8시간 자고 20~30분 걷기',
  ].join('\n'));

  await expect(box.getByRole('heading')).toHaveText(['오늘의 추천', '이유', '다음 목표']);
  await expect(box.getByRole('paragraph').filter({ hasText: '안녕하세요, 웰비예요!' })).toBeVisible();
  await expect(box.getByRole('listitem')).toHaveCount(6);
  await expect(box.getByRole('listitem').filter({ hasText: '물 마시기' }).getByRole('listitem')).toHaveText('식사 전 한 잔');
  await expect(box.locator('strong')).toHaveText('저녁 산책');
  await expect(box.getByText('7~8시간 자고 20~30분 걷기')).toBeVisible();
  await expect(box).not.toContainText(/[*#]/);
});

// Standard markdown leaves these asterisks in place, because a Korean particle follows the punctuation.
test('bold text that ends in punctuation is bold when a particle follows it', async ({ page }) => {
  const box = await answer(page, '**물(2L)**를 마시고 **"일찍 자기"**를 지켜보세요.');
  await expect(box.locator('strong')).toHaveText(['물(2L)', '"일찍 자기"']);
  await expect(box).not.toContainText('*');
});

test('an answer cannot add HTML, load a picture or link to another site', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', request => {
    if (request.url().includes('example.com')) outside.push(request.url());
  });
  const box = await answer(page, [
    '<img src="https://example.com/html.png" onerror="document.title=\'hacked\'">',
    '',
    '![식단 사진](https://example.com/photo.png?goal=secret) 다음은 [자세히 보기](https://example.com/more)입니다.',
  ].join('\n'));
  await expect(box.getByText('식단 사진 다음은 자세히 보기입니다.')).toBeVisible();
  await expect(box.locator('img, a, script')).toHaveCount(0);
  await expect(page).toHaveTitle('AI Longevity Coach');
  expect(outside).toEqual([]);
});

test('nothing is sent when the code that shows the answer cannot be loaded', async ({ page }) => {
  let calls = 0;
  await page.route('https://generativelanguage.googleapis.com/**', route => {
    calls++;
    return route.abort();
  });
  await page.route('**/FeedbackDisplay-*.js', route => route.abort());
  await page.goto('/');
  await goal(page).fill('숙면하기');
  await press(page, 'AI 코칭 받기');
  await expect(page.getByText('피드백을 생성하는 중 오류가 발생했습니다')).toBeVisible();
  expect(calls).toBe(0);
});

test('an answer wrapped whole in a code fence is still formatted', async ({ page }) => {
  const box = await answer(page, '```markdown\n## 오늘의 추천\n- **저녁 산책** 20분\n```\n');
  await expect(box.getByRole('heading')).toHaveText(['오늘의 추천']);
  await expect(box.getByRole('listitem')).toHaveText('저녁 산책 20분');
  await expect(box).not.toContainText(/[`*#]/);
});

test('a divider or an indent does not turn a sentence into a heading or code', async ({ page }) => {
  const box = await answer(page, '물을 충분히 마셔보세요.\n---\n## 다음 목표\n\n    일찍 자면 좋아요.');
  await expect(box.getByRole('heading')).toHaveText(['다음 목표']);
  await expect(box.getByRole('separator')).toHaveCount(1);
  await expect(box.getByRole('paragraph').filter({ hasText: '물을 충분히 마셔보세요.' })).toBeVisible();
  await expect(box.getByRole('paragraph').filter({ hasText: '일찍 자면 좋아요.' })).toBeVisible();
  await expect(box.locator('code')).toHaveCount(0);
});
