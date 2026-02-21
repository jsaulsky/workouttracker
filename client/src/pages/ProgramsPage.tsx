import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { programsApi } from '../api/programs';
import Spinner from '../components/ui/Spinner';
import Modal from '../components/ui/Modal';

const WEEK_OPTIONS = [4, 6, 8, 12] as const;
const DAY_OPTIONS = [2, 3, 4, 5, 6] as const;

export default function ProgramsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  // Wizard state
  const [showWizard, setShowWizard] = useState(false);
  const [step, setStep] = useState(1);
  const [wizardName, setWizardName] = useState('');
  const [wizardDesc, setWizardDesc] = useState('');
  const [wizardWeeks, setWizardWeeks] = useState<number>(8);
  const [wizardCustomWeeks, setWizardCustomWeeks] = useState('');
  const [wizardDays, setWizardDays] = useState<number>(3);

  const { data: programs, isLoading } = useQuery({
    queryKey: ['programs'],
    queryFn: programsApi.list,
  });

  const createProgram = useMutation({
    mutationFn: programsApi.create,
    onSuccess: async (program) => {
      const effectiveWeeks = wizardWeeks === 0 ? parseInt(wizardCustomWeeks) || 8 : wizardWeeks;
      await programsApi.generateSchedule(program.id, { weeks: effectiveWeeks, daysPerWeek: wizardDays });
      qc.invalidateQueries({ queryKey: ['programs'] });
      closeWizard();
      navigate(`/programs/${program.id}`);
    },
  });

  const duplicateProgram = useMutation({
    mutationFn: programsApi.duplicate,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['programs'] }),
  });

  const deleteProgram = useMutation({
    mutationFn: programsApi.delete,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['programs'] }),
  });

  function closeWizard() {
    setShowWizard(false);
    setStep(1);
    setWizardName('');
    setWizardDesc('');
    setWizardWeeks(8);
    setWizardCustomWeeks('');
    setWizardDays(3);
  }

  function handleWizardSubmit() {
    if (!wizardName.trim()) return;
    createProgram.mutate({ name: wizardName.trim(), description: wizardDesc || undefined });
  }

  const effectiveWeeks = wizardWeeks === 0 ? (parseInt(wizardCustomWeeks) || 0) : wizardWeeks;

  return (
    <div className="pb-20">
      <div className="bg-white border-b border-gray-200 px-4 pt-12 pb-4 sticky top-0 z-10">
        <div className="flex justify-between items-center">
          <h1 className="text-xl font-bold">Programs</h1>
          <button
            onClick={() => setShowWizard(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium min-h-[44px]"
          >
            + New
          </button>
        </div>
      </div>

      <div className="px-4 pt-4">
        {isLoading ? (
          <Spinner className="py-8" />
        ) : programs && programs.length > 0 ? (
          <div className="space-y-3">
            {programs.map(p => (
              <div key={p.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <button
                  onClick={() => navigate(`/programs/${p.id}`)}
                  className="w-full text-left px-4 py-4 min-h-[64px]"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-gray-900">{p.name}</p>
                      {p.description && (
                        <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">{p.description}</p>
                      )}
                    </div>
                    {p.isActive && (
                      <span className="bg-green-100 text-green-700 text-xs font-medium px-2 py-0.5 rounded-full ml-2 shrink-0">
                        Active
                      </span>
                    )}
                  </div>
                </button>
                <div className="flex border-t border-gray-100">
                  <button
                    onClick={() => duplicateProgram.mutate(p.id)}
                    disabled={duplicateProgram.isPending}
                    className="flex-1 py-2 text-sm text-gray-600 hover:bg-gray-50 transition-colors min-h-[44px] disabled:opacity-50"
                  >
                    Duplicate
                  </button>
                  <div className="w-px bg-gray-100" />
                  <button
                    onClick={() => {
                      if (confirm(`Delete "${p.name}"? This cannot be undone.`)) {
                        deleteProgram.mutate(p.id);
                      }
                    }}
                    className="flex-1 py-2 text-sm text-red-500 hover:bg-red-50 transition-colors min-h-[44px]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-gray-400 mb-4">No programs yet.</p>
            <button
              onClick={() => setShowWizard(true)}
              className="bg-blue-600 text-white px-6 py-3 rounded-xl font-medium"
            >
              Create Your First Program
            </button>
          </div>
        )}
      </div>

      {/* Multi-step wizard */}
      <Modal isOpen={showWizard} onClose={closeWizard} title={`New Program — Step ${step} of 3`}>
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Program Name</label>
              <input
                type="text"
                value={wizardName}
                onChange={e => setWizardName(e.target.value)}
                placeholder="e.g. 5/3/1, PPL, Starting Strength"
                className="w-full border border-gray-300 rounded-lg px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
              <textarea
                value={wizardDesc}
                onChange={e => setWizardDesc(e.target.value)}
                rows={2}
                placeholder="What's this program about?"
                className="w-full border border-gray-300 rounded-lg px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>
            <button
              onClick={() => wizardName.trim() && setStep(2)}
              disabled={!wizardName.trim()}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold disabled:opacity-40"
            >
              Next →
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">How many weeks does this program run?</p>
            <div className="grid grid-cols-4 gap-2">
              {WEEK_OPTIONS.map(w => (
                <button
                  key={w}
                  onClick={() => { setWizardWeeks(w); setWizardCustomWeeks(''); }}
                  className={`py-3 rounded-xl font-semibold text-sm border-2 transition-all ${
                    wizardWeeks === w && wizardCustomWeeks === ''
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-gray-200 text-gray-700'
                  }`}
                >
                  {w}w
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Or enter custom weeks:</label>
              <input
                type="number"
                inputMode="numeric"
                min="1" max="52"
                value={wizardCustomWeeks}
                onChange={e => { setWizardCustomWeeks(e.target.value); setWizardWeeks(0); }}
                placeholder="e.g. 16"
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setStep(1)}
                className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700"
              >
                ← Back
              </button>
              <button
                onClick={() => effectiveWeeks > 0 && setStep(3)}
                disabled={effectiveWeeks <= 0}
                className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-semibold disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">How many workout days per week?</p>
            <div className="grid grid-cols-5 gap-2">
              {DAY_OPTIONS.map(d => (
                <button
                  key={d}
                  onClick={() => setWizardDays(d)}
                  className={`py-3 rounded-xl font-semibold text-sm border-2 transition-all ${
                    wizardDays === d
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-gray-200 text-gray-700'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-400 text-center">
              This will create {effectiveWeeks} × {wizardDays} = {effectiveWeeks * wizardDays} workout templates
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setStep(2)}
                className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700"
              >
                ← Back
              </button>
              <button
                onClick={handleWizardSubmit}
                disabled={createProgram.isPending}
                className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-semibold disabled:opacity-50"
              >
                {createProgram.isPending ? 'Creating...' : 'Create Program'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
