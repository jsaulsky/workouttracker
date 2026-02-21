import { create } from 'zustand';

interface ActiveWorkout {
  id: number;
  name: string;
  startedAt: string;
  elapsedSeconds: number;
}

interface WorkoutState {
  activeWorkout: ActiveWorkout | null;
  setActiveWorkout: (w: ActiveWorkout | null) => void;
  updateElapsed: (seconds: number) => void;
}

export const useWorkoutStore = create<WorkoutState>((set) => ({
  activeWorkout: null,
  setActiveWorkout: (activeWorkout) => set({ activeWorkout }),
  updateElapsed: (seconds) =>
    set((state) =>
      state.activeWorkout
        ? { activeWorkout: { ...state.activeWorkout, elapsedSeconds: seconds } }
        : {}
    ),
}));
