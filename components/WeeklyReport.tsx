
import React, { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { useToday } from '../hooks/useToday';
import { formatDay, formatWeekday, shiftDay } from '../services/days';
import { countRecords, deleteAllRecords, loadRecord } from '../services/records';

const DAYS = 7;
const WEIGHT = '#d97706'; // amber-600, sky-600 and emerald-600: the colors of the summary cards
const ENERGY = '#0284c7';
const SLEEP = '#059669';

const cardClass = 'bg-white p-6 rounded-lg shadow-sm border border-gray-200';
const axis = { tickLine: false, axisLine: false, tick: { fontSize: 12, fill: '#6b7280' } };
const bar = { maxBarSize: 24, radius: [4, 4, 0, 0] as [number, number, number, number] };

const average = (values: number[]) =>
  values.length > 0 ? (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1) : null;

const difference = (from: number, to: number) => {
  const rounded = Math.round((to - from) * 10) / 10; // rounded first, so that -0.04 does not read "-0.0"
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}`;
};

const ChartCard: React.FC<{ title: string; isEmpty: boolean; children: React.ReactElement }> = ({ title, isEmpty, children }) => (
  <div className={cardClass}>
    <h3 className="text-lg font-semibold text-gray-700 mb-4">{title}</h3>
    {isEmpty ? (
      <p className="text-sm text-gray-500">최근 {DAYS}일 동안 기록이 없습니다.</p>
    ) : (
      <div style={{ width: '100%', height: 200 }}>
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    )}
  </div>
);

export const WeeklyReport: React.FC = () => {
  const today = useToday();
  const [isDeleted, setIsDeleted] = useState(false);

  const week = Array.from({ length: DAYS }, (_, i) => {
    const day = shiftDay(today, i - DAYS + 1);
    return { day, ...loadRecord(day) };
  });
  const weighed = week.filter(d => d.weight !== undefined);
  const sleep = week.flatMap(d => d.sleep ?? []);
  const energy = week.flatMap(d => d.energy ?? []);
  const first = weighed[0];
  const last = weighed[weighed.length - 1];
  const savedDays = countRecords();

  const handleDelete = () => {
    if (!window.confirm(`이 브라우저에 저장된 ${savedDays}일치 기록을 모두 삭제할까요? 되돌릴 수 없습니다.`)) return;
    deleteAllRecords();
    setIsDeleted(true);
  };

  const summary = [
    { title: '평균 수면', value: average(sleep), unit: ' 시간', basis: `${sleep.length}일 평균`, box: 'bg-emerald-50', text: 'text-emerald-600' },
    { title: '평균 에너지 레벨', value: average(energy), unit: ' / 5', basis: `${energy.length}일 평균`, box: 'bg-sky-50', text: 'text-sky-600' },
    {
      title: '체중 변화',
      value: weighed.length > 1 ? difference(first.weight!, last.weight!) : null,
      unit: ' kg',
      basis: weighed.length > 1 ? `${formatDay(first.day)} ~ ${formatDay(last.day)}` : '이틀 이상 기록하면 보입니다',
      box: 'bg-amber-50',
      text: 'text-amber-600',
    },
  ];

  return (
    <div className="space-y-8">
      <div className={cardClass}>
        <h2 className="text-xl font-semibold text-gray-800">주간 건강 요약</h2>
        <p className="mb-4 text-sm text-gray-500">{formatDay(week[0].day)} ~ {formatDay(today)}</p>
        {weighed.length + sleep.length + energy.length === 0 ? (
          <div className="text-center p-8 bg-sky-50 text-sky-700 rounded-lg border border-sky-200">
            <h3 className="font-semibold">아직 보여줄 기록이 없습니다</h3>
            <p className="text-sm">'오늘의 코칭'에서 체중, 에너지, 수면을 입력하면 여기에 그래프가 나타납니다.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
            {summary.map(({ title, value, unit, basis, box, text }) => (
              <div key={title} className={`p-4 rounded-lg ${box}`}>
                <p className="text-sm text-gray-500">{title}</p>
                <p className={`text-2xl font-bold ${text}`}>{value === null ? '-' : value + unit}</p>
                <p className="text-xs text-gray-500">{basis}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {weighed.length + sleep.length + energy.length > 0 && (
        <>
          <ChartCard title="체중 (kg)" isEmpty={weighed.length === 0}>
            <LineChart data={week} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="#e5e7eb" />
              <XAxis dataKey="day" tickFormatter={formatWeekday} padding={{ left: 16, right: 16 }} {...axis} />
              <YAxis width={36} allowDecimals={false} domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]} {...axis} />
              <Tooltip labelFormatter={day => formatDay(String(day))} />
              <Line dataKey="weight" name="체중" unit=" kg" connectNulls stroke={WEIGHT} strokeWidth={2} dot={{ r: 5, fill: WEIGHT, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 7 }} />
            </LineChart>
          </ChartCard>
          <ChartCard title="수면 (시간)" isEmpty={sleep.length === 0}>
            <BarChart data={week} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="#e5e7eb" />
              <XAxis dataKey="day" tickFormatter={formatWeekday} {...axis} />
              <YAxis width={36} {...axis} />
              <Tooltip labelFormatter={day => formatDay(String(day))} />
              <Bar dataKey="sleep" name="수면" unit=" 시간" fill={SLEEP} {...bar} />
            </BarChart>
          </ChartCard>
          <ChartCard title="에너지 레벨 (1-5)" isEmpty={energy.length === 0}>
            <BarChart data={week} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="#e5e7eb" />
              <XAxis dataKey="day" tickFormatter={formatWeekday} {...axis} />
              <YAxis width={36} domain={[0, 5]} tickCount={6} {...axis} />
              <Tooltip labelFormatter={day => formatDay(String(day))} />
              <Bar dataKey="energy" name="에너지 레벨" fill={ENERGY} {...bar} />
            </BarChart>
          </ChartCard>

          <div className={cardClass}>
            <h3 className="text-lg font-semibold text-gray-700 mb-2">날짜별 기록</h3>
            <table className="w-full text-right text-sm text-gray-700">
              <thead className="text-gray-500">
                <tr>
                  <th scope="col" className="py-2 text-left font-medium">날짜</th>
                  <th scope="col" className="py-2 font-medium">체중</th>
                  <th scope="col" className="py-2 font-medium">수면</th>
                  <th scope="col" className="py-2 font-medium">에너지</th>
                </tr>
              </thead>
              <tbody>
                {week.map(d => (
                  <tr key={d.day} className="border-t border-gray-100">
                    <th scope="row" className="py-2 text-left font-normal">{formatDay(d.day)}</th>
                    <td className="py-2">{d.weight ?? '-'}</td>
                    <td className="py-2">{d.sleep ?? '-'}</td>
                    <td className="py-2">{d.energy ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-gray-500">수면은 그 전날 밤에 잔 시간입니다. 빠진 날은 '오늘의 코칭'에서 날짜를 넘겨 채울 수 있습니다.</p>
          </div>
        </>
      )}

      <div className="text-center text-xs text-gray-500">
        <p>기록은 이 브라우저에만 있습니다. 사이트 데이터를 지우거나 Safari에서 일주일 넘게 쓰지 않으면 사라질 수 있습니다.</p>
        {savedDays > 0 && (
          <button type="button" onClick={handleDelete} className="mt-2 text-sm text-red-700 underline">저장된 {savedDays}일치 기록 모두 삭제</button>
        )}
        <p role="status" className="mt-2 text-sm">{isDeleted && savedDays === 0 && '기록을 모두 삭제했습니다.'}</p>
      </div>
    </div>
  );
};
