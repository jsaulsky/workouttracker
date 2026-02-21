import { Router, Response } from 'express';
import { z } from 'zod';
import { db, sqlite } from '../db/index';
import {
  workoutLogs, logExercises, logSets,
  workoutTemplates, templateExercises, templateSets,
} from '../db/schema';
import { eq, and, desc, gte, lte } from 'drizzle-orm';
import { userPreferences } from '../db/schema';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

function getFullLog(logId: number) {
  const log = db.select().from(workoutLogs).where(eq(workoutLogs.id, logId)).get();
  if (!log) return null;
  const exercises = db.select().from(logExercises)
    .where(eq(logExercises.workoutLogId, logId))
    .all();
  const exercisesWithSets = exercises.map(e => {
    const sets = db.select().from(logSets)
      .where(eq(logSets.logExerciseId, e.id))
      .all();
    return { ...e, sets };
  });
  return { ...log, exercises: exercisesWithSets };
}

// GET /api/workouts
router.get('/', (req: AuthenticatedRequest, res: Response): void => {
  const { from, to, page = '1', limit = '20' } = req.query as Record<string, string>;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  const conditions: ReturnType<typeof eq>[] = [eq(workoutLogs.userId, req.userId!)];
  if (from) conditions.push(gte(workoutLogs.startedAt, from));
  if (to) conditions.push(lte(workoutLogs.startedAt, to));

  const logs = db.select().from(workoutLogs)
    .where(and(...conditions))
    .orderBy(desc(workoutLogs.startedAt))
    .limit(parseInt(limit))
    .offset(offset)
    .all();

  res.json(logs);
});

// POST /api/workouts
router.post('/', (req: AuthenticatedRequest, res: Response): void => {
  const schema = z.object({
    name: z.string().min(1).max(200),
    templateId: z.number().int().optional(),
    startedAt: z.string().optional(),
    notes: z.string().optional(),
    weightUnit: z.enum(['lbs', 'kg']).optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const { name, templateId, startedAt, notes, weightUnit } = parse.data;
  const startTime = startedAt ?? new Date().toISOString();

  // Inherit unit from user prefs if not specified
  const prefs = db.select().from(userPreferences).where(eq(userPreferences.userId, req.userId!)).get();
  const unit = weightUnit ?? prefs?.weightUnit ?? 'lbs';

  if (templateId) {
    // Verify template belongs to user
    const template = db.select().from(workoutTemplates)
      .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, req.userId!)))
      .get();
    if (!template) { res.status(404).json({ error: 'Template not found' }); return; }

    // Start from template in single transaction
    const createFromTemplate = sqlite.transaction(() => {
      const log = db.insert(workoutLogs).values({
        userId: req.userId!,
        templateId,
        name,
        startedAt: startTime,
        notes,
        weightUnit: unit,
      }).returning().get();

      const exercises = db.select().from(templateExercises)
        .where(eq(templateExercises.workoutTemplateId, templateId))
        .all();

      for (const exercise of exercises) {
        const logExercise = db.insert(logExercises).values({
          workoutLogId: log.id,
          exerciseName: exercise.exerciseName,
          exerciseType: exercise.exerciseType,
          sortOrder: exercise.sortOrder,
        }).returning().get();

        const sets = db.select().from(templateSets)
          .where(eq(templateSets.templateExerciseId, exercise.id))
          .all();

        for (const set of sets) {
          db.insert(logSets).values({
            logExerciseId: logExercise.id,
            setNumber: set.setNumber,
            reps: null,
            weight: null,
            rpe: null,
          }).run();
        }
      }

      return log.id;
    });

    const logId = createFromTemplate();
    res.status(201).json(getFullLog(logId));
  } else {
    // Free-form workout
    const log = db.insert(workoutLogs).values({
      userId: req.userId!,
      name,
      startedAt: startTime,
      notes,
      weightUnit: unit,
    }).returning().get();
    res.status(201).json(getFullLog(log.id));
  }
});

// GET /api/workouts/:id
router.get('/:id', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const log = db.select().from(workoutLogs)
    .where(and(eq(workoutLogs.id, id), eq(workoutLogs.userId, req.userId!)))
    .get();
  if (!log) { res.status(404).json({ error: 'Workout not found' }); return; }

  const fullLog = getFullLog(id);

  // Fetch previous session: prefer templateId lookup, fall back to sourceWorkoutId
  let previousSession = null;
  if (log.templateId) {
    const prev = sqlite.prepare(`
      SELECT * FROM workout_logs
      WHERE user_id = ? AND template_id = ? AND id != ? AND finished_at IS NOT NULL
      ORDER BY started_at DESC
      LIMIT 1
    `).get(req.userId, log.templateId, id) as any;

    if (prev) {
      previousSession = getFullLog(prev.id);
    }
  }

  if (!previousSession && log.sourceWorkoutId) {
    previousSession = getFullLog(log.sourceWorkoutId);
  }

  res.json({ ...fullLog, previousSession });
});

