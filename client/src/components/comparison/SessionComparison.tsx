import { type WorkoutLog } from '../../api/workouts';
import clsx from 'clsx';

interface SessionComparisonProps {
  current: WorkoutLog;
  previous: WorkoutLog;
}

function SetDisplay({ reps, weight, rpe, skipped, hitFailure }: {
  reps: number | null;
  weight: number | null;
  rpe: number | null;
  skipped: boolean;
  hitFailure: boolean;
}) {
  if (skipped) return <span className="text-gray-400 line-through text-sm">Skipped</span>;
  return (
    <div className="text-sm">
      <span className={clsx('font-medium', hitFailure && 'text-red-500')}>
        {weight != null ? `${weight}` : '—'} × {reps ?? '—'}
      </span>
      {rpe != null && (
        <span className="ml-1 text-xs text-orange-500">@{rpe}</span>
      )}
      {hitFailure && <span className="ml-1 text-xs text-red-500">F</span>}
    </div>
  );
}

export default function SessionComparison({ current, previous }: SessionComparisonProps) {
  // Build a map of exercise names to sets for easy lookup
  const prevMap = new Map(previous.exercises.map(e => [e.exerciseName, e.sets]));
  const currMap = new Map(current.exercises.map(e => [e.exerciseName, e.sets]));

  // Union of all exercise names
  const allExercises = Array.from(new Set([
    ...previous.exercises.map(e => e.exerciseName),
    ...current.exercises.map(e => e.exerciseName),
  ]));

  return (
    <div className="rounded-xl border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="grid grid-cols-2 bg-gray-50 border-b border-gray-200">
        <div className="px-3 py-2 text-center text-xs font-medium text-gray-500 border-r border-gray-200">
          Previous · {previous.name}
        </div>
        <div className="px-3 py-2 text-center text-xs font-medium text-blue-600">
          This Session · {current.name}
        </div>
      </div>

      {allExercises.map(exerciseName => {
        const prevSets = prevMap.get(exerciseName) ?? [];
        const currSets = currMap.get(exerciseName) ?? [];
        const maxSets = Math.max(prevSets.length, currSets.length, 1);

        return (
          <div key={exerciseName} className="border-b border-gray-100 last:border-0">
            {/* Exercise name row */}
            <div className="px-3 py-2 bg-gray-50 border-b border-gray-100">
              <p className="font-medium text-sm text-gray-700">{exerciseName}</p>
            </div>

            {/* Set rows */}
            {Array.from({ length: maxSets }).map((_, i) => {
              const prev = prevSets[i];
              const curr = currSets[i];
              return (
                <div key={i} className="grid grid-cols-2 border-b border-gray-50 last:border-0">
                  <div className="px-3 py-2 border-r border-gray-100">
                    <div className="text-xs text-gray-400 mb-0.5">Set {i + 1}</div>
                    {prev ? (
                      <SetDisplay
                        reps={prev.reps}
                        weight={prev.weight}
                        rpe={prev.rpe}
                        skipped={prev.skipped}
                        hitFailure={prev.hitFailure}
                      />
                    ) : (
                      <span className="text-gray-300 text-sm">—</span>
                    )}
                  </div>
                  <div className="px-3 py-2">
                    <div className="text-xs text-gray-400 mb-0.5">Set {i + 1}</div>
                    {curr ? (
                      <div className={clsx(
                        prev && curr.weight != null && prev.weight != null && curr.weight > prev.weight
                          ? 'text-green-600'
                          : ''
                      )}>
                        <SetDisplay
                          reps={curr.reps}
                          weight={curr.weight}
                          rpe={curr.rpe}
                          skipped={curr.skipped}
                          hitFailure={curr.hitFailure}
                        />
                      </div>
                    ) : (
                      <span className="text-gray-300 text-sm">—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
