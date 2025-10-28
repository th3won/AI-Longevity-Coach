
export interface DailyData {
  goal: string;
  sleep: string;
  stress: string;
  exercise: string;
  mealDescription: string;
  mealImage?: File;
}

export interface WeeklyDataPoint {
  name: string;
  weight: number;
  sleep: number;
  energy: number;
}