// PATCH /api/workouts/:id
router.patch('/:id', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const schema = z.object({
    name: z.string().min(1).max(200).optional(),
    finishedAt: z.string().nullable().optional(),
    durationMinutes: z.number().int().nullable().optional(),
    notes: z.string().nullable().optional(),
    weightUnit: z.enum(['lbs', 'kg']).optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const existing = db.select().from(workoutLogs)
    .where(and(eq(workoutLogs.id, id), eq(workoutLogs.userId, req.userId!)))
    .get();
  if (!existing) { res.status(404).json({ error: 'Workout not found' }); return; }

  db.update(workoutLogs).set(parse.data).where(eq(workoutLogs.id, id)).run();
  res.json(getFullLog(id));
});

// POST /api/workouts/:id/duplicate
router.post('/:id/duplicate', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const source = db.select().from(workoutLogs)
    .where(and(eq(workoutLogs.id, id), eq(workoutLogs.userId, req.userId!)))
    .get();
  if (!source) { res.status(404).json({ error: 'Workout not found' }); return; }

  const dodup = sqlite.transaction(() => {
    const newLog = db.insert(workoutLogs).values({
      userId: req.userId!,
      name: source.name,
      startedAt: new Date().toISOString(),
      weightUnit: source.weightUnit,
      sourceWorkoutId: source.id,
    }).returning().get();

    const exercises = db.select().from(logExercises)
      .where(eq(logExercises.workoutLogId, id))
      .all();

    for (const exercise of exercises) {
      const newExercise = db.insert(logExercises).values({
        workoutLogId: newLog.id,
        exerciseName: exercise.exerciseName,
        exerciseType: exercise.exerciseType,
        notes: null,
        sortOrder: exercise.sortOrder,
      }).returning().get();

      const sets = db.select().from(logSets)
        .where(eq(logSets.logExerciseId, exercise.id))
        .all();

      for (const set of sets) {
        db.insert(logSets).values({
          logExerciseId: newExercise.id,
          setNumber: set.setNumber,
        }).run();
      }
    }

    return newLog.id;
  });

  const newId = dodup();
  const newWorkout = getFullLog(newId);
  const sourceWorkout = getFullLog(id);
  res.status(201).json({ ...newWorkout, previousSession: sourceWorkout });
});

// DELETE /api/workouts/:id
router.delete('/:id', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const existing = db.select().from(workoutLogs)
    .where(and(eq(workoutLogs.id, id), eq(workoutLogs.userId, req.userId!)))
    .get();
  if (!existing) { res.status(404).json({ error: 'Workout not found' }); return; }

  db.delete(workoutLogs).where(eq(workoutLogs.id, id)).run();
  res.status(204).send();
});

