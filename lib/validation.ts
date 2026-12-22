import { STRESS_LEVELS } from '../types.ts';
import type { CoachRequest, DailyData, StressLevel } from '../types.ts';

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_TEXT_LENGTH = 2000;

export const RANGES = {
  sleepHours: { min: 0, max: 24 },
  weightKg: { min: 20, max: 400 },
  energy: { min: 1, max: 5 },
} as const;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isText = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_TEXT_LENGTH;

const isOptionalNumber = (v: unknown, { min, max }: { min: number; max: number }): v is number | null =>
  v === null || (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max);

/** 알 수 없는 입력을 DailyData로 좁힌다. 형식이 맞지 않으면 null. */
export const parseDailyData = (v: unknown): DailyData | null => {
  if (!isObject(v)) return null;
  const { goal, sleepHours, stress, exercise, mealDescription, weightKg, energy } = v;
  if (!isText(goal) || !isText(exercise) || !isText(mealDescription)) return null;
  if (!STRESS_LEVELS.includes(stress as StressLevel)) return null;
  if (!isOptionalNumber(sleepHours, RANGES.sleepHours)) return null;
  if (!isOptionalNumber(weightKg, RANGES.weightKg)) return null;
  if (!isOptionalNumber(energy, RANGES.energy)) return null;
  return { goal, sleepHours, stress: stress as StressLevel, exercise, mealDescription, weightKg, energy };
};

export const parseCoachRequest = (v: unknown): CoachRequest | null => {
  const data = parseDailyData(v);
  if (!data) return null;
  const image = (v as Record<string, unknown>).mealImage;
  if (image === undefined) return data;
  if (!isObject(image) || typeof image.data !== 'string' || image.data === '') return null;
  if (typeof image.mimeType !== 'string' || !IMAGE_TYPES.includes(image.mimeType)) return null;
  if (image.data.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4) return null;
  return { ...data, mealImage: { mimeType: image.mimeType, data: image.data } };
};
