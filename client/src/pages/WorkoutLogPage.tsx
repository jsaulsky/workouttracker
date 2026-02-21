import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { workoutsApi, type LogSet } from '../api/workouts';
import { useWorkoutStore } from '../store/workoutStore';
import SetRow from '../components/workout/SetRow';
import ExercisePicker from '../components/workout/ExercisePicker';
import Spinner from '../components/ui/Spinner';

function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function WorkoutLogPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { activeWorkout, setActiveWorkout, updateElapsed } = useWorkoutStore();
  const [elapsed, setElapsed] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const [expandedNotes, setExpandedNotes] = useState<Set<number>>(new Set());

  const { data: workout, isLoading } = useQuery({
    queryKey: ['workout', id],
    queryFn: () => workoutsApi.get(parseInt(id!)),
    enabled: !!id,
    refetchOnWindowFocus: false,
  });

  // Timer
  useEffect(() => {
    if (!workout) return;
    const start = new Date(workout.startedAt).getTime();
    const tick = () => {
      const s = Math.floor((Date.now() - start) / 1000);
      setElapsed(s);
      updateElapsed(s);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [workout?.startedAt]);

  useEffect(() => {
    if (workout && !activeWorkout) {
      setActiveWorkout({ id: workout.id, name: workout.name, startedAt: workout.startedAt, elapsedSeconds: 0 });
    }
  }, [workout]);

  const updateSet = useMutation({
    mutationFn: ({ exerciseId, setId, data }: { exerciseId: number; setId: number; data: Partial<LogSet> }) =>
      workoutsApi.updateSet(parseInt(id!), exerciseId, setId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workout', id] }),
  });

  const deleteSet = useMutation({
    mutationFn: ({ exerciseId, setId }: { exerciseId: number; setId: number }) =>
      workoutsApi.deleteSet(parseInt(id!), exerciseId, setId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workout', id] }),
  });

  const addSet = useMutation({
    mutationFn: ({ exerciseId, setNumber }: { exerciseId: number; setNumber: number }) =>
      workoutsApi.addSet(parseInt(id!), exerciseId, { setNumber }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workout', id] }),
  });

  const addExercise = useMutation({
    mutationFn: ({ name, type }: { name: string; type: 'strength' | 'cardio' }) =>
      workoutsApi.addExercise(parseInt(id!), {
        exerciseName: name,
        exerciseType: type,
        sortOrder: workout?.exercises.length ?? 0,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workout', id] }),
  });

  const updateExerciseNotes = useMutation({
    mutationFn: ({ exerciseId, notes }: { exerciseId: number; notes: string | null }) =>
      workoutsApi.updateExercise(parseInt(id!), exerciseId, { notes }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workout', id] }),
  });

  const deleteExercise = useMutation({
    mutationFn: (exerciseId: number) => workoutsApi.deleteExercise(parseInt(id!), exerciseId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workout', id] }),
  });

  const finishWorkout = useMutation({
    mutationFn: () =>
      workoutsApi.update(parseInt(id!), {
        finishedAt: new Date().toISOString(),
        durationMinutes: Math.round(elapsed / 60),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workouts'] });
      setActiveWorkout(null);
      navigate(`/workout/${id}/detail`);
    },
  });

  const updateUnit = useMutation({
    mutationFn: (weightUnit: 'lbs' | 'kg') => workoutsApi.update(parseInt(id!), { weightUnit }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workout', id] }),
  });

  function toggleNotes(exerciseId: number) {
    setExpandedNotes(prev => {
      const next = new Set(prev);
      if (next.has(exerciseId)) next.delete(exerciseId);
      else next.add(exerciseId);
      return next;
    });
  }

  if (isLoading) return <div className="pt-20"><Spinner /></div>;
  if (!workout) return <div className="p-4 text-center text-gray-500">Workout not found</div>;

  return (
    <div className="pb-36">
      {/* Sticky header */}
      <div className="bg-white border-b border-gray-200 px-4 pt-12 pb-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="p-2 -ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <p className="font-semibold text-sm leading-tight">{workout.name}</p>
              <p className="text-blue-600 font-mono text-sm">{formatTime(elapsed)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Per-workout unit toggle */}
            <div className="flex rounded-lg bg-gray-100 p-0.5">
              {(['lbs', 'kg'] as const).map(u => (
                <button
                  key={u}
                  onClick={() => updateUnit.mutate(u)}
                  disabled={updateUnit.isPending}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all min-h-[32px] ${
                    workout.weightUnit === u
                      ? 'bg-white text-gray-900 shadow'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
            <button
              onClick={() => setFinishing(true)}
              className="bg-green-500 text-white px-5 py-2.5 rounded-xl font-semibold text-sm min-h-[44px] shadow-sm"
            >
              Finish
            </button>
          </div>
        </div>
      </div>

      {/* Finish confirmation sheet */}
      {finishing && (
        <div className="fixed inset-0 z-[60] flex items-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setFinishing(false)} />
          <div className="relative bg-white rounded-t-2xl w-full p-6">
            <h3 className="text-lg font-semibold mb-1">Finish workout?</h3>
            <p className="text-gray-500 text-sm mb-6">Duration: {formatTime(elapsed)}</p>
            <div className="flex gap-3">
              <button
                onClick={() => setFinishing(false)}
                className="flex-1 py-3 border border-gray-300 rounded-xl font-medium min-h-[44px]"
              >
                Keep Going
              </button>
              <button
                onClick={() => { setFinishing(false); finishWorkout.mutate(); }}
                disabled={finishWorkout.isPending}
                className="flex-1 py-3 bg-green-500 text-white rounded-xl font-semibold min-h-[44px] disabled:opacity-50"
              >
                Finish
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="px-4 pt-4 space-y-4">
        {workout.exercises.length === 0 && (
          <p className="text-gray-400 text-center py-6 text-sm">No exercises yet. Add one below!</p>
        )}

        {workout.exercises.map(exercise => {
          const isCardio = exercise.exerciseType === 'cardio';
          const notesExpanded = expandedNotes.has(exercise.id) || !!exercise.notes;
          const prevExercise = workout.previousSession?.exercises.find(
            e => e.exerciseName === exercise.exerciseName
          );

          return (
            <div key={exercise.id} className="bg-white rounded-xl border border-gray-200 shadow-sm">
              {/* Exercise header */}
              <div className="flex items-center justify-between px-4 pt-3 pb-1">
                <div className="flex items-center gap-2">
                  <span className="text-base">{isCardio ? '🏃' : '💪'}</span>
                  <h3 className="font-semibold">{exercise.exerciseName}</h3>
                </div>
                <div className="flex items-center gap-1">
                  {/* Notes toggle */}
                  <button
                    onClick={() => toggleNotes(exercise.id)}
                    className={`text-xs px-2 py-1 rounded-lg min-h-[36px] transition-colors ${notesExpanded ? 'text-blue-600 bg-blue-50' : 'text-gray-400 hover:text-blue-500'}`}
                  >
                    Notes
                  </button>
                  <button
                    onClick={() => deleteExercise.mutate(exercise.id)}
                    className="text-gray-300 hover:text-red-400 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Previous exercise notes reference */}
              {prevExercise?.notes && (
                <div className="px-4 pb-1 flex items-start gap-1.5">
                  <svg className="w-3 h-3 text-blue-400 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-[11px] text-blue-400 italic">Last time: {prevExercise.notes}</p>
                </div>
              )}

              {/* Exercise notes */}
              {notesExpanded && (
                <div className="px-4 pb-2">
                  <input
                    type="text"
                    defaultValue={exercise.notes ?? ''}
                    placeholder="Exercise notes (e.g. cues, form reminders)..."
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400 text-gray-600"
                    onBlur={e => {
                      const v = e.target.value || null;
                      if (v !== exercise.notes) {
                        updateExerciseNotes.mutate({ exerciseId: exercise.id, notes: v });
                      }
                    }}
                  />
                </div>
              )}

              {/* Column headers */}
              <div className="grid grid-cols-[20px_1fr_1fr_48px_128px] gap-1.5 px-3 pb-1 text-xs text-gray-400 font-medium">
                <span>#</span>
                <span className="text-center">{isCardio ? 'Duration' : `Weight (${workout.weightUnit})`}</span>
                <span className="text-center">{isCardio ? `Dist (${workout.weightUnit === 'kg' ? 'km' : 'mi'})` : 'Reps'}</span>
                <span className="text-center">RPE</span>
                <span className="text-center">Flags</span>
              </div>

              <div className="px-2 pb-2 space-y-1">
                {exercise.sets.map((set, i) => (
                  <SetRow
                    key={set.id}
                    set={set}
                    setIndex={i}
                    isCardio={isCardio}
                    weightUnit={workout.weightUnit}
                    distanceUnit={workout.weightUnit === 'kg' ? 'km' : 'mi'}
                    prevSet={prevExercise?.sets.find(s => s.setNumber === set.setNumber) ?? null}
                    onUpdate={(setId, data) => updateSet.mutate({ exerciseId: exercise.id, setId, data })}
                    onDelete={(setId) => deleteSet.mutate({ exerciseId: exercise.id, setId })}
                  />
                ))}

                <button
                  onClick={() => addSet.mutate({ exerciseId: exercise.id, setNumber: exercise.sets.length + 1 })}
                  className="w-full text-blue-600 text-sm py-2.5 min-h-[44px] text-left pl-7 hover:text-blue-700 transition-colors"
                >
                  + Add Set
                </button>
              </div>
            </div>
          );
        })}

        {/* Add exercise */}
        <ExercisePicker
          onAdd={(name, type) => addExercise.mutate({ name, type })}
          isLoading={addExercise.isPending}
        />
      </div>
    </div>
  );
}
