
import { GoogleGenAI } from "@google/genai";
import { DailyData } from '../types';
import { CoachingError } from './errors';

// Created on use, not at import: the SDK throws when the key is missing,
// which would otherwise take the whole page down.
const createClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new CoachingError('Gemini API 키가 설정되지 않았습니다. .env.local 파일에 GEMINI_API_KEY를 추가한 뒤 앱을 다시 시작해주세요.');
  }
  return new GoogleGenAI({ apiKey });
};

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
};

const show = (value: string | number | undefined, unit = '') =>
  value === undefined ? '기록 없음' : `${value}${unit}`;

const buildPrompt = (data: DailyData): (string | object)[] => {
    const systemInstruction = `[역할] 당신은 사용자의 건강 목표 달성을 지원하는 AI Longevity Coach입니다. 당신의 이름은 '웰비'입니다. 항상 한국어로 친절하고 격려하는 어조로 답변해주세요.
[이해도] 사용자의 식사 사진, 웨어러블 데이터, 목표 정보를 토대로 맞춤 피드백을 제공합니다.
[설정]
- 제공된 사용자 데이터를 기반으로 건강 상태를 분석합니다.
- 영양, 수면, 스트레스 개선을 위한 '오늘의 추천'을 제안합니다.
- '오늘의 추천'은 실생활에서 바로 실천 가능하도록 구체적인 행동(예: 음식 메뉴, 간단한 운동, 습관)을 포함해야 합니다.
- "왜" 그 행동이 중요한지 쉽고 명확하게 설명하여 사용자 동기를 부여합니다.
- 행동 변화가 필요한 점과 잘한 점을 모두 언급하며, 잘한 점은 칭찬해주세요.
- '기록 없음'으로 표시된 항목은 짐작해서 말하지 않습니다.
- 답변은 명확한 섹션으로 나누어 주세요. (예: "## 오늘의 건강 리포트", "## 오늘의 추천", "## 격려와 다음 목표")
- 마크다운을 사용하여 응답을 구조화하세요. (제목은 '##', 목록은 '-')`;

    const userPrompt = `## 사용자 정보
- 오늘의 목표: ${show(data.goal)}
- 오늘 체중: ${show(data.weight, ' kg')}
- 오늘 에너지: ${show(data.energy, ' / 5 (5가 가장 높음)')}
- 어제 수면 시간: ${show(data.sleep, ' 시간')}
- 어제 스트레스 수준: ${show(data.stress)}
- 어제 운동: ${show(data.exercise)}
- 오늘 식사 기록: ${show(data.mealDescription ?? (data.mealImage && '첨부한 사진 참고'))}

## 요청사항
위 정보와 첨부된 식사 사진(있을 경우)을 바탕으로 오늘의 건강 리포트와 실천 가능한 추천 사항을 알려주세요.`;
    
    return [systemInstruction, userPrompt];
};

export const getAIFeedback = async (data: DailyData): Promise<string> => {
  const ai = createClient();
  try {
    const model = 'gemini-3.5-flash-lite';
    const promptParts = buildPrompt(data);

    if (data.mealImage) {
      const imagePart = await fileToGenerativePart(data.mealImage);
      promptParts.push(imagePart);
    }
    
    const response = await ai.models.generateContent({
        model: model,
        contents: { parts: promptParts.map(p => typeof p === 'string' ? { text: p } : p as object) }
    });
    
    if (!response.text) {
      throw new Error("Gemini returned no text.");
    }
    return response.text;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to get feedback from AI.");
  }
};
