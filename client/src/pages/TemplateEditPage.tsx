import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { templatesApi } from '../api/programs';
import Spinner from '../components/ui/Spinner';

export default function TemplateEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [newExerciseName, setNewExerciseName] = useState('');
  const [editingName, setEditingName] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);

  const { data: template, isLoading } = useQuery({
    queryKey: ['template', id],
    queryFn: () => templatesApi.get(parseInt(id!)),
    enabled: !!id,
  });

  const addExercise = useMutation({
    mutationFn: (name: string) =>
      templatesApi.addExercise(parseInt(id!), {
        exerciseName: name,
        sortOrder: (template?.exercises.length ?? 0),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['template', id] }),
  });

  const deleteExercise = useMutation({
    mutationFn: (exerciseId: number) =>
      templatesApi.deleteExercise(parseInt(id!), exerciseId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['template', id] }),
  });

  const addSet = useMutation({
    mutationFn: ({ exerciseId, setNumber }: { exerciseId: number; setNumber: number }) =>
      templatesApi.addSet(parseInt(id!), exerciseId, { setNumber }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['template', id] }),
  });

  const updateSet = useMutation({
    mutationFn: ({ exerciseId, setId, data }: { exerciseId: number; setId: number; data: any }) =>
      templatesApi.updateSet(parseInt(id!), exerciseId, setId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['template', id] }),
  });

  const deleteSet = useMutation({
    mutationFn: ({ exerciseId, setId }: { exerciseId: number; setId: number }) =>
      templatesApi.deleteSet(parseInt(id!), exerciseId, setId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['template', id] }),
  });

  const updateTemplate = useMutation({
    mutationFn: (data: { name: string }) =>
      templatesApi.update(parseInt(id!), data),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['template', id] });
      qc.invalidateQueries({ queryKey: ['program', String(updated.programId)] });
    },
  });

  function handleAddExercise(e: React.FormEvent) {
    e.preventDefault();
    if (!newExerciseName.trim()) return;
    addExercise.mutate(newExerciseName.trim());
    setNewExerciseName('');
  }

  if (isLoading) return <div className="pt-20"><Spinner /></div>;
  if (!template) return <div className="p-4 text-center text-gray-500">Template not found</div>;

  return (
    <div className="pb-20">
      <div className="bg-white border-b border-gray-200 px-4 pt-12 pb-4 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          {isEditingName ? (
            <input
              autoFocus
              className="flex-1 text-xl font-bold border-b-2 border-blue-500 bg-transparent focus:outline-none"
              value={editingName}
              onChange={e => setEditingName(e.target.value)}
              onBlur={() => {
                if (editingName.trim()) updateTemplate.mutate({ name: editingName.trim() });
                setIsEditingName(false);
              }}
              onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
            />
          ) : (
            <button
              onClick={() => { setEditingName(template.name); setIsEditingName(true); }}
              className="flex-1 text-xl font-bold text-left min-h-[44px]"
            >
              {template.name}
            </button>
          )}
          <button
            onClick={() => navigate(-1)}
            className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold min-h-[44px]"
          >
            Done
          </button>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {/* Exercises */}
        {template.exercises.map(exercise => (
          <div key={exercise.id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">{exercise.exerciseName}</h3>
              <button
                onClick={() => deleteExercise.mutate(exercise.id)}
                className="text-red-400 text-sm min-h-[44px] px-2"
              >
                Remove
              </button>
            </div>

            {/* Sets header */}
            <div className="grid grid-cols-4 gap-2 text-xs text-gray-400 font-medium mb-2 px-1">
              <span>Set</span>
              <span className="text-center">Reps</span>
              <span className="text-center">Weight</span>
              <span className="text-center">RPE</span>
            </div>

            {exercise.sets.map(set => (
              <div key={set.id} className="grid grid-cols-4 gap-2 mb-2 items-center">
                <div className="flex items-center gap-1">
                  <span className="text-sm text-gray-500 w-5">{set.setNumber}</span>
                  <button
                    onClick={() => deleteSet.mutate({ exerciseId: exercise.id, setId: set.id })}
                    className="text-gray-300 hover:text-red-400 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <input
                  type="number"
                  inputMode="numeric"
                  defaultValue={set.targetReps ?? ''}
                  placeholder="—"
                  className="border border-gray-200 rounded-lg px-2 py-2 text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 w-full"
                  onBlur={e => {
                    const v = e.target.value ? parseInt(e.target.value) : null;
                    updateSet.mutate({ exerciseId: exercise.id, setId: set.id, data: { targetReps: v } });
                  }}
                />
                <input
                  type="number"
                  inputMode="decimal"
                  defaultValue={set.targetWeight ?? ''}
                  placeholder="—"
                  className="border border-gray-200 rounded-lg px-2 py-2 text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 w-full"
                  onBlur={e => {
                    const v = e.target.value ? parseFloat(e.target.value) : null;
                    updateSet.mutate({ exerciseId: exercise.id, setId: set.id, data: { targetWeight: v } });
                  }}
                />
                <input
                  type="number"
                  inputMode="decimal"
                  defaultValue={set.targetRpe ?? ''}
                  placeholder="—"
                  min="1" max="10" step="0.5"
                  className="border border-gray-200 rounded-lg px-2 py-2 text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 w-full"
                  onBlur={e => {
                    const v = e.target.value ? parseFloat(e.target.value) : null;
                    updateSet.mutate({ exerciseId: exercise.id, setId: set.id, data: { targetRpe: v } });
                  }}
                />
              </div>
            ))}

            <button
              onClick={() => addSet.mutate({ exerciseId: exercise.id, setNumber: exercise.sets.length + 1 })}
              className="text-blue-600 text-sm mt-2 min-h-[44px] w-full text-left"
            >
              + Add Set
            </button>
          </div>
        ))}

        {/* Add exercise form */}
        <form onSubmit={handleAddExercise} className="flex gap-2">
          <input
            type="text"
            value={newExerciseName}
            onChange={e => setNewExerciseName(e.target.value)}
            placeholder="Exercise name..."
            className="flex-1 border border-gray-300 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={addExercise.isPending}
            className="bg-blue-600 text-white px-4 py-3 rounded-xl font-semibold disabled:opacity-50 min-h-[44px]"
          >
            Add
          </button>
        </form>
      </div>
    </div>
  );
}
