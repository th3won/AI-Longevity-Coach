import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { energy, goal, meal, openAt, press, row, sleep, weight } from './helpers';

const backup = (records: object, version = 1) => JSON.stringify({ app: 'ai-longevity-coach', version, records });

const importFile = async (page: Page, text: string) => {
  const choosing = page.waitForEvent('filechooser');
  await press(page, '기록 가져오기');
  const chooser = await choosing;
  await chooser.setFiles({ name: 'records.json', mimeType: 'application/json', buffer: Buffer.from(text) });
};

const stored = (page: Page) =>
  page.evaluate(() => Object.fromEntries(Object.entries(localStorage).map(([key, value]) => [key, JSON.parse(value)])));

test('records move to another browser through a file', async ({ page }) => {
  await openAt(page, '01T08:00'); // outside the report's week
  await meal(page).fill('아침: 잡곡밥');
  await openAt(page, '22T08:00');
  await weight(page).fill('71.2');
  await sleep(page).fill('6');
  await openAt(page, '24T08:00');
  await goal(page).fill('저녁 산책');
  await weight(page).fill('70.5');
  await energy(page).selectOption('4');
  await press(page, '주간 리포트');
  const downloading = page.waitForEvent('download');
  await press(page, '기록 내보내기');
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('ai-longevity-coach-2026-12-24.json');
  await expect(page.getByText('3일치 기록을 파일로 내보냈습니다')).toBeVisible();
  const file = await readFile(await download.path(), 'utf8');
  const before = await stored(page);

  await page.evaluate(() => localStorage.clear()); // what another browser, or a wiped one, looks like
  await page.reload();
  await press(page, '주간 리포트');
  await expect(page.getByText('아직 보여줄 기록이 없습니다')).toBeVisible();
  await expect(page.getByRole('button', { name: '기록 내보내기' })).toHaveCount(0);
  await importFile(page, file);
  await expect(page.getByText('3일치 기록을 가져왔습니다')).toBeVisible();
  await expect(row(page, '12월 22일')).toHaveText(['71.2', '6', '-']);
  await expect(row(page, '12월 24일')).toHaveText(['70.5', '-', '4']);
  expect(await stored(page)).toEqual(before);
});

test('an import fills blanks and never changes a value that is already here', async ({ page }) => {
  await openAt(page, '23T08:00');
  await weight(page).fill('71');
  await openAt(page, '24T08:00');
  await weight(page).fill('70');
  await press(page, '주간 리포트');
  const file = backup({ '2026-12-22': { weight: 72 }, '2026-12-23': { weight: 99, sleep: 7 }, '2026-12-24': { weight: 70 } });
  await importFile(page, file);
  const kept = '12월 23일 (수)에는 이미 다른 값이 있어서 그대로 두었습니다.';
  await expect(page.getByText(`2일치 기록을 가져왔습니다. ${kept}`, { exact: true })).toBeVisible();
  await expect(row(page, '12월 22일')).toHaveText(['72', '-', '-']);
  await expect(row(page, '12월 23일')).toHaveText(['71', '7', '-']);
  await expect(row(page, '12월 24일')).toHaveText(['70', '-', '-']);

  await importFile(page, file);
  await expect(page.getByText(`새로 가져온 기록이 없습니다. ${kept}`, { exact: true })).toBeVisible();
  await importFile(page, backup({ '2026-12-24': { weight: 70 } }));
  await expect(page.getByText('파일의 기록이 이 브라우저에 이미 모두 있습니다')).toBeVisible();
  await expect(page.getByRole('button', { name: '가져오기 되돌리기' })).toHaveCount(0);
});

test('a file that is not a readable backup is refused and changes nothing', async ({ page }) => {
  await openAt(page, '24T08:00');
  await weight(page).fill('70');
  await press(page, '주간 리포트');
  const before = await stored(page);
  const day = { '2026-12-23': { weight: 71 } };
  // Neighbours expect different messages, so that none can pass on the message of the one before.
  for (const [text, message] of [
    ['hello', '이 앱에서 내보낸 기록 파일이 아니거나'],
    [backup(day, 2), '더 새로운 버전의 앱에서'],
    [backup(day).slice(0, -3), '이 앱에서 내보낸 기록 파일이 아니거나'],
    [backup({}), '파일에 기록이 없습니다'],
    [JSON.stringify({ app: 'another-app', version: 1, records: day }), '이 앱에서 내보낸 기록 파일이 아니거나'],
  ]) {
    await importFile(page, text);
    await expect(page.getByText(message)).toBeVisible();
  }
  expect(await stored(page)).toEqual(before);
});

