
/** What the user entered for one calendar day. A missing field was left blank. */
export interface DailyRecord {
  goal?: string;
  weight?: number; // kg
  energy?: number; // 1 to 5
  sleep?: number; // hours, the night before
  stress?: string; // the day before
  exercise?: string; // the day before
  mealDescription?: string;
}

export interface DailyData extends DailyRecord {
  mealImage?: File;
}
