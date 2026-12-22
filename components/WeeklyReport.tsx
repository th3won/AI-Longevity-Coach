import React, { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { lastSevenDays, loadRecords, summarize } from '../lib/records';

const format = (value: number | null, unit: string, signed = false): string => {
  if (value === null) return '기록 없음';
  const fixed = value.toFixed(1);
  return `${signed && Number(fixed) > 0 ? '+' : ''}${Number(fixed) === 0 ? '0.0' : fixed}${unit}`;
};

const WeeklyReport: React.FC = () => {
  const [weeklyData] = useState(() => lastSevenDays(loadRecords(), new Date()));
  const { averageSleep, averageEnergy, weightChange } = summarize(weeklyData);

  if (weeklyData.every((d) => d.weight === null && d.sleep === null && d.energy === null)) {
    return (
      <div className="text-center p-8 bg-sky-50 text-sky-800 rounded-lg border border-sky-200">
        <h2 className="font-semibold">최근 7일 기록이 없습니다</h2>
        <p className="text-sm">'오늘의 코칭'에서 수면, 체중, 에너지 레벨을 저장하면 여기에 추이가 표시됩니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">최근 7일 건강 요약</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
            <div className="p-4 bg-emerald-50 rounded-lg">
                <p className="text-sm text-gray-500">평균 수면</p>
                <p className="text-2xl font-bold text-emerald-700">{format(averageSleep, ' 시간')}</p>
            </div>
            <div className="p-4 bg-sky-50 rounded-lg">
                <p className="text-sm text-gray-500">평균 에너지 레벨</p>
                <p className="text-2xl font-bold text-sky-700">{format(averageEnergy, ' / 5')}</p>
            </div>
             <div className="p-4 bg-amber-50 rounded-lg">
                <p className="text-sm text-gray-500">체중 변화 (첫 기록 대비)</p>
                <p className="text-2xl font-bold text-amber-700">{format(weightChange, ' kg', true)}</p>
            </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">체중 및 수면 시간 변화</h3>
        <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
                <LineChart data={weeklyData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis yAxisId="left" domain={['dataMin - 0.5', 'dataMax + 0.5']} tickFormatter={(v: number) => v.toFixed(1)} stroke="#6d5bd0" label={{ value: '체중 (kg)', angle: -90, position: 'insideLeft' }} />
                    <YAxis yAxisId="right" orientation="right" stroke="#047857" label={{ value: '수면 (시간)', angle: -90, position: 'insideRight' }}/>
                    <Tooltip />
                    <Legend />
                    <Line yAxisId="left" type="monotone" connectNulls isAnimationActive={false} dataKey="weight" name="체중" stroke="#6d5bd0" activeDot={{ r: 8 }} />
                    <Line yAxisId="right" type="monotone" connectNulls isAnimationActive={false} dataKey="sleep" name="수면" stroke="#047857" />
                </LineChart>
            </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">일일 에너지 레벨 (1-5)</h3>
        <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
                <BarChart data={weeklyData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} />
                    <Tooltip />
                    <Legend />
                    <Bar isAnimationActive={false} dataKey="energy" name="에너지 레벨" fill="#38bdf8" />
                </BarChart>
            </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default WeeklyReport;