test('an import takes only values that the form could produce, and says so', async ({ page }) => {
  await openAt(page, '24T08:00');
  await press(page, '주간 리포트');
  await importFile(page, backup({
    '2026-12-22': { energy: 3.5, goal: 'x'.repeat(10_001) },
    '2026-12-23': { weight: 'heavy', sleep: 7, energy: 6, goal: ' ' },
    '2026-02-30': { weight: 70 },
    'another-app': { weight: 70 },
  }));
  await expect(page.getByText('1일치 기록을 가져왔습니다. 파일에 읽을 수 없는 값이 있어서')).toBeVisible();
  expect(await stored(page)).toEqual({ 'ai-longevity-coach:v1:2026-12-23': { sleep: 7 } });
});

test('an import that does not fit changes nothing', async ({ page }) => {
  await openAt(page, '22T08:00');
  await sleep(page).fill('6');
  await openAt(page, '24T08:00');
  await press(page, '주간 리포트');
  const before = await stored(page);
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.endsWith('2026-12-23')) throw new DOMException('', 'QuotaExceededError');
      setItem.call(this, key, value);
    };
  });
  await importFile(page, backup({ '2026-12-22': { weight: 71 }, '2026-12-23': { weight: 70.7 }, '2026-12-24': { weight: 70.5 } }));
  await expect(page.getByText('가져오지 못했습니다. 이 브라우저의 기록은 그대로입니다')).toBeVisible();
  expect(await stored(page)).toEqual(before);
});

test('an import can be undone without touching any other value', async ({ page }) => {
  await openAt(page, '23T08:00');
  await weight(page).fill('71');
  await openAt(page, '24T08:00');
  await press(page, '주간 리포트');
  const before = await stored(page);
  await importFile(page, backup({ '2026-12-21': { weight: 73 }, '2026-12-22': { weight: 72 }, '2026-12-23': { weight: 99, sleep: 7 } }));
  await expect(row(page, '12월 23일')).toHaveText(['71', '7', '-']);
  const corrected = { 'ai-longevity-coach:v1:2026-12-21': { weight: 73.5 } }; // meanwhile, in another tab
  await page.evaluate(all => Object.entries(all).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value))), corrected);
  await press(page, '가져오기 되돌리기');
  await expect(page.getByText('가져온 기록을 되돌렸습니다')).toBeVisible();
  await expect(row(page, '12월 22일')).toHaveText(['-', '-', '-']);
  await expect(row(page, '12월 23일')).toHaveText(['71', '-', '-']);
  expect(await stored(page)).toEqual({ ...before, ...corrected });
  await expect(page.getByRole('button', { name: '가져오기 되돌리기' })).toHaveCount(0);
});

test('an export says which days it could not read, and never makes an empty file', async ({ page }) => {
  let downloads = 0;
  page.on('download', () => downloads++);
  const damage = (day: string) => page.evaluate(key => localStorage.setItem(key, '{"weight":'), `ai-longevity-coach:v1:2026-12-${day}`);
  await openAt(page, '24T08:00');
  await weight(page).fill('70');
  await damage('23');
  await press(page, '주간 리포트');
  await press(page, '기록 내보내기');
  await expect(page.getByText('1일치 기록을 파일로 내보냈습니다. 1일치는 손상되어')).toBeVisible();
  await expect.poll(() => downloads).toBe(1);
  await damage('24');
  await press(page, '기록 내보내기');
  await expect(page.getByText('내보낼 수 있는 기록이 없습니다')).toBeVisible();
  expect(downloads).toBe(1);
});

test('the result of a first import stays in view when the charts appear above it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await openAt(page, '24T08:00');
  await page.addStyleTag({ content: '* { overflow-anchor: none; }' }); // as in a browser without scroll anchoring
  await press(page, '주간 리포트');
  await importFile(page, backup({ '2026-12-24': { weight: 70, sleep: 7, energy: 4 } }));
  await expect(page.locator('.recharts-surface').first()).toBeAttached();
  await expect(page.getByText('1일치 기록을 가져왔습니다')).toBeInViewport();
});
