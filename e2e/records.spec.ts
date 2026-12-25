import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

// Every value below is made up. Times are Korean: 08:00 there is still the day before in UTC.
const at = (time: string) => new Date(`2026-12-${time}:00+09:00`);
const openAt = async (page: Page, time: string) => {
  await page.clock.setFixedTime(at(time));
  await page.goto('/');
};

const goal = (page: Page) => page.getByLabel('오늘의 목표');
const weight = (page: Page) => page.getByLabel('체중 (kg)');
const sleep = (page: Page) => page.getByLabel('수면 (시간)');
const energy = (page: Page) => page.getByLabel(/^(오늘|이날) 에너지/);
const meal = (page: Page) => page.getByLabel(/^(오늘|이날) 식사/);

const press = (page: Page, name: string) => page.getByRole('button', { name }).click();
// The cells of one day in the report's table: weight, sleep, energy.
const row = (page: Page, day: string) => page.getByRole('row', { name: day }).getByRole('cell');

test('what was typed survives a reload and a tab change', async ({ page }) => {
  await page.goto('/');
  await goal(page).fill('저녁 산책');
  await sleep(page).fill('7.5');
  await expect(page.getByText('이 브라우저에 저장했습니다')).toBeVisible();
  await page.reload();
  await expect(goal(page)).toHaveValue('저녁 산책');
  await expect(sleep(page)).toHaveValue('7.5');
  await press(page, '주간 리포트');
  await press(page, '오늘의 코칭');
  await expect(goal(page)).toHaveValue('저녁 산책');
});

test('a first visit shows no value that the user did not enter', async ({ page }) => {
  await page.goto('/');
  await expect(goal(page)).toHaveValue('');
  const typed = await page.getByRole('textbox').evaluateAll(all => all.map(e => (e as HTMLInputElement).value));
  expect(typed.join('')).toBe('');
  await press(page, '주간 리포트');
  await expect(page.getByText('아직 보여줄 기록이 없습니다')).toBeVisible();
  await expect(page.locator('.recharts-surface')).toHaveCount(0);
});

test('the weekly report is computed from the entered days', async ({ page }) => {
  await openAt(page, '17T08:00'); // the eighth day back on the 24th: must not count
  await weight(page).fill('90');
  await sleep(page).fill('1');
  await energy(page).selectOption('1');
  await openAt(page, '18T08:00');
  await weight(page).fill('71.2');
  await sleep(page).fill('6');
  await energy(page).selectOption('2');
  await openAt(page, '21T23:50');
  await sleep(page).fill('7');
  await energy(page).selectOption('5');
  await openAt(page, '24T08:00');
  await weight(page).fill('70.5');
  await energy(page).selectOption('4');

  await press(page, '주간 리포트');
  await expect(page.getByText('12월 18일 (금) ~ 12월 24일 (목)').first()).toBeVisible();
  await expect(page.getByText('6.5 시간')).toBeVisible();
  await expect(page.getByText('3.7 / 5')).toBeVisible();
  await expect(page.getByText('-0.7 kg')).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(1 + 7);
  await expect(row(page, '12월 18일')).toHaveText(['71.2', '6', '2']);
  await expect(row(page, '12월 21일')).toHaveText(['-', '7', '5']);
  await expect(row(page, '12월 22일')).toHaveText(['-', '-', '-']);
  await expect(row(page, '12월 24일')).toHaveText(['70.5', '-', '4']);
  await expect(page.locator('.recharts-line-dot')).toHaveCount(2);
  await expect(page.locator('.recharts-bar-rectangle')).toHaveCount(2 + 3);
});

test('a missed day can be filled in without touching today', async ({ page }) => {
  await openAt(page, '24T08:00');
  await weight(page).fill('70.5');
  await press(page, '전날 기록');
  await expect(page.getByText('12월 23일 (수)')).toBeVisible();
  await expect(weight(page)).toHaveValue('');
  await expect(page.getByRole('button', { name: 'AI 코칭 받기' })).toHaveCount(0);
  await weight(page).fill('70.54');
  await press(page, '오늘 기록으로 이동');
  await expect(weight(page)).toHaveValue('70.5');
  await expect(page.getByRole('button', { name: '다음 날 기록' })).toBeDisabled();
  await press(page, '주간 리포트');
  await expect(row(page, '12월 23일').first()).toHaveText('70.54');
  await expect(row(page, '12월 24일').first()).toHaveText('70.5');
  await expect(page.getByText('0.0 kg', { exact: true })).toBeVisible(); // not "-0.0 kg"
});

