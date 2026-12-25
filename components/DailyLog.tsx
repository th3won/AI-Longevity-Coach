
import React, { useEffect, useRef, useState } from 'react';
import { DailyRecord } from '../types';
import { useToday } from '../hooks/useToday';
import { Day, formatDay, shiftDay, toDay } from '../services/days';
import { CoachingError, PhotoError } from '../services/errors';
import { Field, FIELDS, isEmpty, loadRecord, MAX_TEXT, parseField, RANGES, saveFields } from '../services/records';
import { Spinner } from './Spinner';
import { ImageIcon, SparklesIcon } from './icons';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

// Define helper component here to avoid re-creation on re-renders
const FeedbackDisplay: React.FC<{ feedback: string }> = ({ feedback }) => {
  const sections = feedback.split('## ').filter(s => s.trim() !== '');

  return (
    <div className="prose prose-sm sm:prose-base max-w-none p-6 bg-white rounded-lg border border-gray-200">
      {/* Part of the answer, so that no answer can be shown without it. */}
      <div className="mb-6 rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-700">
        <p className="font-semibold">의료 조언이 아닙니다</p>
        <p className="mt-1">
          AI가 만든 생활 습관 제안이라 틀릴 수 있습니다. 아프거나, 치료 중이거나, 약을 먹고 있다면 먼저 의사와 상의하세요.
          가슴 통증이나 마비 같은 급한 증상이 있으면 바로 119에 전화하세요.
        </p>
      </div>
      {sections.map((section, index) => {
        const [title, ...contentParts] = section.split('\n');
        const content = contentParts.join('\n');
        return (
          <div key={index} className="mb-4 last:mb-0">
            <h2 className="text-lg font-semibold text-emerald-700 border-b border-emerald-100 pb-2 mb-2">
              {title.trim()}
            </h2>
            <div className="text-gray-600 space-y-2">
              {content.split('\n- ').map((item, itemIndex) => {
                const trimmedItem = item.trim();
                if (trimmedItem) {
                  return (
                    <p key={itemIndex} className="flex items-start">
                      {itemIndex > 0 && <span className="mr-2 text-emerald-500">-</span>}
                      <span>{trimmedItem.replace(/^-/, '').trim()}</span>
                    </p>
                  );
                }
                return null;
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const labelClass = 'block text-sm font-medium text-gray-700';
const inputClass = 'mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm';
const arrowClass = 'h-11 w-11 rounded-full text-2xl leading-none text-gray-600 hover:bg-gray-100 disabled:text-gray-300 disabled:hover:bg-transparent';

// For controls below the fields: leaving a field can add a message above them, which would move
// them away between press and release and lose the click. Keeping the focus avoids that.
const keepFocus = (e: React.MouseEvent) => e.preventDefault();

type FormState = Record<Field, string>;

const toForm = (record: DailyRecord) =>
  Object.fromEntries(FIELDS.map(field => [field, String(record[field] ?? '')])) as FormState;

interface DailyFormProps {
  day: Day;
  isToday: boolean;
  onOpenToday: () => void;
}

/** The form of one day. Mount it with the day as key, so that nothing carries over to another day. */
const DailyForm: React.FC<DailyFormProps> = ({ day, isToday, onOpenToday }) => {
  const [form, setForm] = useState<FormState>(() => toForm(loadRecord(day)));
  const [saved, setSaved] = useState<boolean | null>(null);
  const unsaved = useRef<DailyRecord>({}); // changes the browser refused to store, tried again with the next one
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [feedback, setFeedback] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // The browser keeps the photo in memory until its URL is given back.
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const [thisDay, dayBefore] = isToday ? ['오늘', '어제'] : ['이날', '전날'];
  const isRefused = (field: Field) => form[field].trim() !== '' && parseField(field, form[field]) === undefined;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const field = e.target.name as Field;
    const text = e.target.value.slice(0, MAX_TEXT); // longer text would be refused, that is, stored as blank
    setForm(prev => ({ ...prev, [field]: text }));
    // A refused number is stored as blank: keeping an earlier value would show the user a number they replaced.
    const changes = { ...unsaved.current, [field]: parseField(field, text) };
    const isSaved = saveFields(day, changes);
    unsaved.current = isSaved ? {} : changes;
    setSaved(isSaved);
  };

  const selectImage = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('이미지 파일만 업로드할 수 있습니다.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('사진은 10MB 이하만 업로드할 수 있습니다.');
      return;
    }
    setError(null);
    setPhoto({ file, url: URL.createObjectURL(file) });
  };

  const handleUnreadableImage = () => {
    setPhoto(null);
    setError('이 사진은 열 수 없어서 뺐습니다. JPG나 PNG 사진을 다시 골라주세요.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    selectImage(e.target.files?.[0]);
    e.target.value = ''; // otherwise choosing the same file again does nothing
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    selectImage(e.dataTransfer.files[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isToday) return;

    const refused = FIELDS.filter(isRefused);
    if (refused.length > 0) {
      setTouched(Object.fromEntries(refused.map(field => [field, true])));
      document.getElementById(refused[0])?.focus();
      return;
    }
    const record: DailyRecord = Object.fromEntries(FIELDS.map(field => [field, parseField(field, form[field])]));
    if (isEmpty(record) && !photo) {
      setError('기록을 한 가지 이상 입력한 뒤 눌러주세요.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setFeedback('');
    try {
      // Loaded on demand: the Gemini SDK is not needed until the first request.
      const { getAIFeedback } = await import('../services/geminiService');
      const result = await getAIFeedback({ ...record, mealImage: photo?.file });
      setFeedback(result);
    } catch (err) {
      if (err instanceof PhotoError) setPhoto(current => (current === photo ? null : current));
      setError(err instanceof CoachingError ? err.message : '피드백을 생성하는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const textInput = (field: Field, label: string, placeholder: string) => {
    const range = RANGES[field];
    const problem = touched[field] && isRefused(field) ? `${field}-problem` : undefined;
    return (
      <div>
        <label htmlFor={field} className={labelClass}>{label}</label>
        <input type="text" inputMode={range ? 'decimal' : 'text'} name={field} id={field} value={form[field]} placeholder={placeholder}
          onChange={handleInputChange} onBlur={() => setTouched(prev => ({ ...prev, [field]: true }))}
          aria-invalid={!!problem} aria-describedby={problem} className={inputClass} />
        {problem && (
          <p id={problem} role="alert" className="mt-1 text-sm text-red-700">
            {range![0]}~{range![1]} 사이의 숫자만 저장됩니다.
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">{isToday ? '오늘의' : '지난'} 건강 기록</h2>
        {/* autoComplete off: the browser's form history would keep a second copy that "delete all" cannot reach. */}
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          {textInput('goal', `${thisDay}의 목표`, '예: 혈당 안정')}
          <div className="grid grid-cols-2 gap-4">
            {textInput('weight', `${thisDay} 체중 (kg)`, '예: 70.5')}
            <div>
              <label htmlFor="energy" className={labelClass}>{thisDay} 에너지</label>
              <select name="energy" id="energy" value={form.energy} onChange={handleInputChange} className={inputClass}>
                <option value="">선택</option>
                <option value="1">1 매우 낮음</option>
                <option value="2">2 낮음</option>
                <option value="3">3 보통</option>
                <option value="4">4 높음</option>
                <option value="5">5 매우 높음</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {textInput('sleep', `${dayBefore} 수면 (시간)`, '예: 7.5')}
            {textInput('stress', `${dayBefore} 스트레스 수준`, '예: 보통')}
            {textInput('exercise', `${dayBefore} 운동`, '예: 걷기 30분')}
          </div>
          <div>
            <label htmlFor="mealDescription" className={labelClass}>{thisDay} 식사{isToday && ' (사진 또는 메뉴)'}</label>
            <textarea name="mealDescription" id="mealDescription" rows={3} value={form.mealDescription} placeholder="예: 아침 잡곡밥, 달걀" onChange={handleInputChange} className={inputClass}></textarea>
          </div>
          {saved === false ? (
            <p role="alert" className="text-sm text-red-700">
              기록을 저장하지 못했습니다. 이 페이지를 닫으면 입력한 내용이 사라집니다. 브라우저가 사이트 데이터 저장을 막고 있거나 저장 공간이 찼는지 확인해주세요.
            </p>
          ) : (
            <p role="status" className="text-xs text-gray-500">
              {saved && !FIELDS.some(isRefused) ? '이 브라우저에 저장했습니다.' : '입력하는 대로 이 브라우저에만 저장됩니다.'}
            </p>
          )}
          {isToday ? (
            <>
              <div>
                <label className={labelClass}>식사 사진 업로드 (선택)</label>
                <div data-testid="meal-dropzone" onDragOver={e => e.preventDefault()} onDrop={handleDrop} className="mt-1 flex justify-center rounded-md border-2 border-dashed border-gray-300 px-6 pt-5 pb-6">
                  <div className="space-y-1 text-center">
                    {photo ? (
                      <img key={photo.url} src={photo.url} alt="식사 사진 미리보기" onError={handleUnreadableImage} className="mx-auto h-24 w-24 object-cover rounded-md"/>
                    ) : (
                      <ImageIcon className="mx-auto h-12 w-12 text-gray-400" />
                    )}
                    <div className="flex text-sm text-gray-600">
                      <label htmlFor="file-upload" onMouseDown={keepFocus} className="relative shrink-0 cursor-pointer rounded-md bg-white font-medium text-emerald-600 focus-within:outline-none focus-within:ring-2 focus-within:ring-emerald-500 focus-within:ring-offset-2 hover:text-emerald-500">
                        <span>파일 선택</span>
                        <input id="file-upload" name="file-upload" type="file" className="sr-only" accept="image/*" onChange={handleFileChange}/>
                      </label>
                      <p className="pl-1">또는 파일을 여기로 드래그하세요</p>
                    </div>
                    <p className="text-xs text-gray-500">JPG, PNG 등 10MB 이하</p>
                  </div>
                </div>
              </div>
              <div className="pt-2">
                <button type="submit" disabled={isLoading} onMouseDown={keepFocus} className="w-full flex justify-center items-center rounded-md border border-transparent bg-emerald-500 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:bg-emerald-300 disabled:cursor-not-allowed">
                  {isLoading ? <Spinner /> : <><SparklesIcon className="w-5 h-5 mr-2"/> AI 코칭 받기</>}
                </button>
                <p className="mt-2 text-xs text-gray-500">
                  버튼을 누르면 위 내용과 사진이 Google Gemini로 전송됩니다. 사진 파일에 저장된 촬영 위치는 빼고 보냅니다. 무료 Gemini 키로 보내면 Google이 제품 개선에 쓰고 사람이 읽을 수 있습니다. 이 앱은 사진과 답변을 저장하지 않습니다.
                </p>
                <p className="mt-1 text-xs text-gray-500">답변은 AI가 만든 참고용이며 의료 조언이 아닙니다.</p>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-center text-sm text-sky-700">
              <p>지난 날짜의 기록입니다. 코칭은 오늘 기록으로 받을 수 있습니다.</p>
              <button type="button" onMouseDown={keepFocus} onClick={onOpenToday} className="mt-2 font-semibold underline">오늘 기록으로 이동</button>
            </div>
          )}
        </form>
      </div>

      {error && <div className="text-center p-4 bg-red-100 text-red-700 rounded-lg">{error}</div>}
      
      {feedback && !isLoading && (
        <FeedbackDisplay feedback={feedback} />
      )}

      {isToday && !feedback && !isLoading && !error && (
         <div className="text-center p-8 bg-sky-50 text-sky-700 rounded-lg border border-sky-200">
          <h3 className="font-semibold">코칭 시작하기</h3>
          <p className="text-sm">오늘의 건강 정보를 입력하고 'AI 코칭 받기' 버튼을 눌러 맞춤 피드백을 받아보세요.</p>
        </div>
      )}

    </div>
  );
};

export const DailyLog: React.FC = () => {
  const today = useToday();
  const [day, setDay] = useState(today);
  const isToday = day >= today; // later than `today` for a moment after midnight, until useToday catches up
  const openedOn = useRef(today); // the date on which the shown form was opened

  const openDay = (next: Day) => {
    openedOn.current = toDay(new Date());
    setDay(next);
  };

  // Coming back to the page on a later date opens that date's form. When midnight passes while
  // the user is typing, the form stays as it is and is only marked as a past day.
  useEffect(() => {
    const handleReturn = () => {
      const now = toDay(new Date());
      if (document.visibilityState === 'visible' && openedOn.current !== now) openDay(now);
    };
    document.addEventListener('visibilitychange', handleReturn);
    return () => document.removeEventListener('visibilitychange', handleReturn);
  }, []);

  return (
    <div>
      <nav aria-label="기록 날짜" className="mb-4 flex items-center justify-center gap-2">
        <button type="button" aria-label="전날 기록" onClick={() => openDay(shiftDay(day, -1))} className={arrowClass}>‹</button>
        <p aria-live="polite" className="min-w-[9rem] text-center font-medium text-gray-700">{formatDay(day)}{isToday && ' 오늘'}</p>
        <button type="button" aria-label="다음 날 기록" disabled={isToday} onClick={() => openDay(shiftDay(day, 1))} className={arrowClass}>›</button>
      </nav>
      <DailyForm key={day} day={day} isToday={isToday} onOpenToday={() => openDay(toDay(new Date()))} />
    </div>
  );
};
