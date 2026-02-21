import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  getDay, isSameDay, addMonths, subMonths,
} from 'date-fns';
import { progressApi } from '../api/progress';
import { workoutsApi } from '../api/workouts';
import { useWorkoutStore } from '../store/workoutStore';
import Spinner from '../components/ui/Spinner';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function WorkoutHistoryPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const setActiveWorkout = useWorkoutStore(s => s.setActiveWorkout);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const duplicateWorkout = useMutation({
    mutationFn: (id: number) => workoutsApi.duplicate(id),
    onSuccess: (workout) => {
      qc.invalidateQueries({ queryKey: ['workouts'] });
      setActiveWorkout({ id: workout.id, name: workout.name, startedAt: workout.startedAt, elapsedSeconds: 0 });
      navigate(`/workout/${workout.id}`);
    },
  });

  const { data: calendarData, isLoading: calLoading } = useQuery({
    queryKey: ['calendar', format(currentMonth, 'yyyy-MM')],
    queryFn: () => progressApi.calendar({
      year: currentMonth.getFullYear(),
      month: currentMonth.getMonth() + 1,
    }),
  });

  // Fetch workouts for selected date
  const selectedDateStr = selectedDate ? format(selectedDate, 'yyyy-MM-dd') : null;
  const selectedDayData = calendarData?.find(d => d.date === selectedDateStr);

  const { data: selectedWorkouts, isLoading: wLoading } = useQuery({
    queryKey: ['workouts-for-date', selectedDateStr],
    queryFn: () => workoutsApi.list({ from: selectedDateStr + 'T00:00:00', to: selectedDateStr + 'T23:59:59' }),
    enabled: !!selectedDateStr && !!selectedDayData,
  });

  const workoutDateMap = new Map((calendarData ?? []).map(d => [d.date, d]));
  const days = eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth),
  });
  const startPadding = getDay(days[0]);

  return (
    <div className="pb-20">
      <div className="bg-white border-b border-gray-200 px-4 pt-12 pb-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <button
            onClick={() => { setCurrentMonth(subMonths(currentMonth, 1)); setSelectedDate(null); }}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-gray-100"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="text-center">
            <h1 className="text-xl font-bold">{format(currentMonth, 'MMMM yyyy')}</h1>
            {calendarData && (
              <p className="text-xs text-gray-400">
                {calendarData.reduce((a, d) => a + d.workoutCount, 0)} workout{calendarData.reduce((a, d) => a + d.workoutCount, 0) !== 1 ? 's' : ''}
              </p>
            )}
          </div>
          <button
            onClick={() => { setCurrentMonth(addMonths(currentMonth, 1)); setSelectedDate(null); }}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-gray-100"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      <div className="px-4 pt-3">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 mb-1">
          {WEEKDAYS.map(d => (
            <div key={d} className="text-center text-xs text-gray-400 font-medium py-1">{d}</div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-y-1">
          {Array.from({ length: startPadding }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}

          {days.map(day => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const data = workoutDateMap.get(dateStr);
            const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
            const isToday = isSameDay(day, new Date());
            const hasWorkout = !!data;

            return (
              <button
                key={dateStr}
                onClick={() => setSelectedDate(isSelected ? null : day)}
                className={`
                  relative flex flex-col items-center py-1.5 rounded-xl transition-all min-h-[52px] mx-0.5
                  ${isSelected ? 'bg-blue-600 shadow-sm' : hasWorkout ? 'hover:bg-blue-50' : 'hover:bg-gray-50'}
                `}
              >
                <span className={`
                  text-sm font-medium leading-none mb-1
                  ${isSelected ? 'text-white' : isToday ? 'text-blue-600 font-bold' : hasWorkout ? 'text-gray-900' : 'text-gray-400'}
                `}>
                  {format(day, 'd')}
                </span>
                {isToday && !isSelected && (
                  <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-blue-500" />
                )}
                {hasWorkout && (
                  <div className="flex gap-0.5 flex-wrap justify-center px-1">
                    {Array.from({ length: Math.min(data!.workoutCount, 3) }).map((_, i) => (
                      <div
                        key={i}
                        className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-blue-500'}`}
                      />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected day panel */}
        {selectedDate && (
          <div className="mt-4 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-semibold">{format(selectedDate, 'EEEE, MMMM d')}</h3>
              <button
                onClick={() => setSelectedDate(null)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {wLoading || calLoading ? (
              <Spinner className="py-6" />
            ) : selectedDayData && selectedWorkouts && selectedWorkouts.length > 0 ? (
              <div>
                {selectedWorkouts.map(w => (
                  <div
                    key={w.id}
                    className="flex items-center px-4 py-3 border-b border-gray-50 last:border-0 min-h-[64px]"
                  >
                    <button
                      onClick={() => navigate(`/workout/${w.id}/detail`)}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="font-semibold text-gray-900">{w.name}</p>
                      <div className="flex gap-3 mt-0.5">
                        {(w.exercises?.length ?? 0) > 0 && (
                          <span className="text-xs text-gray-400">
                            {w.exercises.length} exercise{w.exercises.length !== 1 ? 's' : ''}
                            {' · '}
                            {w.exercises.reduce((acc, e) => acc + e.sets.length, 0)} sets
                          </span>
                        )}
                        {w.durationMinutes && (
                          <span className="text-xs text-gray-400">{w.durationMinutes} min</span>
                        )}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0 ml-2">
                      <button
                        onClick={() => duplicateWorkout.mutate(w.id)}
                        disabled={duplicateWorkout.isPending}
                        title="Duplicate this workout"
                        className="text-blue-500 hover:text-blue-700 p-2 rounded-lg hover:bg-blue-50 transition-colors disabled:opacity-40 min-h-[44px] min-w-[44px] flex items-center justify-center"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </button>
                      <svg className="w-4 h-4 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-4 py-6 text-center text-gray-400 text-sm">
                No workouts on this day.
              </div>
            )}
          </div>
        )}

        {/* Hint if nothing selected */}
        {!selectedDate && calendarData?.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-400">No workouts this month.</p>
          </div>
        )}
        {!selectedDate && (calendarData?.length ?? 0) > 0 && (
          <p className="text-center text-gray-400 text-sm mt-6">
            Tap a day with a dot to see your workout
          </p>
        )}
      </div>
    </div>
  );
}