test('coming back the next morning opens a blank form and keeps yesterday', async ({ page }) => {
  // A tab switch cannot be driven from here, so the page is told that it was hidden and shown.
  const setVisibility = (state: string) =>
    page.evaluate(value => {
      Object.defineProperty(document, 'visibilityState', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await openAt(page, '23T22:00');
  await weight(page).fill('70.9');
  await setVisibility('hidden');
  await page.clock.setFixedTime(at('24T07:00'));
  await setVisibility('visible');
  await expect(page.getByText('12월 24일 (목) 오늘')).toBeVisible();
  await expect(weight(page)).toHaveValue('');
  await press(page, '전날 기록');
  await expect(weight(page)).toHaveValue('70.9');
  // Looking something up in another app must not move the user off the day they picked.
  await setVisibility('hidden');
  await setVisibility('visible');
  await expect(page.getByText('12월 23일 (수)')).toBeVisible();
});

test('midnight does not interrupt typing but marks the form as a past day', async ({ page }) => {
  await page.clock.install({ time: at('23T23:58') });
  await page.goto('/');
  await meal(page).fill('저녁: 비빔밥');
  await page.clock.fastForward('05:00');
  await expect(page.getByText('지난 날짜의 기록입니다')).toBeVisible();
  await meal(page).fill('저녁: 비빔밥, 사과');
  await press(page, '오늘 기록으로 이동');
  await expect(page.getByText('12월 24일 (목) 오늘')).toBeVisible();
  await expect(meal(page)).toHaveValue('');
  await press(page, '전날 기록');
  await expect(meal(page)).toHaveValue('저녁: 비빔밥, 사과');
});

test('a number out of range is refused, said so, and not stored', async ({ page }) => {
  await page.goto('/');
  await weight(page).pressSequentially('752'); // passes through 75, which would be a valid weight
  await expect(page.getByText('이 브라우저에 저장했습니다')).toHaveCount(0);
  await sleep(page).fill('7시간');
  await sleep(page).blur();
  await expect(page.getByText('20~300 사이의 숫자만')).toBeVisible();
  await expect(page.getByText('0~24 사이의 숫자만')).toBeVisible();
  await page.reload();
  await expect(goal(page)).toBeVisible();
  await expect(weight(page)).toHaveValue('');
  await expect(sleep(page)).toHaveValue('');
});

test('two open tabs do not undo each other', async ({ page, context }) => {
  const other = await context.newPage();
  await page.goto('/');
  await other.goto('/');
  await weight(page).fill('70.5');
  await sleep(other).fill('7');
  await page.reload();
  await expect(weight(page)).toHaveValue('70.5');
  await expect(sleep(page)).toHaveValue('7');
});

for (const [name, breakStorage] of [
  ['is full', () => { Storage.prototype.setItem = () => { throw new DOMException('', 'QuotaExceededError'); }; }],
  ['is blocked', () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('', 'SecurityError'); } }); }],
] as const) {
  test(`says so when the storage ${name}, and stays usable`, async ({ page }) => {
    await page.addInitScript(breakStorage);
    await page.goto('/');
    await goal(page).fill('저녁 산책');
    await expect(page.getByText('기록을 저장하지 못했습니다')).toBeVisible();
    await expect(goal(page)).toHaveValue('저녁 산책');
    await press(page, '주간 리포트');
    await expect(page.getByText('아직 보여줄 기록이 없습니다')).toBeVisible();
  });
}

test('a damaged entry costs that day only', async ({ page }) => {
  for (const [day, value] of [['22', '71'], ['23', '70'], ['24', '69']]) {
    await openAt(page, `${day}T08:00`);
    await weight(page).fill(value);
  }
  await page.evaluate(() => {
    const [, second, third] = Object.keys(localStorage).sort();
    localStorage.setItem(second, '{"weight":');
    localStorage.setItem(third, '{"weight":"heavy","sleep":-3,"energy":99,"goal":5}');
  });
  await page.reload();
  await expect(goal(page)).toHaveValue('');
  await expect(weight(page)).toHaveValue('');
  await press(page, '주간 리포트');
  await expect(row(page, '12월 22일')).toHaveText(['71', '-', '-']);
  await expect(row(page, '12월 23일')).toHaveText(['-', '-', '-']);
  await expect(row(page, '12월 24일')).toHaveText(['-', '-', '-']);
});

test('deletes every record, only after confirmation', async ({ page }) => {
  await openAt(page, '01T08:00'); // outside the report's week
  await weight(page).fill('72');
  await openAt(page, '24T08:00');
  await weight(page).fill('70');
  await page.evaluate(() => localStorage.setItem('another-app', 'keep'));
  await press(page, '주간 리포트');
  page.once('dialog', dialog => dialog.dismiss());
  await press(page, '저장된 2일치 기록 모두 삭제');
  await expect(row(page, '12월 24일').first()).toHaveText('70');
  page.once('dialog', dialog => dialog.accept());
  await press(page, '저장된 2일치 기록 모두 삭제');
  await expect(page.getByText('기록을 모두 삭제했습니다')).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['another-app']);
  await press(page, '오늘의 코칭');
  await expect(weight(page)).toHaveValue('');
});

test('a field that could not be stored is stored with the next change', async ({ page }) => {
  await openAt(page, '24T08:00');
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      Storage.prototype.setItem = setItem; // full once, then there is room again
      throw new DOMException('', 'QuotaExceededError');
    };
  });
  await goal(page).fill('저녁 산책');
  await expect(page.getByText('기록을 저장하지 못했습니다')).toBeVisible();
  await weight(page).fill('70.5');
  await expect(page.getByText('이 브라우저에 저장했습니다')).toBeVisible();
  await page.reload();
  await expect(weight(page)).toHaveValue('70.5');
  await expect(goal(page)).toHaveValue('저녁 산책');
});

test('one click is enough right after a refused number', async ({ page }) => {
  await openAt(page, '24T08:00');
  await weight(page).fill('752');
  const chooser = page.waitForEvent('filechooser', { timeout: 3000 });
  await page.getByText('파일 선택').click();
  await chooser;
  await press(page, '전날 기록');
  await weight(page).fill('752');
  await press(page, '오늘 기록으로 이동');
  await expect(page.getByText('12월 24일 (목) 오늘')).toBeVisible();
});

test('going to today just after midnight opens the new day', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-24T23:59:50+09:00') });
  await page.goto('/');
  await press(page, '전날 기록');
  await page.clock.fastForward('00:15'); // the page has not noticed the new date yet
  await press(page, '오늘 기록으로 이동');
  await expect(page.getByText('12월 25일 (금) 오늘')).toBeVisible();
  await expect(page.getByRole('button', { name: 'AI 코칭 받기' })).toBeVisible();
});
