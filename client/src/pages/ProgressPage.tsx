import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { format, subMonths, subYears } from 'date-fns';
import { progressApi } from '../api/progress';
import Spinner from '../components/ui/Spinner';

type ChartType = 'rpe' | 'volume' | 'weight';
type DateRange = 'all' | '1y' | '6m' | '3m';

function getDateRange(range: DateRange): { from?: string; to?: string } {
  if (range === 'all') return {};
  const to = format(new Date(), 'yyyy-MM-dd');
  const now = new Date();
  if (range === '1y') return { from: format(subYears(now, 1), 'yyyy-MM-dd'), to };
  if (range === '6m') return { from: format(subMonths(now, 6), 'yyyy-MM-dd'), to };
  return { from: format(subMonths(now, 3), 'yyyy-MM-dd'), to };
}

const DATE_RANGES: { key: DateRange; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: '1y', label: '1Y' },
  { key: '6m', label: '6M' },
  { key: '3m', label: '3M' },
];

export default function ProgressPage() {
  const [selectedExercise, setSelectedExercise] = useState('');
  const [chart, setChart] = useState<ChartType>('volume');
  const [dateRange, setDateRange] = useState<DateRange>('all');

  const { from, to } = getDateRange(dateRange);

  const { data: exercises } = useQuery({
    queryKey: ['progress-exercises'],
    queryFn: progressApi.exercises,
  });

  const { data: rpeData, isLoading: rpeLoading } = useQuery({
    queryKey: ['progress-rpe', selectedExercise, dateRange],
    queryFn: () => progressApi.rpe({ exercise: selectedExercise, from, to }),
    enabled: !!selectedExercise && chart === 'rpe',
  });

  const { data: volumeData, isLoading: volLoading } = useQuery({
    queryKey: ['progress-volume', selectedExercise, dateRange],
    queryFn: () => progressApi.volume({ exercise: selectedExercise, from, to }),
    enabled: !!selectedExercise && chart === 'volume',
  });

  const { data: weightData, isLoading: weightLoading } = useQuery({
    queryKey: ['progress-weight', selectedExercise, dateRange],
    queryFn: () => progressApi.weightByReps({ exercise: selectedExercise, from, to }),
    enabled: !!selectedExercise && chart === 'weight',
  });

  const isLoading = rpeLoading || volLoading || weightLoading;

  const chartTabs: { key: ChartType; label: string }[] = [
    { key: 'volume', label: 'Volume' },
    { key: 'rpe', label: 'RPE' },
    { key: 'weight', label: 'Weight/Reps' },
  ];

  return (
    <div className="pb-20">
      <div className="bg-white border-b border-gray-200 px-4 pt-12 pb-4 sticky top-0 z-10">
        <h1 className="text-xl font-bold">Progress</h1>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {/* Exercise selector */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">Exercise</label>
          <select
            value={selectedExercise}
            onChange={e => setSelectedExercise(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">Select an exercise...</option>
            {exercises?.map(ex => (
              <option key={ex} value={ex}>{ex}</option>
            ))}
          </select>
        </div>

        {selectedExercise && (
          <>
            {/* Chart type tabs + date range */}
            <div className="flex items-center gap-2">
              <div className="flex flex-1 rounded-lg bg-gray-100 p-1">
                {chartTabs.map(t => (
                  <button
                    key={t.key}
                    onClick={() => setChart(t.key)}
                    className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${chart === t.key ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex rounded-lg bg-gray-100 p-1 shrink-0">
                {DATE_RANGES.map(r => (
                  <button
                    key={r.key}
                    onClick={() => setDateRange(r.key)}
                    className={`px-2.5 py-2 rounded-md text-xs font-medium transition-all min-h-[36px] ${dateRange === r.key ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Charts */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              {isLoading ? (
                <Spinner className="py-8" />
              ) : chart === 'volume' && volumeData ? (
                volumeData.length === 0 ? (
                  <p className="text-gray-400 text-center py-8">No volume data yet</p>
                ) : (
                  <>
                    <h3 className="font-semibold text-sm text-gray-700 mb-4">Total Volume (weight × reps)</h3>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={volumeData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={d => format(new Date(d + 'T12:00:00'), 'MM/dd')} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip labelFormatter={d => format(new Date(d + 'T12:00:00'), 'MMM d, yyyy')} />
                        <Bar dataKey="total_volume" name="Volume" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </>
                )
              ) : chart === 'rpe' && rpeData ? (
                rpeData.length === 0 ? (
                  <p className="text-gray-400 text-center py-8">No RPE data yet</p>
                ) : (
                  <>
                    <h3 className="font-semibold text-sm text-gray-700 mb-4">Average & Max RPE</h3>
                    <ResponsiveContainer width="100%" height={220}>
                      <LineChart data={rpeData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={d => format(new Date(d + 'T12:00:00'), 'MM/dd')} />
                        <YAxis domain={[0, 10]} tick={{ fontSize: 10 }} />
                        <Tooltip labelFormatter={d => format(new Date(d + 'T12:00:00'), 'MMM d, yyyy')} />
                        <Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
                        <Line type="monotone" dataKey="avg_rpe" name="Avg RPE" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} />
                        <Line type="monotone" dataKey="max_rpe" name="Max RPE" stroke="#ef4444" strokeWidth={2} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </>
                )
              ) : chart === 'weight' && weightData ? (
                weightData.length === 0 ? (
                  <p className="text-gray-400 text-center py-8">No weight data yet</p>
                ) : (
                  <>
                    <h3 className="font-semibold text-sm text-gray-700 mb-4">Max Weight by Rep Range</h3>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={weightData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="reps" tick={{ fontSize: 10 }} label={{ value: 'Reps', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(v) => [`${v}`, 'Max Weight']} />
                        <Bar dataKey="max_weight" name="Max Weight" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </>
                )
              ) : null}
            </div>
          </>
        )}

        {!selectedExercise && exercises && exercises.length === 0 && (
          <div className="text-center py-8">
            <p className="text-gray-400">Log some workouts to see progress charts here.</p>
          </div>
        )}
      </div>
    </div>
  );
}
