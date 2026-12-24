
import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { WeeklyDataPoint } from '../types';

const weeklyData: WeeklyDataPoint[] = [
  { name: '월', weight: 75.5, sleep: 6, energy: 3 },
  { name: '화', weight: 75.2, sleep: 7, energy: 4 },
  { name: '수', weight: 75.3, sleep: 5.5, energy: 2 },
  { name: '목', weight: 75.0, sleep: 7.5, energy: 5 },
  { name: '금', weight: 74.8, sleep: 6.5, energy: 4 },
  { name: '토', weight: 74.9, sleep: 8, energy: 5 },
  { name: '일', weight: 74.6, sleep: 7, energy: 4 },
];

const average = (key: 'sleep' | 'energy') =>
  (weeklyData.reduce((sum, d) => sum + d[key], 0) / weeklyData.length).toFixed(1);
const weightDiff = weeklyData[weeklyData.length - 1].weight - weeklyData[0].weight;
const weightChange = `${weightDiff > 0 ? '+' : ''}${weightDiff.toFixed(1)}`;

export const WeeklyReport: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">주간 건강 요약</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center mb-8">
            <div className="p-4 bg-emerald-50 rounded-lg">
                <p className="text-sm text-gray-500">평균 수면</p>
                <p className="text-2xl font-bold text-emerald-600">{average('sleep')} 시간</p>
            </div>
            <div className="p-4 bg-sky-50 rounded-lg">
                <p className="text-sm text-gray-500">평균 에너지 레벨</p>
                <p className="text-2xl font-bold text-sky-600">{average('energy')} / 5</p>
            </div>
             <div className="p-4 bg-amber-50 rounded-lg">
                <p className="text-sm text-gray-500">체중 변화</p>
                <p className="text-2xl font-bold text-amber-600">{weightChange} kg</p>
            </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">체중 및 수면 시간 변화</h3>
        <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
                <LineChart data={weeklyData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis yAxisId="left" stroke="#8884d8" label={{ value: '체중 (kg)', angle: -90, position: 'insideLeft' }} />
                    <YAxis yAxisId="right" orientation="right" stroke="#82ca9d" label={{ value: '수면 (시간)', angle: -90, position: 'insideRight' }}/>
                    <Tooltip />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="weight" name="체중" stroke="#8884d8" activeDot={{ r: 8 }} />
                    <Line yAxisId="right" type="monotone" dataKey="sleep" name="수면" stroke="#82ca9d" />
                </LineChart>
            </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">일일 에너지 레벨 (1-5)</h3>
        <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
                <BarChart data={weeklyData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="energy" name="에너지 레벨" fill="#38bdf8" />
                </BarChart>
            </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
