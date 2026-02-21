import { Router, Response } from 'express';
import { z } from 'zod';
import { db } from '../db/index';
import { sqlite } from '../db/index';
import { workoutTemplates, templateExercises, templateSets, programs } from '../db/schema';
import { eq, and } from 'drizzle-orm';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

function getTemplateWithDetails(templateId: number) {
  const template = db.select().from(workoutTemplates).where(eq(workoutTemplates.id, templateId)).get();
  if (!template) return null;
  const exercises = db.select().from(templateExercises)
    .where(eq(templateExercises.workoutTemplateId, templateId))
    .all();
  const exercisesWithSets = exercises.map(e => {
    const sets = db.select().from(templateSets)
      .where(eq(templateSets.templateExerciseId, e.id))
      .all();
    return { ...e, sets };
  });
  return { ...template, exercises: exercisesWithSets };
}

// GET /api/templates/:id
router.get('/:id', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const template = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, id), eq(workoutTemplates.userId, req.userId!)))
    .get();
  if (!template) { res.status(404).json({ error: 'Template not found' }); return; }

  res.json(getTemplateWithDetails(id));
});

// PATCH /api/templates/:id
router.patch('/:id', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const schema = z.object({
    name: z.string().min(1).max(200).optional(),
    weekLabel: z.string().nullable().optional(),
    sortOrder: z.number().int().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const existing = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, id), eq(workoutTemplates.userId, req.userId!)))
    .get();
  if (!existing) { res.status(404).json({ error: 'Template not found' }); return; }

  db.update(workoutTemplates).set(parse.data).where(eq(workoutTemplates.id, id)).run();
  res.json(getTemplateWithDetails(id));
});

// DELETE /api/templates/:id
router.delete('/:id', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const existing = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, id), eq(workoutTemplates.userId, req.userId!)))
    .get();
  if (!existing) { res.status(404).json({ error: 'Template not found' }); return; }

  db.delete(workoutTemplates).where(eq(workoutTemplates.id, id)).run();
  res.status(204).send();
});

// POST /api/templates/:id/duplicate
router.post('/:id/duplicate', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const existing = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, id), eq(workoutTemplates.userId, req.userId!)))
    .get();
  if (!existing) { res.status(404).json({ error: 'Template not found' }); return; }

  const duplicateTemplate = sqlite.transaction(() => {
    const newTemplate = db.insert(workoutTemplates).values({
      programId: existing.programId,
      userId: req.userId!,
      name: `${existing.name} (Copy)`,
      weekLabel: existing.weekLabel,
      sortOrder: existing.sortOrder + 1,
    }).returning().get();

    const exercises = db.select().from(templateExercises)
      .where(eq(templateExercises.workoutTemplateId, id))
      .all();

    for (const exercise of exercises) {
      const newExercise = db.insert(templateExercises).values({
        workoutTemplateId: newTemplate.id,
        exerciseName: exercise.exerciseName,
        sortOrder: exercise.sortOrder,
      }).returning().get();

      const sets = db.select().from(templateSets)
        .where(eq(templateSets.templateExerciseId, exercise.id))
        .all();

      for (const set of sets) {
        db.insert(templateSets).values({
          templateExerciseId: newExercise.id,
          setNumber: set.setNumber,
          targetReps: set.targetReps,
          targetWeight: set.targetWeight,
          targetRpe: set.targetRpe,
        }).run();
      }
    }

    return newTemplate.id;
  });

  const newId = duplicateTemplate();
  res.status(201).json(getTemplateWithDetails(newId));
});

