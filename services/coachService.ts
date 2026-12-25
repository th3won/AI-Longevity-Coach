import { DailyData } from '../types';
import { CoachingError, PhotoError } from './errors';

const MAX_PHOTO_SIDE = 2048; // pixels

// Browsers that hide canvases from trackers hand out a made-up picture instead of an error.
// Small differences are fine: some browsers only add a little noise.
const isReadable = (context: CanvasRenderingContext2D) => {
  const colour = [50, 100, 150];
  context.fillStyle = `rgb(${colour})`;
  context.fillRect(0, 0, 1, 1);
  const pixel = context.getImageData(0, 0, 1, 1).data;
  return colour.every((value, i) => Math.abs(value - pixel[i]) < 5);
};

// Never send the file itself: it can hold the place and time of the photo and a second picture.
// Drawing the photo anew keeps only what can be seen, the right way up.
const redrawPhoto = async (file: File) => {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext('2d')!;
    if (!isReadable(context)) throw new Error('The browser hides what is on the canvas.');
    context.fillStyle = 'white'; // JPEG has no transparency and would show it as black
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
    if (!data) throw new Error('The canvas is empty.'); // browsers report no error when memory is short
    return data;
  } catch (error) {
    console.error('Error redrawing the photo:', error);
    throw new PhotoError('이 사진은 보낼 수 없어서 뺐습니다. 다른 사진을 고르거나 사진 없이 다시 시도해주세요.');
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** Asks this app's own server, which holds the API key: see server/coach.ts. */
export const getAIFeedback = async ({ mealImage, ...record }: DailyData): Promise<string> => {
  const photo = mealImage && await redrawPhoto(mealImage);
  const response = await fetch('/api/coach', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ record, photo }),
  }).catch(() => undefined);
  // Not JSON: the page is served without server/coach.ts, for example from a static host.
  const body = await response?.json().catch(() => undefined);
  if (!body) throw new CoachingError('코칭 서버에 연결할 수 없습니다. 앱이 실행 중인지 확인한 뒤 다시 시도해주세요.');
  if (body.error) throw new CoachingError(body.error);
  if (!response!.ok) throw new Error(`The coaching server answered ${response!.status}.`);
  return body.feedback;
};
