import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  getDay, isSameDay, addMonths, subMonths,
} from 'date-fns';
import { progressApi } from '../api/progress';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarPage() {
  const navigate = useNavigate();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const { data: calendarData } = useQuery({
    queryKey: ['calendar', format(currentMonth, 'yyyy-MM')],
    queryFn: () => progressApi.calendar({
      year: currentMonth.getFullYear(),
      month: currentMonth.getMonth() + 1,
    }),
  });

  const workoutDateMap = new Map(
    (calendarData ?? []).map(d => [d.date, d])
  );

  const days = eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth),
  });

  // Pad start of month to align with Sunday
  const startPadding = getDay(days[0]);

  const selectedData = selectedDate
    ? workoutDateMap.get(format(selectedDate, 'yyyy-MM-dd'))
    : null;

  return (
    <div className="pb-20">
      <div className="bg-white border-b border-gray-200 px-4 pt-12 pb-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-gray-100"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="text-xl font-bold">{format(currentMonth, 'MMMM yyyy')}</h1>
          <button
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-gray-100"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      <div className="px-4 pt-4">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 mb-1">
          {WEEKDAYS.map(d => (
            <div key={d} className="text-center text-xs text-gray-400 font-medium py-1">
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7">
          {/* Start padding */}
          {Array.from({ length: startPadding }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}

          {days.map(day => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const data = workoutDateMap.get(dateStr);
            const isSelected = selectedDate && isSameDay(day, selectedDate);
            const isToday = isSameDay(day, new Date());

            return (
              <button
                key={dateStr}
                onClick={() => setSelectedDate(isSelected ? null : day)}
                className={`
                  relative flex flex-col items-center py-2 rounded-xl transition-colors min-h-[52px]
                  ${isSelected ? 'bg-blue-600' : isToday ? 'bg-blue-50' : 'hover:bg-gray-100'}
                `}
              >
                <span className={`
                  text-sm font-medium
                  ${isSelected ? 'text-white' : isToday ? 'text-blue-600' : 'text-gray-700'}
                `}>
                  {format(day, 'd')}
                </span>
                {data && (
                  <div className="flex gap-0.5 mt-1">
                    {Array.from({ length: Math.min(data.workoutCount, 3) }).map((_, i) => (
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

        {/* Selected date workouts */}
        {selectedDate && (
          <div className="mt-4 bg-white rounded-xl border border-gray-200 p-4">
            <h3 className="font-semibold mb-3">
              {format(selectedDate, 'EEEE, MMMM d')}
            </h3>
            {selectedData ? (
              <div className="space-y-2">
                <p className="text-sm text-gray-500">
                  {selectedData.workoutCount} workout{selectedData.workoutCount !== 1 ? 's' : ''}
                </p>
                {selectedData.workoutIds.map(wId => (
                  <button
                    key={wId}
                    onClick={() => navigate(`/workout/${wId}/detail`)}
                    className="w-full text-left flex items-center justify-between py-2 border-b border-gray-100 last:border-0 min-h-[44px]"
                  >
                    <span className="text-sm font-medium text-blue-600">Workout #{wId}</span>
                    <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-gray-400 text-sm">No workouts on this day.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