// POST /api/workouts/:id/exercises
router.post('/:id/exercises', (req: AuthenticatedRequest, res: Response): void => {
  const logId = parseInt(req.params.id);
  const schema = z.object({
    exerciseName: z.string().min(1).max(200),
    exerciseType: z.enum(['strength', 'cardio']).optional(),
    notes: z.string().nullable().optional(),
    sortOrder: z.number().int().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const log = db.select().from(workoutLogs)
    .where(and(eq(workoutLogs.id, logId), eq(workoutLogs.userId, req.userId!)))
    .get();
  if (!log) { res.status(404).json({ error: 'Workout not found' }); return; }

  const exercise = db.insert(logExercises).values({
    workoutLogId: logId,
    exerciseName: parse.data.exerciseName,
    exerciseType: parse.data.exerciseType ?? 'strength',
    notes: parse.data.notes ?? null,
    sortOrder: parse.data.sortOrder ?? 0,
  }).returning().get();
  res.status(201).json({ ...exercise, sets: [] });
});

// PATCH /api/workouts/:id/exercises/:exerciseId
router.patch('/:id/exercises/:exerciseId', (req: AuthenticatedRequest, res: Response): void => {
  const logId = parseInt(req.params.id);
  const exerciseId = parseInt(req.params.exerciseId);
  const schema = z.object({
    exerciseName: z.string().min(1).max(200).optional(),
    exerciseType: z.enum(['strength', 'cardio']).optional(),
    notes: z.string().nullable().optional(),
    sortOrder: z.number().int().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const log = db.select().from(workoutLogs)
    .where(and(eq(workoutLogs.id, logId), eq(workoutLogs.userId, req.userId!)))
    .get();
  if (!log) { res.status(404).json({ error: 'Workout not found' }); return; }

  const updated = db.update(logExercises)
    .set(parse.data)
    .where(and(eq(logExercises.id, exerciseId), eq(logExercises.workoutLogId, logId)))
    .returning()
    .get();
  if (!updated) { res.status(404).json({ error: 'Exercise not found' }); return; }
  const sets = db.select().from(logSets).where(eq(logSets.logExerciseId, exerciseId)).all();
  res.json({ ...updated, sets });
});

// DELETE /api/workouts/:id/exercises/:exerciseId
router.delete('/:id/exercises/:exerciseId', (req: AuthenticatedRequest, res: Response): void => {
  const logId = parseInt(req.params.id);
  const exerciseId = parseInt(req.params.exerciseId);
  const log = db.select().from(workoutLogs)
    .where(and(eq(workoutLogs.id, logId), eq(workoutLogs.userId, req.userId!)))
    .get();
  if (!log) { res.status(404).json({ error: 'Workout not found' }); return; }

  db.delete(logExercises)
    .where(and(eq(logExercises.id, exerciseId), eq(logExercises.workoutLogId, logId)))
    .run();
  res.status(204).send();
});

// POST /api/workouts/:id/exercises/:exerciseId/sets
router.post('/:id/exercises/:exerciseId/sets', (req: AuthenticatedRequest, res: Response): void => {
  const logId = parseInt(req.params.id);
  const exerciseId = parseInt(req.params.exerciseId);
  const schema = z.object({
    setNumber: z.number().int(),
    reps: z.number().int().nullable().optional(),
    weight: z.number().nullable().optional(),
    durationSeconds: z.number().int().nullable().optional(),
    distance: z.number().nullable().optional(),
    distanceUnit: z.enum(['km', 'mi']).optional(),
    rpe: z.number().nullable().optional(),
    notes: z.string().nullable().optional(),
    skipped: z.boolean().optional(),
    hitFailure: z.boolean().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const log = db.select().from(workoutLogs)
    .where(and(eq(workoutLogs.id, logId), eq(workoutLogs.userId, req.userId!)))
    .get();
  if (!log) { res.status(404).json({ error: 'Workout not found' }); return; }

  const set = db.insert(logSets).values({
    logExerciseId: exerciseId,
    ...parse.data,
  }).returning().get();
  res.status(201).json(set);
});

// PATCH /api/workouts/:id/exercises/:exerciseId/sets/:setId
router.patch('/:id/exercises/:exerciseId/sets/:setId', (req: AuthenticatedRequest, res: Response): void => {
  const logId = parseInt(req.params.id);
  const exerciseId = parseInt(req.params.exerciseId);
  const setId = parseInt(req.params.setId);
  const schema = z.object({
    setNumber: z.number().int().optional(),
    reps: z.number().int().nullable().optional(),
    weight: z.number().nullable().optional(),
    durationSeconds: z.number().int().nullable().optional(),
    distance: z.number().nullable().optional(),
    distanceUnit: z.enum(['km', 'mi']).optional(),
    rpe: z.number().nullable().optional(),
    notes: z.string().nullable().optional(),
    skipped: z.boolean().optional(),
    hitFailure: z.boolean().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const log = db.select().from(workoutLogs)
    .where(and(eq(workoutLogs.id, logId), eq(workoutLogs.userId, req.userId!)))
    .get();
  if (!log) { res.status(404).json({ error: 'Workout not found' }); return; }

  const updated = db.update(logSets)
    .set(parse.data)
    .where(and(eq(logSets.id, setId), eq(logSets.logExerciseId, exerciseId)))
    .returning()
    .get();
  if (!updated) { res.status(404).json({ error: 'Set not found' }); return; }
  res.json(updated);
});

// DELETE /api/workouts/:id/exercises/:exerciseId/sets/:setId
router.delete('/:id/exercises/:exerciseId/sets/:setId', (req: AuthenticatedRequest, res: Response): void => {
  const logId = parseInt(req.params.id);
  const exerciseId = parseInt(req.params.exerciseId);
  const setId = parseInt(req.params.setId);

  const log = db.select().from(workoutLogs)
    .where(and(eq(workoutLogs.id, logId), eq(workoutLogs.userId, req.userId!)))
    .get();
  if (!log) { res.status(404).json({ error: 'Workout not found' }); return; }

  db.delete(logSets)
    .where(and(eq(logSets.id, setId), eq(logSets.logExerciseId, exerciseId)))
    .run();
  res.status(204).send();
});

export default router;
