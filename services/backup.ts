import { Day, isDay } from './days';
import { BackupError } from './errors';
import { DailyRecord } from '../types';
import { FIELDS, isEmpty, loadRecord, savedDays, saveFields, toRecord } from './records';

// These mark a file as ours. Raise the version when older code could not read the new shape.
const APP = 'ai-longevity-coach';
const VERSION = 1;

/** Every saved record, as the text of a file that importRecords reads back. */
export const exportRecords = () => {
  const saved = savedDays();
  const records = saved.map(day => [day, loadRecord(day)] as const).filter(([, record]) => !isEmpty(record));
  return {
    days: records.length,
    unreadable: saved.length - records.length, // damaged entries, which the file leaves out
    text: JSON.stringify({ app: APP, version: VERSION, records: Object.fromEntries(records) }, null, 2),
  };
};

export interface ImportResult {
  added: [Day, DailyRecord][]; // the values that each day gained
  kept: Day[]; // days where this browser already had another value, which stayed
  hasInvalid: boolean; // the file also holds something that is not a valid record
}

const readBackup = (text: string): [string, unknown][] => {
  let file: any;
  try {
    file = JSON.parse(text);
  } catch {
    // Not JSON: refused below, like any other file that is not ours.
  }
  if (file?.app !== APP || typeof file.version !== 'number') {
    throw new BackupError('이 앱에서 내보낸 기록 파일이 아니거나 파일이 손상되었습니다.');
  }
  if (file.version > VERSION) {
    throw new BackupError('더 새로운 버전의 앱에서 내보낸 파일이라 읽을 수 없습니다.');
  }
  const days = Object.entries(Object(file.records));
  if (days.length === 0) throw new BackupError('파일에 기록이 없습니다.');
  return days;
};

/** Takes the imported values out again, except where another value was entered since. */
export const undoImport = (added: ImportResult['added']) =>
  added.forEach(([day, values]) => {
    const current = loadRecord(day);
    const unchanged = FIELDS.filter(field => values[field] !== undefined && values[field] === current[field]);
    saveFields(day, Object.fromEntries(unchanged.map(field => [field, undefined])));
  });

/**
 * Fills in what this browser does not have. A value that is already here is never changed:
 * records carry no time of entry, so nothing tells which of two values is the newer one.
 * Stores all of the file or nothing: half of it would leave a full storage that refuses the next entry.
 */
export const importRecords = (text: string): ImportResult => {
  const result: ImportResult = { added: [], kept: [], hasInvalid: false };
  for (const [day, value] of readBackup(text)) {
    const incoming = isDay(day) ? toRecord(value) : {};
    if (isEmpty(incoming) || Object.keys(incoming).length < Object.keys(Object(value)).length) {
      result.hasInvalid = true;
    }
    const current = loadRecord(day);
    const different = FIELDS.filter(field => incoming[field] !== undefined && incoming[field] !== current[field]);
    const blank = different.filter(field => current[field] === undefined);
    if (blank.length < different.length) result.kept.push(day);
    if (blank.length > 0) {
      const values: DailyRecord = Object.fromEntries(blank.map(field => [field, incoming[field]]));
      if (!saveFields(day, values)) {
        undoImport(result.added);
        throw new BackupError('저장 공간이 부족하거나 브라우저가 저장을 막고 있어서 가져오지 못했습니다. 이 브라우저의 기록은 그대로입니다.');
      }
      result.added.push([day, values]);
    }
  }
  return result;
};
