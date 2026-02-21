import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { programsApi, templatesApi, type WorkoutTemplate, type TemplateSet } from '../api/programs';
import { workoutsApi } from '../api/workouts';
import { useWorkoutStore } from '../store/workoutStore';
import Spinner from '../components/ui/Spinner';
import Modal from '../components/ui/Modal';

type TabType = 'schedule' | 'table';

// Summarize sets for a table cell: e.g., "3×5 @135 RPE7"
function summarizeSets(sets: TemplateSet[]): string {
  if (sets.length === 0) return '—';
  const reps = sets.map(s => s.targetReps);
  const weights = sets.map(s => s.targetWeight);
  const allSameReps = reps.every(r => r === reps[0]);
  const allSameWeight = weights.every(w => w === weights[0]);
  const repStr = allSameReps && reps[0] != null ? `${sets.length}×${reps[0]}` : `${sets.length} sets`;
  const wtStr = allSameWeight && weights[0] != null ? ` @${weights[0]}` : '';
  return repStr + wtStr;
}

// Get sorted unique week labels (sort by numeric suffix)
function sortWeekLabels(labels: string[]): string[] {
  return [...labels].sort((a, b) => {
    const na = parseInt(a.replace(/\D/g, '')) || 0;
    const nb = parseInt(b.replace(/\D/g, '')) || 0;
    return na - nb;
  });
}

interface CellEditModalProps {
  templateId: number;
  exerciseName: string;
  exerciseId: number;
  sets: TemplateSet[];
  onClose: () => void;
  onSave: () => void;
}

