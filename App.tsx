
import React, { lazy, Suspense, useState } from 'react';
import { Header } from './components/Header';
import { DailyLog } from './components/DailyLog';

// Loaded on demand: recharts is a large share of the bundle.
const WeeklyReport = lazy(() =>
  import('./components/WeeklyReport').then(m => ({ default: m.WeeklyReport }))
);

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
              onClick={() => setView('daily')}
              className={`px-4 py-2 text-sm font-medium transition-colors duration-200 ease-in-out
                ${view === 'daily' ? 'border-b-2 border-emerald-500 text-emerald-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              오늘의 코칭
            </button>
            <button
              onClick={() => setView('weekly')}
              className={`px-4 py-2 text-sm font-medium transition-colors duration-200 ease-in-out
                ${view === 'weekly' ? 'border-b-2 border-emerald-500 text-emerald-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              주간 리포트
            </button>
          </div>

          {view === 'daily' && <DailyLog />}
          {view === 'weekly' && (
            <Suspense fallback={<p className="text-center p-8 text-sm text-gray-500">불러오는 중...</p>}>
              <WeeklyReport />
            </Suspense>
          )}
        </div>
      </main>
      <footer className="text-center p-4 text-xs text-gray-400">
        <p>&copy; 2024 AI Longevity Coach. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
