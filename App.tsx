import React, { lazy, Suspense, useState } from 'react';
import { Header } from './components/Header';
import { DailyLog } from './components/DailyLog';

// 차트 라이브러리가 커서 주간 리포트를 열 때만 내려받는다.
const WeeklyReport = lazy(() => import('./components/WeeklyReport'));

type View = 'daily' | 'weekly';

const App: React.FC = () => {
  const [view, setView] = useState<View>('daily');

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header />
      <main className="flex-grow container mx-auto p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-4xl mx-auto">
          <div className="mb-6 flex justify-center border-b border-gray-200">
            <button
              type="button"
              aria-pressed={view === 'daily'}
              onClick={() => setView('daily')}
              className={`px-4 py-2 text-sm font-medium transition-colors duration-200 ease-in-out
                ${view === 'daily' ? 'border-b-2 border-emerald-500 text-emerald-700' : 'text-gray-500 hover:text-gray-700'}`}
            >
              오늘의 코칭
            </button>
            <button
              type="button"
              aria-pressed={view === 'weekly'}
              onClick={() => setView('weekly')}
              className={`px-4 py-2 text-sm font-medium transition-colors duration-200 ease-in-out
                ${view === 'weekly' ? 'border-b-2 border-emerald-500 text-emerald-700' : 'text-gray-500 hover:text-gray-700'}`}
            >
              주간 리포트
            </button>
          </div>

          {/* 탭을 오가도 작성 중인 내용과 피드백이 유지되도록 언마운트하지 않는다. */}
          <div hidden={view !== 'daily'}>
            <DailyLog />
          </div>
          {view === 'weekly' && (
            <Suspense fallback={<p className="text-center text-sm text-gray-500">불러오는 중...</p>}>
              <WeeklyReport />
            </Suspense>
          )}
        </div>
      </main>
      <footer className="text-center p-4 text-xs text-gray-500">
        <p>일반적인 건강 정보이며 의학적 진단이나 치료를 대신하지 않습니다. 증상이 있으면 의료진과 상담하세요.</p>
        <p className="mt-1">&copy; {new Date().getFullYear()} AI Longevity Coach</p>
      </footer>
    </div>
  );
};

export default App;