function CellEditModal({ templateId, exerciseName, exerciseId, sets, onClose, onSave }: CellEditModalProps) {
  const qc = useQueryClient();
  const [localSets, setLocalSets] = useState(sets.map(s => ({ ...s })));

  const updateSet = useMutation({
    mutationFn: ({ setId, data }: { setId: number; data: Partial<TemplateSet> }) =>
      templatesApi.updateSet(templateId, exerciseId, setId, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['program'] }); onSave(); },
  });

  const addSet = useMutation({
    mutationFn: () => templatesApi.addSet(templateId, exerciseId, { setNumber: localSets.length + 1 }),
    onSuccess: (newSet) => {
      setLocalSets(prev => [...prev, newSet]);
      qc.invalidateQueries({ queryKey: ['program'] });
    },
  });

  const deleteSet = useMutation({
    mutationFn: (setId: number) => templatesApi.deleteSet(templateId, exerciseId, setId),
    onSuccess: (_, setId) => {
      setLocalSets(prev => prev.filter(s => s.id !== setId));
      qc.invalidateQueries({ queryKey: ['program'] });
    },
  });

  function saveAll() {
    for (const s of localSets) {
      updateSet.mutate({ setId: s.id, data: { targetReps: s.targetReps, targetWeight: s.targetWeight, targetRpe: s.targetRpe } });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm flex flex-col max-h-[80vh]">
        {/* Scrollable content */}
        <div className="p-5 overflow-y-auto flex-1">
          <h3 className="font-semibold text-gray-900 mb-1">{exerciseName}</h3>
          <p className="text-xs text-gray-400 mb-4">Edit target sets</p>

          <div className="grid grid-cols-[24px_1fr_1fr_1fr_32px] gap-2 text-xs text-gray-400 font-medium mb-1 px-1">
            <span>#</span>
            <span className="text-center">Reps</span>
            <span className="text-center">Weight</span>
            <span className="text-center">RPE</span>
            <span />
          </div>

          {localSets.map((s, i) => (
            <div key={s.id} className="grid grid-cols-[24px_1fr_1fr_1fr_32px] gap-2 mb-2 items-center">
              <span className="text-sm text-gray-400 text-center">{i + 1}</span>
              <input
                type="number"
                inputMode="numeric"
                value={s.targetReps ?? ''}
                onChange={e => setLocalSets(prev => prev.map(x => x.id === s.id ? { ...x, targetReps: e.target.value ? parseInt(e.target.value) : null } : x))}
                placeholder="—"
                className="border border-gray-200 rounded-lg px-2 py-2 text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 w-full"
              />
              <input
                type="number"
                inputMode="decimal"
                value={s.targetWeight ?? ''}
                onChange={e => setLocalSets(prev => prev.map(x => x.id === s.id ? { ...x, targetWeight: e.target.value ? parseFloat(e.target.value) : null } : x))}
                placeholder="—"
                className="border border-gray-200 rounded-lg px-2 py-2 text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 w-full"
              />
              <input
                type="number"
                inputMode="decimal"
                value={s.targetRpe ?? ''}
                onChange={e => setLocalSets(prev => prev.map(x => x.id === s.id ? { ...x, targetRpe: e.target.value ? parseFloat(e.target.value) : null } : x))}
                placeholder="—"
                min="1" max="10" step="0.5"
                className="border border-gray-200 rounded-lg px-2 py-2 text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 w-full"
              />
              <button
                onClick={() => deleteSet.mutate(s.id)}
                className="flex items-center justify-center text-gray-300 hover:text-red-400 min-h-[36px]"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}

          <button
            onClick={() => addSet.mutate()}
            className="text-blue-600 text-sm mt-1 min-h-[36px]"
          >
            + Add Set
          </button>
        </div>

        {/* Action buttons — outside scroll area, always visible above keyboard */}
        <div className="flex gap-2 px-5 py-4 border-t border-gray-100 bg-white rounded-b-2xl shrink-0">
          <button onClick={onClose} className="flex-1 py-3 border border-gray-300 rounded-xl text-sm font-medium">Cancel</button>
          <button
            onClick={saveAll}
            disabled={updateSet.isPending}
            className="flex-1 py-3 bg-blue-600 text-white rounded-xl text-sm font-semibold disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ProgramDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const setActiveWorkout = useWorkoutStore(s => s.setActiveWorkout);

  const [tab, setTab] = useState<TabType>('schedule');
  const [showAddTemplate, setShowAddTemplate] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newWeekLabel, setNewWeekLabel] = useState('');
  const [selectedDay, setSelectedDay] = useState('Day 1');
  const [cellEdit, setCellEdit] = useState<{ template: WorkoutTemplate; exerciseName: string; exerciseId: number; sets: TemplateSet[] } | null>(null);

  const { data: program, isLoading } = useQuery({
    queryKey: ['program', id],
    queryFn: () => programsApi.get(parseInt(id!)),
    enabled: !!id,
  });

  const addTemplate = useMutation({
    mutationFn: templatesApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['program', id] });
      setShowAddTemplate(false);
      setNewTemplateName('');
      setNewWeekLabel('');
    },
  });

  const deleteTemplate = useMutation({
    mutationFn: templatesApi.delete,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['program', id] }),
  });

  const duplicateWeek = useMutation({
    mutationFn: ({ sourceWeekLabel, targetWeekLabel }: { sourceWeekLabel: string; targetWeekLabel: string }) =>
      programsApi.duplicateWeek(parseInt(id!), { sourceWeekLabel, targetWeekLabel }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['program', id] }),
  });

  const duplicateTemplate = useMutation({
    mutationFn: (templateId: number) => templatesApi.duplicate(templateId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['program', id] }),
  });

  const startWorkout = useMutation({
    mutationFn: (template: WorkoutTemplate) =>
      workoutsApi.create({ name: template.name, templateId: template.id }),
    onSuccess: (workout) => {
      qc.invalidateQueries({ queryKey: ['workouts'] });
      setActiveWorkout({ id: workout.id, name: workout.name, startedAt: workout.startedAt, elapsedSeconds: 0 });
      navigate(`/workout/${workout.id}`);
    },
  });

  function handleAddTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTemplateName.trim()) return;
    addTemplate.mutate({ programId: parseInt(id!), name: newTemplateName.trim(), weekLabel: newWeekLabel || undefined });
  }

  function handleDuplicateWeek(sourceWeekLabel: string) {
    const weekNum = parseInt(sourceWeekLabel.replace(/\D/g, '')) || 0;
    const targetWeekLabel = `Week ${weekNum + 1}`;
    if (!confirm(`Duplicate "${sourceWeekLabel}" → "${targetWeekLabel}"?`)) return;
    duplicateWeek.mutate({ sourceWeekLabel, targetWeekLabel });
  }

  if (isLoading) return <div className="pt-20"><Spinner /></div>;
  if (!program) return <div className="p-4 text-center text-gray-500">Program not found</div>;

  const templates = program.templates ?? [];

  // Build week groups (sorted)
  const weekLabels = sortWeekLabels([...new Set(templates.map(t => t.weekLabel).filter(Boolean) as string[])]);
  const unweekTemplates = templates.filter(t => !t.weekLabel);

  // For table view: get unique day names and exercises
  const dayNames = [...new Set(templates.filter(t => t.weekLabel).map(t => t.name))].sort();

  // Table data: for selected day, build exercise × week grid
  const dayTemplates = templates.filter(t => t.name === selectedDay && t.weekLabel);
  const dayWeekLabels = sortWeekLabels([...new Set(dayTemplates.map(t => t.weekLabel!))]);
  const allExerciseNames = [...new Set(dayTemplates.flatMap(t => t.exercises.map(e => e.exerciseName)))].sort();

  return (
    <div className="pb-20">
      <div className="bg-white border-b border-gray-200 px-4 pt-12 pb-3 sticky top-0 z-10">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate('/programs')} className="p-2 -ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold truncate">{program.name}</h1>
            {program.description && <p className="text-sm text-gray-500 truncate">{program.description}</p>}
          </div>
        </div>
        {/* Tab bar */}
        <div className="flex rounded-lg bg-gray-100 p-1">
          <button
            onClick={() => setTab('schedule')}
            className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-all ${tab === 'schedule' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}
          >
            Schedule
          </button>
          <button
            onClick={() => setTab('table')}
            className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-all ${tab === 'table' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}
          >
            Table View
          </button>
        </div>
      </div>

      {tab === 'schedule' && (
        <div className="px-4 pt-4 space-y-4">
          {/* Week groups */}
          {weekLabels.map(weekLabel => {
            const weekTemplates = templates.filter(t => t.weekLabel === weekLabel)
              .sort((a, b) => a.sortOrder - b.sortOrder);
            return (
              <div key={weekLabel}>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-bold text-gray-900">{weekLabel}</h2>
                  <button
                    onClick={() => handleDuplicateWeek(weekLabel)}
                    disabled={duplicateWeek.isPending}
                    className="text-xs text-blue-600 px-2 py-1 rounded-lg hover:bg-blue-50 min-h-[36px] disabled:opacity-50"
                  >
                    Duplicate Week
                  </button>
                </div>
                <div className="space-y-2">
                  {weekTemplates.map(t => (
                    <div key={t.id} className="bg-white rounded-xl border border-gray-200 shadow-sm">
                      <div className="px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold">{t.name}</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {t.exercises.length} exercise{t.exercises.length !== 1 ? 's' : ''}
                            </p>
                          </div>
                        </div>
                        {t.exercises.length > 0 && (
                          <div className="mt-2 space-y-0.5">
                            {t.exercises.slice(0, 3).map(ex => (
                              <div key={ex.id} className="flex items-center text-xs text-gray-500">
                                <span className="w-1.5 h-1.5 rounded-full bg-gray-300 mr-1.5 shrink-0" />
                                <span className="truncate">{ex.exerciseName}</span>
                                <span className="ml-auto text-gray-400 shrink-0 pl-2">{ex.sets.length}×</span>
                              </div>
                            ))}
                            {t.exercises.length > 3 && (
                              <p className="text-xs text-gray-400 pl-3">+{t.exercises.length - 3} more</p>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex border-t border-gray-100">
                        <button
                          onClick={() => startWorkout.mutate(t)}
                          disabled={startWorkout.isPending}
                          className="flex-1 py-2.5 text-sm font-medium text-blue-600 hover:bg-blue-50 transition-colors min-h-[44px]"
                        >
                          Start
                        </button>
                        <div className="w-px bg-gray-100" />
                        <button
                          onClick={() => duplicateTemplate.mutate(t.id)}
                          disabled={duplicateTemplate.isPending}
                          className="flex-1 py-2.5 text-sm text-blue-500 hover:bg-blue-50 transition-colors min-h-[44px] disabled:opacity-50"
                        >
                          Duplicate
                        </button>
                        <div className="w-px bg-gray-100" />
                        <button
                          onClick={() => navigate(`/templates/${t.id}/edit`)}
                          className="flex-1 py-2.5 text-sm text-gray-600 hover:bg-gray-50 transition-colors min-h-[44px]"
                        >
                          Edit
                        </button>
                        <div className="w-px bg-gray-100" />
                        <button
                          onClick={() => {
                            if (confirm(`Delete "${t.name}"?`)) deleteTemplate.mutate(t.id);
                          }}
                          className="flex-1 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors min-h-[44px]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Unlabeled templates */}
          {unweekTemplates.length > 0 && (
            <div>
              {weekLabels.length > 0 && <h2 className="font-bold text-gray-900 mb-2">Other</h2>}
              <div className="space-y-2">
                {unweekTemplates.map(t => (
                  <div key={t.id} className="bg-white rounded-xl border border-gray-200 shadow-sm">
                    <div className="px-4 py-3">
                      <p className="font-semibold">{t.name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{t.exercises.length} exercises</p>
                    </div>
                    <div className="flex border-t border-gray-100">
                      <button onClick={() => startWorkout.mutate(t)} disabled={startWorkout.isPending} className="flex-1 py-2.5 text-sm font-medium text-blue-600 hover:bg-blue-50 min-h-[44px]">Start</button>
                      <div className="w-px bg-gray-100" />
                      <button onClick={() => duplicateTemplate.mutate(t.id)} disabled={duplicateTemplate.isPending} className="flex-1 py-2.5 text-sm text-blue-500 hover:bg-blue-50 min-h-[44px] disabled:opacity-50">Duplicate</button>
                      <div className="w-px bg-gray-100" />
                      <button onClick={() => navigate(`/templates/${t.id}/edit`)} className="flex-1 py-2.5 text-sm text-gray-600 hover:bg-gray-50 min-h-[44px]">Edit</button>
                      <div className="w-px bg-gray-100" />
                      <button onClick={() => { if (confirm(`Delete "${t.name}"?`)) deleteTemplate.mutate(t.id); }} className="flex-1 py-2.5 text-sm text-red-500 hover:bg-red-50 min-h-[44px]">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {templates.length === 0 && (
            <p className="text-gray-400 text-center py-6 text-sm">No workout templates yet.</p>
          )}

          <button
            onClick={() => setShowAddTemplate(true)}
            className="w-full border-2 border-dashed border-gray-300 rounded-xl py-4 text-gray-500 hover:border-blue-400 hover:text-blue-600 transition-colors min-h-[56px]"
          >
            + Add Workout Template
          </button>
        </div>
      )}

      {tab === 'table' && (
        <div className="px-4 pt-4">
          {dayNames.length === 0 ? (
            <p className="text-gray-400 text-center py-12 text-sm">Add templates with week labels to see the table view.</p>
          ) : (
            <>
              {/* Day selector */}
              {dayNames.length > 1 && (
                <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
                  {dayNames.map(d => (
                    <button
                      key={d}
                      onClick={() => setSelectedDay(d)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium shrink-0 transition-all ${
                        selectedDay === d
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}

              {allExerciseNames.length === 0 ? (
                <p className="text-gray-400 text-center py-8 text-sm">
                  No exercises in any {selectedDay} template yet. Edit templates to add exercises.
                </p>
              ) : (
                <div className="overflow-x-auto -mx-4 px-4">
                  <table className="w-full min-w-[400px] text-sm">
                    <thead>
                      <tr>
                        <th className="text-left text-xs font-medium text-gray-500 pb-2 pr-3 min-w-[100px]">Exercise</th>
                        {dayWeekLabels.map(wl => (
                          <th key={wl} className="text-center text-xs font-medium text-gray-500 pb-2 px-1 min-w-[80px]">
                            {wl.replace('Week ', 'W')}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {allExerciseNames.map(exName => (
                        <tr key={exName} className="border-t border-gray-100">
                          <td className="py-2 pr-3 text-xs font-medium text-gray-700 truncate max-w-[120px]">
                            {exName}
                          </td>
                          {dayWeekLabels.map(wl => {
                            const tmpl = dayTemplates.find(t => t.weekLabel === wl);
                            const exercise = tmpl?.exercises.find(e => e.exerciseName === exName);
                            const summary = exercise ? summarizeSets(exercise.sets) : '—';
                            const hasData = !!exercise && exercise.sets.length > 0;

                            return (
                              <td key={wl} className="py-2 px-1 text-center">
                                <button
                                  onClick={() => {
                                    if (tmpl && exercise) {
                                      setCellEdit({ template: tmpl, exerciseName: exName, exerciseId: exercise.id, sets: exercise.sets });
                                    }
                                  }}
                                  disabled={!tmpl || !exercise}
                                  className={`w-full rounded-lg px-1 py-1.5 text-xs transition-colors ${
                                    hasData
                                      ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                                      : tmpl
                                      ? 'bg-gray-50 text-gray-400 hover:bg-gray-100'
                                      : 'text-gray-300 cursor-default'
                                  }`}
                                >
                                  {summary}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-xs text-gray-400 mt-3 text-center">Tap a cell to edit target sets</p>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <Modal isOpen={showAddTemplate} onClose={() => setShowAddTemplate(false)} title="Add Workout Template">
        <form onSubmit={handleAddTemplate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Template Name</label>
            <input
              type="text"
              value={newTemplateName}
              onChange={e => setNewTemplateName(e.target.value)}
              placeholder="e.g. Upper Body A"
              className="w-full border border-gray-300 rounded-lg px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Week Label (optional)</label>
            <input
              type="text"
              value={newWeekLabel}
              onChange={e => setNewWeekLabel(e.target.value)}
              placeholder="e.g. Week 1"
              className="w-full border border-gray-300 rounded-lg px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button type="submit" disabled={addTemplate.isPending} className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold disabled:opacity-50">
            Create Template
          </button>
        </form>
      </Modal>

      {cellEdit && (
        <CellEditModal
          templateId={cellEdit.template.id}
          exerciseName={cellEdit.exerciseName}
          exerciseId={cellEdit.exerciseId}
          sets={cellEdit.sets}
          onClose={() => setCellEdit(null)}
          onSave={() => setCellEdit(null)}
        />
      )}
    </div>
  );
}
