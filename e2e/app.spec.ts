import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const GEMINI = 'https://generativelanguage.googleapis.com/**';
const submit = (page: Page) => page.getByRole('button', { name: 'AI 코칭 받기' }).click();
const ANSWER = { candidates: [{ content: { role: 'model', parts: [{ text: '## 오늘의 추천\n- 저녁 산책 20분' }] } }] };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

type Photo = { data: string; mimeType: string };
/** The photo in a request, as Gemini would get it. */
const sentPhoto = (body: string): Photo | undefined =>
  JSON.parse(body).contents[0].parts.find((part: { inlineData?: Photo }) => part.inlineData)?.inlineData;

/** What a photo shows. Colours are red, green and blue, each from 0 to 2: '200' is red. */
const look = (page: Page, photo: Photo) => page.evaluate(async ({ data, mimeType }) => {
  const image = new Image();
  image.src = `data:${mimeType};base64,${data}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1, 4];
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0, 1, 4);
  const colour = (y: number) => [...context.getImageData(0, y, 1, 1).data].slice(0, 3).map(v => Math.round(v / 127.5)).join('');
  return { width: image.naturalWidth, height: image.naturalHeight, top: colour(0), bottom: colour(3) };
}, photo);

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
  await expect(page.getByAltText('식사 사진 미리보기')).toBeVisible();
  await submit(page);
  await expect(page.getByRole('heading', { name: '오늘의 추천' })).toBeVisible();
  await expect(page.getByText('저녁 산책 20분')).toBeVisible();
  expect(url).toContain('/models/gemini-3.5-flash-lite:generateContent');
  expect(body).toContain('오늘의 목표: 숙면하기');
  expect(body).toContain('오늘 체중: 70.5 kg');
  expect(body).toContain('오늘 에너지: 4 / 5');
  expect(body).toContain('어제 운동: 기록 없음');
  // The half transparent green dot arrives on white, not on black, and is not blown up.
  expect(sentPhoto(body)?.mimeType).toBe('image/jpeg');
  expect(await look(page, sentPhoto(body)!)).toEqual({ width: 1, height: 1, top: '121', bottom: '121' });
});

// What a phone writes into a photo, here with a made-up place.
const LOCATION = Buffer.from([
  'FFE1 0064 457869660000', // a block of 100 bytes, "Exif"
  '49492A00 08000000 0200',
  '1201 0300 01000000 06000000', // turn the photo right by 90 degrees to see it upright
  '2588 0400 01000000 26000000 00000000', // the place follows
  '0200',
  '0100 0200 02000000 4E000000', // north
  '0200 0500 03000000 44000000 00000000',
  '0C000000 01000000 22000000 01000000 38000000 01000000', // 12 degrees, 34 minutes, 56 seconds
].join('').replaceAll(' ', ''), 'hex');

test('the photo is sent upright, scaled down and without the place where it was taken', async ({ page }) => {
  let body = '';
  await page.route(GEMINI, route => {
    body = route.request().postData() ?? '';
    return route.fulfill({ json: ANSWER });
  });
  await page.goto('/');
  const jpeg = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [3000, 1500];
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'red';
    context.fillRect(0, 0, 1500, 1500); // the left half, which is the top once the photo stands upright
    context.fillStyle = 'blue';
    context.fillRect(1500, 0, 1500, 1500);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  }), 'base64');
  const photo = Buffer.concat([jpeg.subarray(0, 2), LOCATION, jpeg.subarray(2)]);
  await page.locator('#file-upload').setInputFiles({ name: 'meal.jpg', mimeType: 'image/jpeg', buffer: photo });
  await submit(page);
  await expect(page.getByText('저녁 산책 20분')).toBeVisible();

  expect(Buffer.from(sentPhoto(body)!.data, 'base64').includes('Exif')).toBe(false);
  expect(await look(page, sentPhoto(body)!)).toEqual({ width: 1024, height: 2048, top: '200', bottom: '002' });
});

test('a photo that the browser cannot open is refused and not sent', async ({ page }) => {
  let body = '';
  await page.route(GEMINI, route => {
    body = route.request().postData() ?? '';
    return route.fulfill({ json: ANSWER });
  });
  await page.goto('/');
  await page.getByLabel('오늘의 목표').fill('숙면하기');
  await page.locator('#file-upload').setInputFiles({ name: 'meal.heic', mimeType: 'image/heic', buffer: Buffer.from('no picture') });
  await expect(page.getByText('이 사진은 열 수 없어서 뺐습니다. JPG나 PNG 사진을 다시 골라주세요.')).toBeVisible();
  await expect(page.getByAltText('식사 사진 미리보기')).toHaveCount(0);
  // A browser reports nothing when someone picks the file that the input already holds.
  await expect(page.locator('#file-upload')).toHaveValue('');
  await submit(page);
  await expect(page.getByText('저녁 산책 20분')).toBeVisible();
  expect(sentPhoto(body)).toBeUndefined();
});

test('a photo that cannot be opened does not take out the one chosen after it', async ({ page }) => {
  let body = '';
  await page.route(GEMINI, route => {
    body = route.request().postData() ?? '';
    return route.fulfill({ json: ANSWER });
  });
  await page.goto('/');
  // The first photo is large, so it is still being opened when the second one arrives.
  await page.getByTestId('meal-dropzone').evaluate((zone, png) => {
    for (const photo of [
      new File([new Uint8Array(9_000_000)], 'meal.heic', { type: 'image/heic' }),
      new File([Uint8Array.from(png)], 'meal.png', { type: 'image/png' }),
    ]) {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(photo);
      zone.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer }));
    }
  }, [...PNG]);
  await page.waitForTimeout(500); // for the first photo to fail
  await expect(page.getByAltText('식사 사진 미리보기')).toBeVisible();
  await expect(page.getByText('이 사진은 열 수 없어서')).toHaveCount(0);
  await submit(page);
  await expect(page.getByText('저녁 산책 20분')).toBeVisible();
  expect(sentPhoto(body)).toBeDefined();
});

// Browsers report no error in either case.
for (const [reason, returned] of [['memory is short', 'nothing'], ['the browser hides canvases from trackers', 'white']]) {
  test(`a photo that cannot be redrawn is taken out and not sent: ${reason}`, async ({ page }) => {
    const bodies: string[] = [];
    await page.route(GEMINI, route => {
      bodies.push(route.request().postData() ?? '');
      return route.fulfill({ json: ANSWER });
    });
    await page.addInitScript(returned => {
      if (returned === 'nothing') HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
      else CanvasRenderingContext2D.prototype.getImageData = (x: number, y: number, width: number, height: number) =>
        new ImageData(new Uint8ClampedArray(width * height * 4).fill(255), width, height);
    }, returned);
    await page.goto('/');
    await page.getByLabel('오늘의 목표').fill('숙면하기');
    await page.locator('#file-upload').setInputFiles({ name: 'meal.png', mimeType: 'image/png', buffer: PNG });
    await submit(page);
    await expect(page.getByText('이 사진은 보낼 수 없어서 뺐습니다. 다른 사진을 고르거나 사진 없이 다시 시도해주세요.')).toBeVisible();
    await expect(page.getByAltText('식사 사진 미리보기')).toHaveCount(0);
    expect(bodies).toHaveLength(0);
    await submit(page);
    await expect(page.getByText('저녁 산책 20분')).toBeVisible();
    expect(sentPhoto(bodies[0])).toBeUndefined();
  });
}

test('the coaching is marked as no medical advice, and Gemini is told to give none', async ({ page }) => {
  let body = '';
  await page.route(GEMINI, route => {
    body = route.request().postData() ?? '';
    return route.fulfill({ json: ANSWER });
  });
  await page.goto('/');
  await expect(page.getByText('사진 파일에 저장된 촬영 위치는 빼고 보냅니다.')).toBeVisible();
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

// Waiting does not fix these, so the message has to say what to check.
// The first answer is what the real server sends for a wrong key.
for (const [refused, status, error, hint] of [
  ['a wrong key', 400, { message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] }, 'GEMINI_API_KEY'],
  ['a key without credit', 402, { status: 'RESOURCE_EXHAUSTED' }, 'GEMINI_API_KEY'],
  ['a blocked key', 403, { status: 'PERMISSION_DENIED' }, 'GEMINI_API_KEY'],
  ['a model that is gone', 404, { status: 'NOT_FOUND' }, 'Gemini 모델'],
] as const) {
  test(`says what to check when Gemini refuses ${refused}`, async ({ page }) => {
    await page.route(GEMINI, route => route.fulfill({ status, json: { error: { code: status, ...error } } }));
    await page.goto('/');
    await page.getByLabel('오늘의 목표').fill('숙면하기');
    await submit(page);
    await expect(page.getByText(hint)).toBeVisible();
    await expect(page.getByText('잠시 후 다시 시도')).toBeHidden();
  });
}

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
  await expect(page.getByAltText('식사 사진 미리보기')).toBeVisible();
});

test('rejects photos over 10MB and files that are not images', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#file-upload');
  await input.setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await expect(page.getByText('10MB 이하만')).toBeVisible();
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
  await expect(page.getByText('이미지 파일만')).toBeVisible();
  await expect(page.getByAltText('식사 사진 미리보기')).toHaveCount(0);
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
