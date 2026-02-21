import api from './axios';

export interface RpeDataPoint {
  date: string;
  avg_rpe: number;
  max_rpe: number;
}

export interface VolumeDataPoint {
  date: string;
  total_volume: number;
}

export interface WeightByRepsDataPoint {
  reps: number;
  max_weight: number;
  date: string;
}

export interface CalendarDay {
  date: string;
  workoutCount: number;
  workoutIds: number[];
}

export const progressApi = {
  exercises: () => api.get<string[]>('/progress/exercises').then(r => r.data),

  rpe: (params: { exercise: string; from?: string; to?: string }) =>
    api.get<RpeDataPoint[]>('/progress/rpe', { params }).then(r => r.data),

  volume: (params: { exercise: string; from?: string; to?: string }) =>
    api.get<VolumeDataPoint[]>('/progress/volume', { params }).then(r => r.data),

  weightByReps: (params: { exercise: string; from?: string; to?: string }) =>
    api.get<WeightByRepsDataPoint[]>('/progress/weight-by-reps', { params }).then(r => r.data),

  calendar: (params: { year: number; month: number }) =>
    api.get<CalendarDay[]>('/progress/calendar', { params }).then(r => r.data),
};
