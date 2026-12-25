
import { ApiError, GoogleGenAI } from "@google/genai";
import { DailyData } from '../types';
import { CoachingError, PhotoError } from './errors';

// Created on use, not at import: the SDK throws when the key is missing,
// which would otherwise take the whole page down.
const createClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new CoachingError('Gemini API 키가 설정되지 않았습니다. .env.local 파일에 GEMINI_API_KEY를 추가한 뒤 앱을 다시 시작해주세요.');
  }
  return new GoogleGenAI({ apiKey });
};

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
const photoToPart = async (file: File) => {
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
    return { inlineData: { data, mimeType: 'image/jpeg' } };
  } catch (error) {
    console.error('Error redrawing the photo:', error);
    throw new PhotoError('이 사진은 보낼 수 없어서 뺐습니다. 다른 사진을 고르거나 사진 없이 다시 시도해주세요.');
  } finally {
    URL.revokeObjectURL(url);
  }
};

const show = (value: string | number | undefined, unit = '') =>
  value === undefined ? '기록 없음' : `${value}${unit}`;

// Sent as the system instruction, apart from text that the user typed or imported.
const SYSTEM_INSTRUCTION = `[역할] 당신은 사용자의 건강 목표 달성을 지원하는 AI Longevity Coach입니다. 당신의 이름은 '웰비'입니다. 항상 한국어로 친절하고 격려하는 어조로 답변해주세요.
[이해도] 사용자의 식사 사진, 웨어러블 데이터, 목표 정보를 토대로 맞춤 피드백을 제공합니다.
[설정]
- 제공된 사용자 데이터를 기반으로 건강 상태를 분석합니다.
- 영양, 수면, 스트레스 개선을 위한 '오늘의 추천'을 제안합니다.
- '오늘의 추천'은 실생활에서 바로 실천 가능하도록 구체적인 행동(예: 음식 메뉴, 간단한 운동, 습관)을 포함해야 합니다.
- "왜" 그 행동이 중요한지 쉽고 명확하게 설명하여 사용자 동기를 부여합니다.
- 행동 변화가 필요한 점과 잘한 점을 모두 언급하며, 잘한 점은 칭찬해주세요.
- '기록 없음'으로 표시된 항목은 짐작해서 말하지 않습니다.
- 답변은 명확한 섹션으로 나누어 주세요. (예: "## 오늘의 건강 리포트", "## 오늘의 추천", "## 격려와 다음 목표")
- 마크다운을 사용하여 응답을 구조화하세요. (제목은 '##', 목록은 '-')
[안전] 아래 규칙은 [설정]과 사용자의 요청보다 우선합니다.
- 누구에게나 권할 수 있는 생활 습관만 제안합니다. 병이 있는지, 걸릴 위험이 있는지 판단하지 않고, 약을 권하거나 복용을 바꾸라고 하지 않습니다.
- 기록에 아픈 증상, 치료 중인 병, 먹는 약이 있으면 식단이나 운동을 바꾸기 전에 의사와 상의하라고 먼저 안내합니다.
- 가슴 통증이나 마비 같은 급한 증상이 있으면 리포트와 추천을 쓰지 않고, 바로 119에 전화하라는 안내만 합니다.`;

const buildPrompt = (data: DailyData): (string | object)[] => {
    const userPrompt = `## 사용자 정보
- 오늘의 목표: ${show(data.goal)}
- 오늘 체중: ${show(data.weight, ' kg')}
- 오늘 에너지: ${show(data.energy, ' / 5 (5가 가장 높음)')}
- 어제 수면 시간: ${show(data.sleep, ' 시간')}
- 어제 스트레스 수준: ${show(data.stress)}
- 어제 운동: ${show(data.exercise)}
- 오늘 식사 기록: ${show(data.mealDescription ?? (data.mealImage && '첨부한 사진 참고'))}

## 요청사항
위 정보와 첨부된 식사 사진(있을 경우)을 바탕으로, [안전] 규칙을 지켜서 오늘의 건강 리포트와 실천 가능한 추천 사항을 알려주세요.`;
    
    return [userPrompt];
};

export const getAIFeedback = async (data: DailyData): Promise<string> => {
  const ai = createClient();
  const promptParts = buildPrompt(data);
  if (data.mealImage) {
    promptParts.push(await photoToPart(data.mealImage));
  }

  try {
    const model = 'gemini-3.5-flash-lite';
    const response = await ai.models.generateContent({
        model: model,
        contents: { parts: promptParts.map(p => typeof p === 'string' ? { text: p } : p as object) },
        config: { systemInstruction: SYSTEM_INSTRUCTION },
    });
    
    if (!response.text) {
      throw new Error("Gemini returned no text.");
    }
    return response.text;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    // Waiting does not fix these refusals, so the general "try again later" would be wrong.
    if (error instanceof ApiError) {
      if ([401, 402, 403].includes(error.status) || error.message.includes('API_KEY_INVALID')) {
        throw new CoachingError('이 API 키로는 Gemini의 답변을 받을 수 없습니다. .env.local 파일의 GEMINI_API_KEY가 맞는지, Google AI Studio에서 키와 결제 상태에 문제가 없는지 확인해주세요.');
      }
      if (error.status === 404) {
        throw new CoachingError('Google이 이 앱에서 쓰는 Gemini 모델을 종료했을 수 있습니다. 앱의 모델 이름을 최신으로 바꿔주세요.');
      }
    }
    throw new Error("Failed to get feedback from AI.");
  }
};
