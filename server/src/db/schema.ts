import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  username: text('username').notNull(),
  passwordHash: text('password_hash').notNull(),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
});

export const userPreferences = sqliteTable('user_preferences', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  weightUnit: text('weight_unit', { enum: ['lbs', 'kg'] }).notNull().default('lbs'),
  theme: text('theme', { enum: ['light', 'dark', 'system'] }).notNull().default('system'),
});

export const programs = sqliteTable('programs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
});

export const workoutTemplates = sqliteTable('workout_templates', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  programId: integer('program_id').notNull().references(() => programs.id, { onDelete: 'cascade' }),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  weekLabel: text('week_label'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
});

export const templateExercises = sqliteTable('template_exercises', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  workoutTemplateId: integer('workout_template_id').notNull().references(() => workoutTemplates.id, { onDelete: 'cascade' }),
  exerciseName: text('exercise_name').notNull(),
  exerciseType: text('exercise_type', { enum: ['strength', 'cardio'] }).notNull().default('strength'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const templateSets = sqliteTable('template_sets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  templateExerciseId: integer('template_exercise_id').notNull().references(() => templateExercises.id, { onDelete: 'cascade' }),
  setNumber: integer('set_number').notNull(),
  targetReps: integer('target_reps'),
  targetWeight: real('target_weight'),
  targetRpe: real('target_rpe'),
});

export const workoutLogs = sqliteTable('workout_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  templateId: integer('template_id').references(() => workoutTemplates.id, { onDelete: 'set null' }),
  sourceWorkoutId: integer('source_workout_id'),
  name: text('name').notNull(),
  startedAt: text('started_at').notNull(),
  finishedAt: text('finished_at'),
  durationMinutes: integer('duration_minutes'),
  notes: text('notes'),
  weightUnit: text('weight_unit', { enum: ['lbs', 'kg'] }).notNull().default('lbs'),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (table) => ({
  userStartedAtIdx: index('workout_logs_user_started_at_idx').on(table.userId, table.startedAt),
  templateIdIdx: index('workout_logs_template_id_idx').on(table.templateId),
}));

export const logExercises = sqliteTable('log_exercises', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  workoutLogId: integer('workout_log_id').notNull().references(() => workoutLogs.id, { onDelete: 'cascade' }),
  exerciseName: text('exercise_name').notNull(),
  exerciseType: text('exercise_type', { enum: ['strength', 'cardio'] }).notNull().default('strength'),
  notes: text('notes'),
  sortOrder: integer('sort_order').notNull().default(0),
}, (table) => ({
  exerciseNameIdx: index('log_exercises_exercise_name_idx').on(table.exerciseName),
}));

export const logSets = sqliteTable('log_sets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  logExerciseId: integer('log_exercise_id').notNull().references(() => logExercises.id, { onDelete: 'cascade' }),
  setNumber: integer('set_number').notNull(),
  // Strength fields
  reps: integer('reps'),
  weight: real('weight'),
  // Cardio fields
  durationSeconds: integer('duration_seconds'),
  distance: real('distance'),
  distanceUnit: text('distance_unit', { enum: ['km', 'mi'] }).default('km'),
  // Shared
  rpe: real('rpe'),
  notes: text('notes'),
  skipped: integer('skipped', { mode: 'boolean' }).notNull().default(false),
  hitFailure: integer('hit_failure', { mode: 'boolean' }).notNull().default(false),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type UserPreferences = typeof userPreferences.$inferSelect;
export type Program = typeof programs.$inferSelect;
export type NewProgram = typeof programs.$inferInsert;
export type WorkoutTemplate = typeof workoutTemplates.$inferSelect;
export type NewWorkoutTemplate = typeof workoutTemplates.$inferInsert;
export type TemplateExercise = typeof templateExercises.$inferSelect;
export type TemplateSet = typeof templateSets.$inferSelect;
export type WorkoutLog = typeof workoutLogs.$inferSelect;
export type NewWorkoutLog = typeof workoutLogs.$inferInsert;
export type LogExercise = typeof logExercises.$inferSelect;
export type LogSet = typeof logSets.$inferSelect;
