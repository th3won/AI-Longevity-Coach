import React, { useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { STRESS_LEVELS } from '../types';
import type { DailyData, MealImage, StressLevel } from '../types';
import { loadRecords, saveRecord, toDateKey } from '../lib/records';
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_TEXT_LENGTH, RANGES } from '../lib/validation';
import { CoachError, getAIFeedback } from '../services/coachService';
import { Spinner } from './Spinner';
import { ImageIcon, SparklesIcon } from './icons';

const inputClass =
  'mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 sm:text-sm';
const labelClass = 'block text-sm font-medium text-gray-700';

const ENERGY_LABELS = ['매우 낮음', '낮음', '보통', '높음', '매우 높음'];

/** 숫자 입력칸은 비어 있을 수 있으므로 폼에서는 문자열로 다룬다. */
interface FormState {
  goal: string;
  sleepHours: string;
  stress: StressLevel;
  exercise: string;
  mealDescription: string;
  weightKg: string;
  energy: string;
}

const initialForm = (): FormState => {
  const latest = loadRecords().at(-1);
  const today = latest?.date === toDateKey(new Date()) ? latest : undefined;
  return {
    goal: latest?.goal ?? '',
    sleepHours: today?.sleepHours?.toString() ?? '',
    stress: today?.stress ?? '보통',
    exercise: today?.exercise ?? '',
    mealDescription: today?.mealDescription ?? '',
    weightKg: today?.weightKg?.toString() ?? '',
    energy: today?.energy?.toString() ?? '',
  };
};

const toNumber = (value: string): number | null => (value === '' ? null : Number(value));

const toDailyData = (form: FormState): DailyData => ({
  ...form,
  sleepHours: toNumber(form.sleepHours),
  weightKg: toNumber(form.weightKg),
  energy: toNumber(form.energy),
});

const readImage = (file: File): Promise<MealImage> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ mimeType: file.type, data: (reader.result as string).split(',')[1] });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const FeedbackDisplay: React.FC<{ feedback: string }> = ({ feedback }) => (
  <div className="p-6 bg-white rounded-lg border border-gray-200 text-gray-700 leading-relaxed">
    <Markdown
      disallowedElements={['img']}
      components={{
        h2: ({ children }) => (
          <h2 className="mt-6 first:mt-0 mb-2 pb-2 text-lg font-semibold text-emerald-700 border-b border-emerald-100">{children}</h2>
        ),
        h3: ({ children }) => <h3 className="mt-4 mb-1 font-semibold text-gray-800">{children}</h3>,
        p: ({ children }) => <p className="my-2">{children}</p>,
        ul: ({ children }) => <ul className="my-2 pl-5 list-disc marker:text-emerald-600 space-y-1">{children}</ul>,
        ol: ({ children }) => <ol className="my-2 pl-5 list-decimal marker:text-emerald-600 space-y-1">{children}</ol>,
      }}
    >
      {feedback}
    </Markdown>
  </div>
);

