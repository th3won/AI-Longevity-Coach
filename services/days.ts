/** A calendar day in the user's own time zone, as YYYY-MM-DD. */
export type Day = string;

const pad = (n: number) => String(n).padStart(2, '0');

// Not toISOString(): that gives the UTC day, which in Korea is still yesterday until 9 a.m.
export const toDay = (date: Date): Day =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const toDate = (day: Day) => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};

export const shiftDay = (day: Day, offset: number): Day => {
  const date = toDate(day);
  date.setDate(date.getDate() + offset);
  return toDay(date);
};

/** Whether the text is a real calendar day in this format: 2026-02-30 is not. */
export const isDay = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && shiftDay(text, 0) === text;

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('ko-KR', options);
  return (day: Day) => format.format(toDate(day));
};
export const formatDay = formatter({ month: 'long', day: 'numeric', weekday: 'short' }); // 12월 24일 (목)
export const formatWeekday = formatter({ weekday: 'short' }); // 목