// POST /api/templates (create within a program)
router.post('/', (req: AuthenticatedRequest, res: Response): void => {
  const schema = z.object({
    programId: z.number().int(),
    name: z.string().min(1).max(200),
    weekLabel: z.string().optional(),
    sortOrder: z.number().int().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  // Verify program belongs to user
  const program = db.select().from(programs)
    .where(and(eq(programs.id, parse.data.programId), eq(programs.userId, req.userId!)))
    .get();
  if (!program) { res.status(404).json({ error: 'Program not found' }); return; }

  const template = db.insert(workoutTemplates).values({
    programId: parse.data.programId,
    userId: req.userId!,
    name: parse.data.name,
    weekLabel: parse.data.weekLabel,
    sortOrder: parse.data.sortOrder ?? 0,
  }).returning().get();

  res.status(201).json({ ...template, exercises: [] });
});

// POST /api/templates/:id/exercises
router.post('/:id/exercises', (req: AuthenticatedRequest, res: Response): void => {
  const templateId = parseInt(req.params.id);
  const schema = z.object({
    exerciseName: z.string().min(1).max(200),
    sortOrder: z.number().int().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const template = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, req.userId!)))
    .get();
  if (!template) { res.status(404).json({ error: 'Template not found' }); return; }

  const exercise = db.insert(templateExercises).values({
    workoutTemplateId: templateId,
    exerciseName: parse.data.exerciseName,
    sortOrder: parse.data.sortOrder ?? 0,
  }).returning().get();

  res.status(201).json({ ...exercise, sets: [] });
});

// PATCH /api/templates/:id/exercises/:exerciseId
router.patch('/:id/exercises/:exerciseId', (req: AuthenticatedRequest, res: Response): void => {
  const templateId = parseInt(req.params.id);
  const exerciseId = parseInt(req.params.exerciseId);
  const schema = z.object({
    exerciseName: z.string().min(1).max(200).optional(),
    sortOrder: z.number().int().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  // Verify ownership via template
  const template = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, req.userId!)))
    .get();
  if (!template) { res.status(404).json({ error: 'Template not found' }); return; }

  const updated = db.update(templateExercises)
    .set(parse.data)
    .where(and(eq(templateExercises.id, exerciseId), eq(templateExercises.workoutTemplateId, templateId)))
    .returning()
    .get();
  if (!updated) { res.status(404).json({ error: 'Exercise not found' }); return; }

  const sets = db.select().from(templateSets).where(eq(templateSets.templateExerciseId, exerciseId)).all();
  res.json({ ...updated, sets });
});

// DELETE /api/templates/:id/exercises/:exerciseId
router.delete('/:id/exercises/:exerciseId', (req: AuthenticatedRequest, res: Response): void => {
  const templateId = parseInt(req.params.id);
  const exerciseId = parseInt(req.params.exerciseId);

  const template = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, req.userId!)))
    .get();
  if (!template) { res.status(404).json({ error: 'Template not found' }); return; }

  db.delete(templateExercises)
    .where(and(eq(templateExercises.id, exerciseId), eq(templateExercises.workoutTemplateId, templateId)))
    .run();
  res.status(204).send();
});

// POST /api/templates/:id/exercises/:exerciseId/sets
router.post('/:id/exercises/:exerciseId/sets', (req: AuthenticatedRequest, res: Response): void => {
  const templateId = parseInt(req.params.id);
  const exerciseId = parseInt(req.params.exerciseId);
  const schema = z.object({
    setNumber: z.number().int(),
    targetReps: z.number().int().nullable().optional(),
    targetWeight: z.number().nullable().optional(),
    targetRpe: z.number().nullable().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const template = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, req.userId!)))
    .get();
  if (!template) { res.status(404).json({ error: 'Template not found' }); return; }

  const set = db.insert(templateSets).values({
    templateExerciseId: exerciseId,
    ...parse.data,
  }).returning().get();
  res.status(201).json(set);
});

// PATCH /api/templates/:id/exercises/:exerciseId/sets/:setId
router.patch('/:id/exercises/:exerciseId/sets/:setId', (req: AuthenticatedRequest, res: Response): void => {
  const templateId = parseInt(req.params.id);
  const exerciseId = parseInt(req.params.exerciseId);
  const setId = parseInt(req.params.setId);
  const schema = z.object({
    setNumber: z.number().int().optional(),
    targetReps: z.number().int().nullable().optional(),
    targetWeight: z.number().nullable().optional(),
    targetRpe: z.number().nullable().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const template = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, req.userId!)))
    .get();
  if (!template) { res.status(404).json({ error: 'Template not found' }); return; }

  const updated = db.update(templateSets)
    .set(parse.data)
    .where(and(eq(templateSets.id, setId), eq(templateSets.templateExerciseId, exerciseId)))
    .returning()
    .get();
  if (!updated) { res.status(404).json({ error: 'Set not found' }); return; }
  res.json(updated);
});

// DELETE /api/templates/:id/exercises/:exerciseId/sets/:setId
router.delete('/:id/exercises/:exerciseId/sets/:setId', (req: AuthenticatedRequest, res: Response): void => {
  const templateId = parseInt(req.params.id);
  const exerciseId = parseInt(req.params.exerciseId);
  const setId = parseInt(req.params.setId);

  const template = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, req.userId!)))
    .get();
  if (!template) { res.status(404).json({ error: 'Template not found' }); return; }

  db.delete(templateSets)
    .where(and(eq(templateSets.id, setId), eq(templateSets.templateExerciseId, exerciseId)))
    .run();
  res.status(204).send();
});

export default router;
