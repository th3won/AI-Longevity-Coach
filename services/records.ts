import { DailyRecord } from '../types';
import { Day } from './days';

export type Field = keyof DailyRecord;

export const FIELDS: Field[] = ['goal', 'weight', 'energy', 'sleep', 'stress', 'exercise', 'mealDescription'];

/** Accepted values of the numeric fields. The other fields are free text. */
export const RANGES: Partial<Record<Field, readonly [number, number]>> = {
  weight: [20, 300],
  energy: [1, 5],
  sleep: [0, 24],
};

// One localStorage entry per day, so a damaged entry costs one day, not the whole history.
// Other local projects can share this origin, hence the app name in the key.
const PREFIX = 'ai-longevity-coach:v1:';

const isValid = (field: Field, value: unknown) => {
  const range = RANGES[field];
  return range
    ? typeof value === 'number' && value >= range[0] && value <= range[1]
    : typeof value === 'string' && value !== '';
};

/** Typed text as the value to store, or undefined when it is blank or not acceptable. */
export const parseField = (field: Field, text: string): string | number | undefined => {
  const trimmed = text.trim();
  const value = trimmed && RANGES[field] ? Number(trimmed) : trimmed;
  return isValid(field, value) ? value : undefined;
};

export const isEmpty = (record: DailyRecord) => FIELDS.every(field => record[field] === undefined);

/** Never throws: a blocked storage or a damaged entry reads as an empty record. */
export const loadRecord = (day: Day): DailyRecord => {
  try {
    const stored = Object(JSON.parse(localStorage.getItem(PREFIX + day) ?? '{}'));
    return Object.fromEntries(
      FIELDS.filter(field => isValid(field, stored[field])).map(field => [field, stored[field]])
    );
  } catch {
    return {};
  }
};

/**
 * Writes the given fields and keeps the rest as stored, so a second open tab cannot undo the first.
 * Returns false when the browser refuses to store (blocked or full).
 */
export const saveFields = (day: Day, changes: DailyRecord): boolean => {
  const record = { ...loadRecord(day), ...changes };
  try {
    if (isEmpty(record)) localStorage.removeItem(PREFIX + day);
    else localStorage.setItem(PREFIX + day, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
};

const recordKeys = () => {
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(PREFIX));
  } catch {
    return [];
  }
};

export const countRecords = () => recordKeys().length;
export const deleteAllRecords = () => recordKeys().forEach(key => localStorage.removeItem(key));
