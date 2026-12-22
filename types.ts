export const STRESS_LEVELS = ['낮음', '보통', '높음'] as const;
export type StressLevel = (typeof STRESS_LEVELS)[number];

export interface DailyData {
  goal: string;
  sleepHours: number | null;
  stress: StressLevel;
  exercise: string;
  mealDescription: string;
  weightKg: number | null;
  /** 1(매우 낮음) ~ 5(매우 높음) */
  energy: number | null;
}

export interface MealImage {
  mimeType: string;
  /** base64 (data URL 접두사 제외) */
  data: string;
}

export interface CoachRequest extends DailyData {
  mealImage?: MealImage;
}

export interface DailyRecord extends DailyData {
  /** 사용자 현지 날짜, YYYY-MM-DD */
  date: string;
}
