import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import { isEmpty, toRecord } from '../services/records';
import type { DailyRecord } from '../types';

// Runs in Node only. The API key must never reach code that the browser loads: see docs/SECURITY.md.

const MODEL = 'gemini-3.5-flash-lite';
const MAX_BODY_BYTES = 15 * 1024 * 1024; // a redrawn photo of 2048 by 2048 pixels fits with room to spare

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

const buildPrompt = (record: DailyRecord, hasPhoto: boolean) => `## 사용자 정보
- 오늘의 목표: ${show(record.goal)}
- 오늘 체중: ${show(record.weight, ' kg')}
- 오늘 에너지: ${show(record.energy, ' / 5 (5가 가장 높음)')}
- 어제 수면 시간: ${show(record.sleep, ' 시간')}
- 어제 스트레스 수준: ${show(record.stress)}
- 어제 운동: ${show(record.exercise)}
- 오늘 식사 기록: ${show(record.mealDescription ?? (hasPhoto ? '첨부한 사진 참고' : undefined))}

## 요청사항
위 정보와 첨부된 식사 사진(있을 경우)을 바탕으로, [안전] 규칙을 지켜서 오늘의 건강 리포트와 실천 가능한 추천 사항을 알려주세요.`;

const askGemini = async (apiKey: string, record: DailyRecord, photo?: string) => {
  const parts: object[] = [{ text: buildPrompt(record, !!photo) }];
  if (photo) parts.push({ inlineData: { data: photo, mimeType: 'image/jpeg' } });
  // Without vertexai: false, a variable in the user's shell could send the record to another Google service.
  const response = await new GoogleGenAI({ apiKey, vertexai: false }).models.generateContent({
    model: MODEL,
    contents: { parts },
    config: { systemInstruction: SYSTEM_INSTRUCTION },
  });
  if (!response.text) throw new Error('Gemini returned no text.');
  return response.text;
};

/** The parsed body, or undefined when it is too large or not JSON. */
const readJson = async (req: IncomingMessage): Promise<unknown> => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk); // the rest is read but not kept, so that the answer gets through
  }
  if (size > MAX_BODY_BYTES) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return undefined;
  }
};

/**
 * Localhost or an IP address. Any other name can belong to a website that points it at this computer,
 * and the browser would then let that website call this server as its own.
 */
const isLocalName = (host = '') => /^(localhost|\d+\.\d+\.\d+\.\d+|\[[\da-f:.]+\])(:\d+)?$/i.test(host);

/** Answers POST { record, photo? } with { feedback }, or with { error } when there is a message for the user. */
export const createCoachHandler = (apiKey: string | undefined) => async (req: IncomingMessage, res: ServerResponse) => {
  const send = (status: number, body: object) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  try {
    // Checked here because Vite runs its own check of the name only after its plugins.
    if (!isLocalName(req.headers.host)) return send(403, {});
    if (req.method !== 'POST') return send(405, {});
    // Another website can only send this type after asking for permission, which it does not get.
    // So a page that the user happens to visit cannot spend the key.
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return send(415, {});
    if (!apiKey) {
      return send(503, { error: 'Gemini API 키가 설정되지 않았습니다. .env.local 파일에 GEMINI_API_KEY를 추가한 뒤 앱을 다시 시작해주세요.' });
    }
    const { record: sent, photo } = Object(await readJson(req));
    const record = toRecord(sent);
    if (photo !== undefined && (typeof photo !== 'string' || !photo)) return send(400, {});
    if (isEmpty(record) && !photo) return send(400, {});
    send(200, { feedback: await askGemini(apiKey, record, photo) });
  } catch (error) {
    console.error('Error calling Gemini API:', error);
    send(502, {}); // the details stay in this log
  }
};
