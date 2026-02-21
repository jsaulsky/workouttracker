import { Router, Response } from 'express';
import { z } from 'zod';
import { db } from '../db/index';
import { programs, workoutTemplates, templateExercises, templateSets } from '../db/schema';
import { eq, and } from 'drizzle-orm';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';
import { sqlite } from '../db/index';

const router = Router();
router.use(authenticateToken);

// GET /api/programs
router.get('/', (req: AuthenticatedRequest, res: Response): void => {
  const result = db.select().from(programs).where(eq(programs.userId, req.userId!)).all();
  res.json(result);
});

// POST /api/programs
router.post('/', (req: AuthenticatedRequest, res: Response): void => {
  const schema = z.object({
    name: z.string().min(1).max(200),
    description: z.string().optional(),
    isActive: z.boolean().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const program = db.insert(programs)
    .values({ userId: req.userId!, ...parse.data })
    .returning()
    .get();
  res.status(201).json(program);
});

// GET /api/programs/:id
router.get('/:id', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const program = db.select().from(programs)
    .where(and(eq(programs.id, id), eq(programs.userId, req.userId!)))
    .get();
  if (!program) { res.status(404).json({ error: 'Program not found' }); return; }

  const templates = db.select().from(workoutTemplates)
    .where(eq(workoutTemplates.programId, id))
    .all();

  const templatesWithExercises = templates.map(t => {
    const exercises = db.select().from(templateExercises)
      .where(eq(templateExercises.workoutTemplateId, t.id))
      .all();
    const exercisesWithSets = exercises.map(e => {
      const sets = db.select().from(templateSets)
        .where(eq(templateSets.templateExerciseId, e.id))
        .all();
      return { ...e, sets };
    });
    return { ...t, exercises: exercisesWithSets };
  });

  res.json({ ...program, templates: templatesWithExercises });
});

// PATCH /api/programs/:id
router.patch('/:id', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const schema = z.object({
    name: z.string().min(1).max(200).optional(),
    description: z.string().nullable().optional(),
    isActive: z.boolean().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const existing = db.select().from(programs)
    .where(and(eq(programs.id, id), eq(programs.userId, req.userId!)))
    .get();
  if (!existing) { res.status(404).json({ error: 'Program not found' }); return; }

  const updated = db.update(programs)
    .set({ ...parse.data, updatedAt: new Date().toISOString() })
    .where(eq(programs.id, id))
    .returning()
    .get();
  res.json(updated);
});

// DELETE /api/programs/:id
router.delete('/:id', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const existing = db.select().from(programs)
    .where(and(eq(programs.id, id), eq(programs.userId, req.userId!)))
    .get();
  if (!existing) { res.status(404).json({ error: 'Program not found' }); return; }

  db.delete(programs).where(eq(programs.id, id)).run();
  res.status(204).send();
});

// POST /api/programs/:id/generate-schedule — bulk create templates for weeks × days
router.post('/:id/generate-schedule', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const schema = z.object({
    weeks: z.number().int().min(1).max(52),
    daysPerWeek: z.number().int().min(1).max(7),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const existing = db.select().from(programs)
    .where(and(eq(programs.id, id), eq(programs.userId, req.userId!)))
    .get();
  if (!existing) { res.status(404).json({ error: 'Program not found' }); return; }

  const { weeks, daysPerWeek } = parse.data;
  const gen = sqlite.transaction(() => {
    const created = [];
    for (let week = 1; week <= weeks; week++) {
      for (let day = 1; day <= daysPerWeek; day++) {
        const t = db.insert(workoutTemplates).values({
          programId: id,
          userId: req.userId!,
          name: `Day ${day}`,
          weekLabel: `Week ${week}`,
          sortOrder: (week - 1) * daysPerWeek + (day - 1),
        }).returning().get();
        created.push(t);
      }
    }
    return created;
  });

  res.status(201).json(gen());
});

// POST /api/programs/:id/duplicate-week — copy all templates from one week to a new week
router.post('/:id/duplicate-week', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const schema = z.object({
    sourceWeekLabel: z.string().min(1),
    targetWeekLabel: z.string().min(1),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.errors }); return; }

  const existing = db.select().from(programs)
    .where(and(eq(programs.id, id), eq(programs.userId, req.userId!)))
    .get();
  if (!existing) { res.status(404).json({ error: 'Program not found' }); return; }

  const { sourceWeekLabel, targetWeekLabel } = parse.data;
  const sourceTemplates = db.select().from(workoutTemplates)
    .where(and(eq(workoutTemplates.programId, id), eq(workoutTemplates.weekLabel, sourceWeekLabel)))
    .all();

  if (sourceTemplates.length === 0) { res.status(404).json({ error: 'Source week not found' }); return; }

  const allTemplates = db.select().from(workoutTemplates).where(eq(workoutTemplates.programId, id)).all();
  const maxSort = allTemplates.reduce((m, t) => Math.max(m, t.sortOrder), -1);

  const dupWeek = sqlite.transaction(() => {
    const results = [];
    for (let i = 0; i < sourceTemplates.length; i++) {
      const src = sourceTemplates[i];
      const newT = db.insert(workoutTemplates).values({
        programId: id,
        userId: req.userId!,
        name: src.name,
        weekLabel: targetWeekLabel,
        sortOrder: maxSort + 1 + i,
      }).returning().get();

      const exercises = db.select().from(templateExercises)
        .where(eq(templateExercises.workoutTemplateId, src.id)).all();

      for (const ex of exercises) {
        const newEx = db.insert(templateExercises).values({
          workoutTemplateId: newT.id,
          exerciseName: ex.exerciseName,
          exerciseType: ex.exerciseType,
          sortOrder: ex.sortOrder,
        }).returning().get();

        const sets = db.select().from(templateSets)
          .where(eq(templateSets.templateExerciseId, ex.id)).all();

        for (const s of sets) {
          db.insert(templateSets).values({
            templateExerciseId: newEx.id,
            setNumber: s.setNumber,
            targetReps: s.targetReps,
            targetWeight: s.targetWeight,
            targetRpe: s.targetRpe,
          }).run();
        }
      }
      results.push(newT);
    }
    return results;
  });

  res.status(201).json(dupWeek());
});

// POST /api/programs/:id/duplicate — deep copy in single transaction
router.post('/:id/duplicate', (req: AuthenticatedRequest, res: Response): void => {
  const id = parseInt(req.params.id);
  const existing = db.select().from(programs)
    .where(and(eq(programs.id, id), eq(programs.userId, req.userId!)))
    .get();
  if (!existing) { res.status(404).json({ error: 'Program not found' }); return; }

  const duplicateProgram = sqlite.transaction(() => {
    // Insert new program
    const newProgram = db.insert(programs).values({
      userId: req.userId!,
      name: `${existing.name} (Copy)`,
      description: existing.description,
      isActive: false,
    }).returning().get();

    // Get all templates
    const templates = db.select().from(workoutTemplates)
      .where(eq(workoutTemplates.programId, id))
      .all();

    for (const template of templates) {
      const newTemplate = db.insert(workoutTemplates).values({
        programId: newProgram.id,
        userId: req.userId!,
        name: template.name,
        weekLabel: template.weekLabel,
        sortOrder: template.sortOrder,
      }).returning().get();

      const exercises = db.select().from(templateExercises)
        .where(eq(templateExercises.workoutTemplateId, template.id))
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
    }

    return newProgram;
  });

  const result = duplicateProgram();
  res.status(201).json(result);
});

export default router;
