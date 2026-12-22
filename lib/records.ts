import type { DailyRecord } from '../types.ts';
import { parseDailyData } from './validation.ts';

const STORAGE_KEY = 'longevity-coach:records:v1';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** toISOString()은 UTC라 한국에서는 오전 9시 전까지 어제 날짜가 된다. 현지 날짜를 쓴다. */
export const toDateKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** 날짜 오름차순. 손상된 항목은 건너뛴다. */
export const loadRecords = (store: Store = localStorage): DailyRecord[] => {
  try {
    const raw: unknown = JSON.parse(store.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .flatMap((item): DailyRecord[] => {
        const data = parseDailyData(item);
        const date = data && item.date;
        return data && typeof date === 'string' && DATE_PATTERN.test(date) ? [{ date, ...data }] : [];
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
};

/** 하루에 기록 하나. 같은 날짜는 덮어쓴다. 저장 공간이 없거나 막혀 있으면 예외를 던진다. */
export const saveRecord = (record: DailyRecord, store: Store = localStorage): void => {
  const others = loadRecords(store).filter((r) => r.date !== record.date);
  store.setItem(STORAGE_KEY, JSON.stringify([...others, record]));
};

export interface WeeklyPoint {
  date: string;
  name: string;
  weight: number | null;
  sleep: number | null;
  energy: number | null;
}

/** 오늘을 포함한 최근 7일. 기록이 없는 날은 null로 남긴다. */
export const lastSevenDays = (records: DailyRecord[], today: Date): WeeklyPoint[] => {
  const byDate = new Map(records.map((r) => [r.date, r]));
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + i);
    const date = toDateKey(day);
    const record = byDate.get(date);
    return {
      date,
      name: `${day.getDate()}일(${WEEKDAYS[day.getDay()]})`,
      weight: record?.weightKg ?? null,
      sleep: record?.sleepHours ?? null,
      energy: record?.energy ?? null,
    };
  });
};

const present = (values: (number | null)[]): number[] => values.filter((v) => v !== null);

const average = (values: number[]): number | null =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

export const summarize = (points: WeeklyPoint[]) => {
  const weights = present(points.map((p) => p.weight));
  return {
    averageSleep: average(present(points.map((p) => p.sleep))),
    averageEnergy: average(present(points.map((p) => p.energy))),
    // 한 번만 잰 체중으로는 변화를 말할 수 없다.
    weightChange: weights.length >= 2 ? weights[weights.length - 1] - weights[0] : null,
  };
};
