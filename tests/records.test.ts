import { describe, expect, it } from 'vitest';
import { lastSevenDays, loadRecords, saveRecord, summarize, toDateKey } from '../lib/records';
import type { DailyRecord } from '../types';

const memoryStore = (initial: string | null = null) => {
  let value = initial;
  return { getItem: () => value, setItem: (_: string, v: string) => { value = v; } };
};

const record = (date: string, over: Partial<DailyRecord> = {}): DailyRecord => ({
  date, goal: '목표', sleepHours: 7, stress: '보통', exercise: '', mealDescription: '', weightKg: null, energy: null, ...over,
});

describe('기록 저장', () => {
  it('같은 날짜는 덮어쓰고 날짜순으로 돌려준다', () => {
    const store = memoryStore();
    saveRecord(record('2026-03-02'), store);
    saveRecord(record('2026-03-01'), store);
    saveRecord(record('2026-03-02', { sleepHours: 5 }), store);
    expect(loadRecords(store).map((r) => [r.date, r.sleepHours])).toEqual([['2026-03-01', 7], ['2026-03-02', 5]]);
  });

  it('손상된 데이터는 건너뛴다', () => {
    expect(loadRecords(memoryStore('{broken'))).toEqual([]);
    expect(loadRecords(memoryStore('{}'))).toEqual([]);
    const mixed = JSON.stringify([null, 1, { date: '2026-03-01' }, { ...record('x') }, record('2026-03-01')]);
    expect(loadRecords(memoryStore(mixed))).toHaveLength(1);
  });

  it('UTC가 아닌 현지 날짜를 쓴다', () => {
    expect(toDateKey(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
    expect(toDateKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

describe('주간 집계', () => {
  it('월 경계를 넘는 7일을 만들고 범위 밖 기록은 제외한다', () => {
    const points = lastSevenDays([record('2026-02-23'), record('2026-02-24', { sleepHours: 4 })], new Date(2026, 2, 2));
    expect(points.map((p) => p.date)).toEqual([
      '2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02',
    ]);
    expect(points.map((p) => p.sleep)).toEqual([4, null, null, null, null, null, null]);
  });

  it('빈 날은 평균에서 제외하고 체중 변화는 두 번 이상 쟀을 때만 계산한다', () => {
    const today = new Date(2026, 2, 7);
    const one = summarize(lastSevenDays([record('2026-03-01', { sleepHours: 6, weightKg: 75 })], today));
    expect(one).toEqual({ averageSleep: 6, averageEnergy: null, weightChange: null });
    const two = summarize(lastSevenDays([
      record('2026-03-01', { sleepHours: 6, weightKg: 75, energy: 3 }),
      record('2026-03-05', { sleepHours: 8, weightKg: 74, energy: 4 }),
    ], today));
    expect(two).toEqual({ averageSleep: 7, averageEnergy: 3.5, weightChange: -1 });
  });
});
