import api from './axios';

export interface LogSet {
  id: number;
  logExerciseId: number;
  setNumber: number;
  reps: number | null;
  weight: number | null;
  durationSeconds: number | null;
  distance: number | null;
  distanceUnit: 'km' | 'mi' | null;
  rpe: number | null;
  notes: string | null;
  skipped: boolean;
  hitFailure: boolean;
}

export interface LogExercise {
  id: number;
  workoutLogId: number;
  exerciseName: string;
  exerciseType: 'strength' | 'cardio';
  notes: string | null;
  sortOrder: number;
  sets: LogSet[];
}

export interface WorkoutLog {
  id: number;
  userId: number;
  templateId: number | null;
  sourceWorkoutId: number | null;
  name: string;
  startedAt: string;
  finishedAt: string | null;
  durationMinutes: number | null;
  notes: string | null;
  weightUnit: 'lbs' | 'kg';
  createdAt: string;
  exercises: LogExercise[];
  previousSession?: WorkoutLog | null;
}

export const workoutsApi = {
  list: (params?: { from?: string; to?: string; page?: number; limit?: number }) =>
    api.get<WorkoutLog[]>('/workouts', { params }).then(r => r.data),

  get: (id: number) => api.get<WorkoutLog>(`/workouts/${id}`).then(r => r.data),

  create: (data: { name: string; templateId?: number; startedAt?: string; notes?: string; weightUnit?: 'lbs' | 'kg' }) =>
    api.post<WorkoutLog>('/workouts', data).then(r => r.data),

  update: (id: number, data: { name?: string; finishedAt?: string | null; durationMinutes?: number | null; notes?: string | null; weightUnit?: 'lbs' | 'kg' }) =>
    api.patch<WorkoutLog>(`/workouts/${id}`, data).then(r => r.data),

  delete: (id: number) => api.delete(`/workouts/${id}`),

  addExercise: (logId: number, data: { exerciseName: string; exerciseType?: 'strength' | 'cardio'; notes?: string; sortOrder?: number }) =>
    api.post<LogExercise>(`/workouts/${logId}/exercises`, data).then(r => r.data),

  updateExercise: (logId: number, exerciseId: number, data: { exerciseName?: string; exerciseType?: 'strength' | 'cardio'; notes?: string | null; sortOrder?: number }) =>
    api.patch<LogExercise>(`/workouts/${logId}/exercises/${exerciseId}`, data).then(r => r.data),

  deleteExercise: (logId: number, exerciseId: number) =>
    api.delete(`/workouts/${logId}/exercises/${exerciseId}`),

  addSet: (logId: number, exerciseId: number, data: { setNumber: number }) =>
    api.post<LogSet>(`/workouts/${logId}/exercises/${exerciseId}/sets`, data).then(r => r.data),

  updateSet: (logId: number, exerciseId: number, setId: number, data: Partial<Omit<LogSet, 'id' | 'logExerciseId'>>) =>
    api.patch<LogSet>(`/workouts/${logId}/exercises/${exerciseId}/sets/${setId}`, data).then(r => r.data),

  deleteSet: (logId: number, exerciseId: number, setId: number) =>
    api.delete(`/workouts/${logId}/exercises/${exerciseId}/sets/${setId}`),

  duplicate: (id: number) =>
    api.post<WorkoutLog>(`/workouts/${id}/duplicate`).then(r => r.data),
};
