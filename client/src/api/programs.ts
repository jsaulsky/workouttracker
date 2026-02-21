import api from './axios';

export interface TemplateSet {
  id: number;
  templateExerciseId: number;
  setNumber: number;
  targetReps: number | null;
  targetWeight: number | null;
  targetRpe: number | null;
}

export interface TemplateExercise {
  id: number;
  workoutTemplateId: number;
  exerciseName: string;
  sortOrder: number;
  sets: TemplateSet[];
}

export interface WorkoutTemplate {
  id: number;
  programId: number;
  userId: number;
  name: string;
  weekLabel: string | null;
  sortOrder: number;
  createdAt: string;
  exercises: TemplateExercise[];
}

export interface Program {
  id: number;
  userId: number;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  templates?: WorkoutTemplate[];
}

export const programsApi = {
  list: () => api.get<Program[]>('/programs').then(r => r.data),
  get: (id: number) => api.get<Program>(`/programs/${id}`).then(r => r.data),
  create: (data: { name: string; description?: string }) =>
    api.post<Program>('/programs', data).then(r => r.data),
  update: (id: number, data: { name?: string; description?: string; isActive?: boolean }) =>
    api.patch<Program>(`/programs/${id}`, data).then(r => r.data),
  delete: (id: number) => api.delete(`/programs/${id}`),
  duplicate: (id: number) => api.post<Program>(`/programs/${id}/duplicate`).then(r => r.data),
  generateSchedule: (id: number, data: { weeks: number; daysPerWeek: number }) =>
    api.post<WorkoutTemplate[]>(`/programs/${id}/generate-schedule`, data).then(r => r.data),
  duplicateWeek: (id: number, data: { sourceWeekLabel: string; targetWeekLabel: string }) =>
    api.post<WorkoutTemplate[]>(`/programs/${id}/duplicate-week`, data).then(r => r.data),
};

export const templatesApi = {
  get: (id: number) => api.get<WorkoutTemplate>(`/templates/${id}`).then(r => r.data),
  create: (data: { programId: number; name: string; weekLabel?: string; sortOrder?: number }) =>
    api.post<WorkoutTemplate>('/templates', data).then(r => r.data),
  update: (id: number, data: { name?: string; weekLabel?: string | null; sortOrder?: number }) =>
    api.patch<WorkoutTemplate>(`/templates/${id}`, data).then(r => r.data),
  delete: (id: number) => api.delete(`/templates/${id}`),
  duplicate: (id: number) => api.post<WorkoutTemplate>(`/templates/${id}/duplicate`).then(r => r.data),

  addExercise: (templateId: number, data: { exerciseName: string; sortOrder?: number }) =>
    api.post<TemplateExercise>(`/templates/${templateId}/exercises`, data).then(r => r.data),
  updateExercise: (templateId: number, exerciseId: number, data: { exerciseName?: string; sortOrder?: number }) =>
    api.patch<TemplateExercise>(`/templates/${templateId}/exercises/${exerciseId}`, data).then(r => r.data),
  deleteExercise: (templateId: number, exerciseId: number) =>
    api.delete(`/templates/${templateId}/exercises/${exerciseId}`),

  addSet: (templateId: number, exerciseId: number, data: { setNumber: number; targetReps?: number | null; targetWeight?: number | null; targetRpe?: number | null }) =>
    api.post<TemplateSet>(`/templates/${templateId}/exercises/${exerciseId}/sets`, data).then(r => r.data),
  updateSet: (templateId: number, exerciseId: number, setId: number, data: Partial<TemplateSet>) =>
    api.patch<TemplateSet>(`/templates/${templateId}/exercises/${exerciseId}/sets/${setId}`, data).then(r => r.data),
  deleteSet: (templateId: number, exerciseId: number, setId: number) =>
    api.delete(`/templates/${templateId}/exercises/${exerciseId}/sets/${setId}`),
};
