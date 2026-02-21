import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { workoutsApi } from '../api/workouts';
import { useWorkoutStore } from '../store/workoutStore';
import SessionComparison from '../components/comparison/SessionComparison';
import Spinner from '../components/ui/Spinner';

export default function WorkoutDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const setActiveWorkout = useWorkoutStore(s => s.setActiveWorkout);

  const { data: workout, isLoading } = useQuery({
    queryKey: ['workout', id],
    queryFn: () => workoutsApi.get(parseInt(id!)),
    enabled: !!id,
  });

  const deleteWorkout = useMutation({
    mutationFn: () => workoutsApi.delete(parseInt(id!)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workouts'] });
      navigate('/history');
    },
  });

  const duplicateWorkout = useMutation({
    mutationFn: () => workoutsApi.duplicate(parseInt(id!)),
    onSuccess: (newWorkout) => {
      qc.invalidateQueries({ queryKey: ['workouts'] });
      setActiveWorkout({ id: newWorkout.id, name: newWorkout.name, startedAt: newWorkout.startedAt, elapsedSeconds: 0 });
      navigate(`/workout/${newWorkout.id}`);
    },
  });

  if (isLoading) return <div className="pt-20"><Spinner /></div>;
  if (!workout) return <div className="p-4 text-center text-gray-500">Workout not found</div>;

  const completedSets = workout.exercises.reduce(
    (acc, e) => acc + e.sets.filter(s => !s.skipped && (s.reps !== null || s.weight !== null)).length, 0
  );

  return (
    <div className="pb-20">
      <div className="bg-white border-b border-gray-200 px-4 pt-12 pb-4 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="flex-1 text-xl font-bold truncate">{workout.name}</h1>
          <button
            onClick={() => duplicateWorkout.mutate()}
            disabled={duplicateWorkout.isPending}
            className="text-blue-500 text-sm min-h-[44px] px-2 disabled:opacity-50"
          >
            {duplicateWorkout.isPending ? 'Copying...' : 'Duplicate'}
          </button>
          <button
            onClick={() => {
              if (confirm('Delete this workout?')) deleteWorkout.mutate();
            }}
            className="text-red-400 text-sm min-h-[44px] px-2"
          >
            Delete
          </button>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white rounded-xl border border-gray-200 p-3 text-center">
            <p className="text-2xl font-bold text-blue-600">{workout.exercises.length}</p>
            <p className="text-xs text-gray-500">Exercises</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-3 text-center">
            <p className="text-2xl font-bold text-blue-600">{completedSets}</p>
            <p className="text-xs text-gray-500">Sets Done</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-3 text-center">
            <p className="text-2xl font-bold text-blue-600">{workout.durationMinutes ?? '—'}</p>
            <p className="text-xs text-gray-500">Minutes</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-sm text-gray-500 mb-1">Date</p>
          <p className="font-medium">{format(new Date(workout.startedAt), 'EEEE, MMMM d, yyyy · h:mm a')}</p>
          {workout.notes && (
            <>
              <p className="text-sm text-gray-500 mt-3 mb-1">Notes</p>
              <p className="text-sm">{workout.notes}</p>
            </>
          )}
        </div>

        {/* Exercises */}
        {workout.exercises.map(exercise => (
          <div key={exercise.id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
            <h3 className="font-semibold mb-3">{exercise.exerciseName}</h3>
            <div className="grid grid-cols-4 gap-2 text-xs text-gray-400 font-medium mb-2">
              <span>Set</span>
              <span className="text-center">Weight</span>
              <span className="text-center">Reps</span>
              <span className="text-center">RPE</span>
            </div>
            {exercise.sets.map((set, i) => (
              <div key={set.id} className={`grid grid-cols-4 gap-2 py-1.5 ${set.skipped ? 'opacity-40 line-through' : ''}`}>
                <span className="text-sm text-gray-500">{i + 1}{set.hitFailure ? ' F' : ''}</span>
                <span className="text-center text-sm font-medium">{set.weight ?? '—'}</span>
                <span className="text-center text-sm font-medium">{set.reps ?? '—'}</span>
                <span className="text-center text-sm text-orange-500">{set.rpe ?? '—'}</span>
              </div>
            ))}
          </div>
        ))}

        {/* Session comparison */}
        {workout.previousSession && (
          <div>
            <h2 className="font-semibold text-gray-700 mb-3">vs. Previous Session</h2>
            <SessionComparison current={workout} previous={workout.previousSession} />
          </div>
        )}

        {/* Resume button if not finished */}
        {!workout.finishedAt && (
          <button
            onClick={() => navigate(`/workout/${id}`)}
            className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold"
          >
            Resume Workout
          </button>
        )}
      </div>
    </div>
  );
}
