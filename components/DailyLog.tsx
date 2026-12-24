
import React, { useState, useCallback } from 'react';
import { DailyData } from '../types';
import { CoachingError } from '../services/errors';
import { Spinner } from './Spinner';
import { ImageIcon, SparklesIcon } from './icons';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

// Define helper component here to avoid re-creation on re-renders
const FeedbackDisplay: React.FC<{ feedback: string }> = ({ feedback }) => {
  const sections = feedback.split('## ').filter(s => s.trim() !== '');

  return (
    <div className="prose prose-sm sm:prose-base max-w-none p-6 bg-white rounded-lg border border-gray-200">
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


export const DailyLog: React.FC = () => {
  const [formData, setFormData] = useState<DailyData>({
    goal: '혈당 안정 & 체중 감량',
    sleep: '6',
    stress: '높음',
    exercise: '없음',
    mealDescription: '아침: 잡곡밥, 달걀, 김치, 커피',
  });
  const [mealImage, setMealImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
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
    setMealImage(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    selectImage(e.dataTransfer.files[0]);
  };

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setFeedback('');

    try {
      // Loaded on demand: the Gemini SDK is not needed until the first request.
      const { getAIFeedback } = await import('../services/geminiService');
      const result = await getAIFeedback({ ...formData, mealImage: mealImage || undefined });
      setFeedback(result);
    } catch (err) {
      setError(err instanceof CoachingError ? err.message : '피드백을 생성하는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [formData, mealImage]);

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">오늘의 건강 기록</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="goal" className="block text-sm font-medium text-gray-700">오늘의 목표</label>
            <input type="text" name="goal" id="goal" value={formData.goal} onChange={handleInputChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="sleep" className="block text-sm font-medium text-gray-700">어제 수면 (시간)</label>
              <input type="text" name="sleep" id="sleep" value={formData.sleep} onChange={handleInputChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
            </div>
            <div>
              <label htmlFor="stress" className="block text-sm font-medium text-gray-700">어제 스트레스 수준</label>
              <input type="text" name="stress" id="stress" value={formData.stress} onChange={handleInputChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
            </div>
             <div>
              <label htmlFor="exercise" className="block text-sm font-medium text-gray-700">어제 운동</label>
              <input type="text" name="exercise" id="exercise" value={formData.exercise} onChange={handleInputChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm" />
            </div>
          </div>
          <div>
            <label htmlFor="mealDescription" className="block text-sm font-medium text-gray-700">오늘 식사 (사진 또는 메뉴)</label>
            <textarea name="mealDescription" id="mealDescription" rows={3} value={formData.mealDescription} onChange={handleInputChange} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-emerald-500 focus:ring-emerald-500 sm:text-sm"></textarea>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">식사 사진 업로드 (선택)</label>
            <div data-testid="meal-dropzone" onDragOver={e => e.preventDefault()} onDrop={handleDrop} className="mt-1 flex justify-center rounded-md border-2 border-dashed border-gray-300 px-6 pt-5 pb-6">
              <div className="space-y-1 text-center">
                {imagePreview ? (
                  <img src={imagePreview} alt="Meal preview" className="mx-auto h-24 w-24 object-cover rounded-md"/>
                ) : (
                  <ImageIcon className="mx-auto h-12 w-12 text-gray-400" />
                )}
                <div className="flex text-sm text-gray-600">
                  <label htmlFor="file-upload" className="relative cursor-pointer rounded-md bg-white font-medium text-emerald-600 focus-within:outline-none focus-within:ring-2 focus-within:ring-emerald-500 focus-within:ring-offset-2 hover:text-emerald-500">
                    <span>파일 선택</span>
                    <input id="file-upload" name="file-upload" type="file" className="sr-only" accept="image/*" onChange={e => selectImage(e.target.files?.[0])}/>
                  </label>
                  <p className="pl-1">또는 파일을 여기로 드래그하세요</p>
                </div>
                <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
              </div>
            </div>
          </div>
          <div className="pt-2">
            <button type="submit" disabled={isLoading} className="w-full flex justify-center items-center rounded-md border border-transparent bg-emerald-500 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:bg-emerald-300 disabled:cursor-not-allowed">
              {isLoading ? <Spinner /> : <><SparklesIcon className="w-5 h-5 mr-2"/> AI 코칭 받기</>}
            </button>
          </div>
        </form>
      </div>

      {error && <div className="text-center p-4 bg-red-100 text-red-700 rounded-lg">{error}</div>}
      
      {feedback && !isLoading && (
        <FeedbackDisplay feedback={feedback} />
      )}

      {!feedback && !isLoading && !error && (
         <div className="text-center p-8 bg-sky-50 text-sky-700 rounded-lg border border-sky-200">
          <h3 className="font-semibold">코칭 시작하기</h3>
          <p className="text-sm">오늘의 건강 정보를 입력하고 'AI 코칭 받기' 버튼을 눌러 맞춤 피드백을 받아보세요.</p>
        </div>
      )}

    </div>
  );
};
