import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { workoutsApi } from '../api/workouts';
import { programsApi } from '../api/programs';
import { useAuthStore } from '../store/authStore';
import { useWorkoutStore } from '../store/workoutStore';
import Spinner from '../components/ui/Spinner';
import Modal from '../components/ui/Modal';

export default function DashboardPage() {
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const activeWorkout = useWorkoutStore(s => s.activeWorkout);
  const setActiveWorkout = useWorkoutStore(s => s.setActiveWorkout);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [showStartModal, setShowStartModal] = useState(false);
  const [quickName, setQuickName] = useState('');

  const { data: recentWorkouts, isLoading } = useQuery({
    queryKey: ['workouts'],
    queryFn: () => workoutsApi.list({ limit: 5 }),
  });

  const { data: programs } = useQuery({
    queryKey: ['programs'],
    queryFn: programsApi.list,
  });

  const createWorkout = useMutation({
    mutationFn: workoutsApi.create,
    onSuccess: (workout) => {
      qc.invalidateQueries({ queryKey: ['workouts'] });
      setActiveWorkout({ id: workout.id, name: workout.name, startedAt: workout.startedAt, elapsedSeconds: 0 });
      navigate(`/workout/${workout.id}`);
      setShowStartModal(false);
    },
  });

  const duplicateWorkout = useMutation({
    mutationFn: (id: number) => workoutsApi.duplicate(id),
    onSuccess: (workout) => {
      qc.invalidateQueries({ queryKey: ['workouts'] });
      setActiveWorkout({ id: workout.id, name: workout.name, startedAt: workout.startedAt, elapsedSeconds: 0 });
      navigate(`/workout/${workout.id}`);
    },
  });

  function handleQuickStart(e: React.FormEvent) {
    e.preventDefault();
    createWorkout.mutate({ name: quickName || `Workout ${format(new Date(), 'MMM d')}` });
  }

  return (
    <div className="pb-20">
      {/* Header */}
      <div className="bg-blue-600 text-white px-4 pt-12 pb-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-blue-200 text-sm">Welcome back,</p>
            <h1 className="text-2xl font-bold">{user?.username}</h1>
          </div>
          <button onClick={logout} className="text-blue-200 text-sm py-2 px-3 rounded-lg hover:bg-blue-700 min-h-[44px]">
            Logout
          </button>
        </div>
      </div>

      <div className="px-4 -mt-4">
        {/* Active workout banner */}
        {activeWorkout && (
          <button
            onClick={() => navigate(`/workout/${activeWorkout.id}`)}
            className="w-full bg-green-500 text-white rounded-xl p-4 mb-4 flex items-center justify-between shadow"
          >
            <div className="text-left">
              <p className="text-xs text-green-100">Active Workout</p>
              <p className="font-semibold">{activeWorkout.name}</p>
            </div>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        )}

        {/* Start workout */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4 shadow-sm">
          <h2 className="font-semibold text-gray-900 mb-3">Start Workout</h2>
          <button
            onClick={() => setShowStartModal(true)}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold text-base active:scale-95 transition-transform"
          >
            + Quick Start
          </button>
          {programs && programs.length > 0 && (
            <div className="mt-3">
              <p className="text-sm text-gray-500 mb-2">From program:</p>
              <div className="space-y-2">
                {programs.slice(0, 3).map(p => (
                  <button
                    key={p.id}
                    onClick={() => navigate(`/programs/${p.id}`)}
                    className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors min-h-[44px]"
                  >
                    <span className="font-medium text-sm">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent workouts */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="flex justify-between items-center mb-3">
            <h2 className="font-semibold text-gray-900">Recent Workouts</h2>
            <button onClick={() => navigate('/history')} className="text-blue-600 text-sm min-h-[44px] px-2">
              See all
            </button>
          </div>
          {isLoading ? (
            <Spinner className="py-4" />
          ) : recentWorkouts && recentWorkouts.length > 0 ? (
            <div className="space-y-2">
              {recentWorkouts.map(w => (
                <div
                  key={w.id}
                  className="flex items-center py-2 border-b border-gray-100 last:border-0 min-h-[44px]"
                >
                  <button
                    onClick={() => navigate(`/workout/${w.id}/detail`)}
                    className="flex-1 text-left min-w-0"
                  >
                    <p className="font-medium text-sm truncate">{w.name}</p>
                    <p className="text-xs text-gray-500">{format(new Date(w.startedAt), 'MMM d, yyyy')}</p>
                  </button>
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    {w.durationMinutes && (
                      <span className="text-xs text-gray-400">{w.durationMinutes}m</span>
                    )}
                    <button
                      onClick={() => duplicateWorkout.mutate(w.id)}
                      disabled={duplicateWorkout.isPending}
                      title="Duplicate this workout"
                      className="text-blue-500 hover:text-blue-700 p-1.5 rounded-lg hover:bg-blue-50 transition-colors disabled:opacity-40 min-h-[36px] min-w-[36px] flex items-center justify-center"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 text-sm text-center py-4">No workouts yet. Start one above!</p>
          )}
        </div>
      </div>

      {/* Quick start modal */}
      <Modal isOpen={showStartModal} onClose={() => setShowStartModal(false)} title="Quick Start Workout">
        <form onSubmit={handleQuickStart} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Workout Name</label>
            <input
              type="text"
              value={quickName}
              onChange={e => setQuickName(e.target.value)}
              placeholder={`Workout ${format(new Date(), 'MMM d')}`}
              className="w-full border border-gray-300 rounded-lg px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={createWorkout.isPending}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold disabled:opacity-50"
          >
            {createWorkout.isPending ? 'Starting...' : 'Start Workout'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
