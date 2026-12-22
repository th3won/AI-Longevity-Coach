import type { CoachRequest } from '../types';

/** 사용자에게 그대로 보여줄 수 있는 메시지를 담은 오류 */
export class CoachError extends Error {}

export const getAIFeedback = async (data: CoachRequest): Promise<string> => {
  let response: Response;
  try {
    response = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  } catch {
    throw new CoachError('서버에 연결할 수 없습니다. 네트워크 상태를 확인해주세요.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || typeof body?.feedback !== 'string') {
    throw new CoachError(body?.error ?? '피드백을 생성하는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
  }
  return body.feedback;
};