export const DailyLog: React.FC = () => {
  const [form, setForm] = useState<FormState>(initialForm);
  const [image, setImage] = useState<MealImage | null>(null);
  const [imageError, setImageError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [notice, setNotice] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setNotice('');
  };

  const selectImage = async (file: File | undefined) => {
    if (!file) return;
    setImageError('');
    if (!IMAGE_TYPES.includes(file.type)) {
      setImageError('PNG, JPG, WEBP 사진만 사용할 수 있습니다.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('사진은 10MB 이하여야 합니다.');
      return;
    }
    try {
      setImage(await readImage(file));
    } catch {
      setImageError('사진을 읽지 못했습니다. 다른 파일을 선택해주세요.');
    }
  };

  const save = (data: DailyData) => {
    try {
      saveRecord({ date: toDateKey(new Date()), ...data });
      setNotice('오늘 기록을 이 브라우저에 저장했습니다.');
    } catch {
      setNotice('브라우저 저장 공간을 사용할 수 없어 기록을 저장하지 못했습니다.');
    }
  };

  const handleSaveOnly = () => {
    if (formRef.current?.reportValidity()) save(toDailyData(form));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = toDailyData(form);
    // AI 호출이 실패해도 입력한 기록은 남도록 먼저 저장한다.
    save(data);
    setIsLoading(true);
    setError('');
    setFeedback('');
    try {
      setFeedback(await getAIFeedback({ ...data, mealImage: image ?? undefined }));
    } catch (err) {
      setError(err instanceof CoachError ? err.message : '알 수 없는 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">오늘의 건강 기록</h2>
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="goal" className={labelClass}>오늘의 목표</label>
            <input type="text" name="goal" id="goal" required maxLength={MAX_TEXT_LENGTH} placeholder="예: 혈당 안정, 체중 감량" value={form.goal} onChange={handleChange} className={inputClass} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="sleepHours" className={labelClass}>어제 수면 (시간)</label>
              <input type="number" name="sleepHours" id="sleepHours" {...RANGES.sleepHours} step="any" inputMode="decimal" placeholder="예: 6.5" value={form.sleepHours} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label htmlFor="stress" className={labelClass}>어제 스트레스 수준</label>
              <select name="stress" id="stress" value={form.stress} onChange={handleChange} className={inputClass}>
                {STRESS_LEVELS.map((level) => <option key={level}>{level}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="exercise" className={labelClass}>어제 운동</label>
              <input type="text" name="exercise" id="exercise" maxLength={MAX_TEXT_LENGTH} placeholder="예: 걷기 30분" value={form.exercise} onChange={handleChange} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="weightKg" className={labelClass}>오늘 체중 (kg, 선택)</label>
              <input type="number" name="weightKg" id="weightKg" {...RANGES.weightKg} step="any" inputMode="decimal" placeholder="예: 70.5" value={form.weightKg} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label htmlFor="energy" className={labelClass}>오늘 에너지 레벨 (선택)</label>
              <select name="energy" id="energy" value={form.energy} onChange={handleChange} className={inputClass}>
                <option value="">선택 안 함</option>
                {ENERGY_LABELS.map((label, i) => <option key={label} value={i + 1}>{i + 1} ({label})</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="mealDescription" className={labelClass}>오늘 식사 (메뉴)</label>
            <textarea name="mealDescription" id="mealDescription" rows={3} maxLength={MAX_TEXT_LENGTH} placeholder="예: 아침: 잡곡밥, 달걀, 김치, 커피" value={form.mealDescription} onChange={handleChange} className={inputClass}></textarea>
          </div>
          <div>
            <p className={labelClass}>식사 사진 업로드 (선택)</p>
            <div
              data-testid="dropzone"
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => { e.preventDefault(); setIsDragging(false); void selectImage(e.dataTransfer.files[0]); }}
              className={`mt-1 flex justify-center rounded-md border-2 border-dashed px-6 pt-5 pb-6 ${isDragging ? 'border-emerald-600 bg-emerald-50' : 'border-gray-300'}`}
            >
              <div className="space-y-1 text-center">
                {image ? (
                  <img src={`data:${image.mimeType};base64,${image.data}`} alt="선택한 식사 사진" className="mx-auto h-24 w-24 object-cover rounded-md" />
                ) : (
                  <ImageIcon className="mx-auto h-12 w-12 text-gray-400" />
                )}
                <div className="flex justify-center text-sm text-gray-600">
                  <label htmlFor="file-upload" className="cursor-pointer rounded-md font-medium text-emerald-700 focus-within:ring-2 focus-within:ring-emerald-600 focus-within:ring-offset-2 hover:text-emerald-600">
                    <span>파일 선택</span>
                    <input
                      id="file-upload"
                      type="file"
                      className="sr-only"
                      accept={IMAGE_TYPES.join(',')}
                      onChange={(e) => {
                        void selectImage(e.target.files?.[0]);
                        e.target.value = ''; // 삭제한 뒤 같은 파일을 다시 고를 수 있게 한다.
                      }}
                    />
                  </label>
                  <p className="pl-1">또는 파일을 여기로 드래그하세요</p>
                </div>
                <p className="text-xs text-gray-500">PNG, JPG, WEBP (최대 10MB)</p>
                {image && (
                  <button type="button" onClick={() => setImage(null)} className="text-xs text-gray-600 underline hover:text-gray-800">사진 삭제</button>
                )}
              </div>
            </div>
            {imageError && <p role="alert" className="mt-1 text-sm text-red-700">{imageError}</p>}
          </div>
          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button type="submit" disabled={isLoading} className="flex-1 flex justify-center items-center rounded-md bg-emerald-700 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed">
              {isLoading ? <><Spinner /><span className="ml-2">분석 중...</span></> : <><SparklesIcon className="w-5 h-5 mr-2" /> AI 코칭 받기</>}
            </button>
            <button type="button" onClick={handleSaveOnly} className="rounded-md border border-gray-300 bg-white py-2 px-4 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2">
              기록만 저장
            </button>
          </div>
          <p role="status" className="text-sm text-gray-700">{notice}</p>
          <p className="text-xs text-gray-500">기록은 이 브라우저에만 저장됩니다. 'AI 코칭 받기'를 누르면 입력 내용과 사진이 Google Gemini API로 전송됩니다.</p>
        </form>
      </div>

      {error && <div role="alert" className="text-center p-4 bg-red-100 text-red-800 rounded-lg">{error}</div>}

      {feedback && <FeedbackDisplay feedback={feedback} />}

      {!feedback && !isLoading && !error && (
        <div className="text-center p-8 bg-sky-50 text-sky-800 rounded-lg border border-sky-200">
          <h3 className="font-semibold">코칭 시작하기</h3>
          <p className="text-sm">오늘의 건강 정보를 입력하고 'AI 코칭 받기' 버튼을 눌러 맞춤 피드백을 받아보세요.</p>
        </div>
      )}
    </div>
  );
};
