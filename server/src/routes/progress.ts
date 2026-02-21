import { Router, Response } from 'express';
import { sqlite } from '../db/index';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// GET /api/progress/exercises — distinct exercise names for the user
router.get('/exercises', (req: AuthenticatedRequest, res: Response): void => {
  const rows = sqlite.prepare(`
    SELECT DISTINCT le.exercise_name
    FROM log_exercises le
    JOIN workout_logs wl ON wl.id = le.workout_log_id
    WHERE wl.user_id = ?
    ORDER BY le.exercise_name ASC
  `).all(req.userId) as Array<{ exercise_name: string }>;

  res.json(rows.map(r => r.exercise_name));
});

// GET /api/progress/rpe?exercise=&from=&to=
router.get('/rpe', (req: AuthenticatedRequest, res: Response): void => {
  const { exercise, from, to } = req.query as Record<string, string>;
  if (!exercise) { res.status(400).json({ error: 'exercise param required' }); return; }

  let query = `
    SELECT
      date(wl.started_at) as date,
      AVG(ls.rpe) as avg_rpe,
      MAX(ls.rpe) as max_rpe
    FROM log_sets ls
    JOIN log_exercises le ON le.id = ls.log_exercise_id
    JOIN workout_logs wl ON wl.id = le.workout_log_id
    WHERE wl.user_id = ?
      AND le.exercise_name = ?
      AND ls.rpe IS NOT NULL
      AND ls.skipped = 0
  `;
  const params: any[] = [req.userId, exercise];

  if (from) { query += ` AND wl.started_at >= ?`; params.push(from); }
  if (to) { query += ` AND wl.started_at <= ?`; params.push(to); }
  query += ` GROUP BY date(wl.started_at) ORDER BY date(wl.started_at) ASC`;

  const rows = sqlite.prepare(query).all(...params);
  res.json(rows);
});

// GET /api/progress/volume?exercise=&from=&to=
router.get('/volume', (req: AuthenticatedRequest, res: Response): void => {
  const { exercise, from, to } = req.query as Record<string, string>;
  if (!exercise) { res.status(400).json({ error: 'exercise param required' }); return; }

  let query = `
    SELECT
      date(wl.started_at) as date,
      SUM(ls.reps * ls.weight) as total_volume
    FROM log_sets ls
    JOIN log_exercises le ON le.id = ls.log_exercise_id
    JOIN workout_logs wl ON wl.id = le.workout_log_id
    WHERE wl.user_id = ?
      AND le.exercise_name = ?
      AND ls.reps IS NOT NULL
      AND ls.weight IS NOT NULL
      AND ls.skipped = 0
  `;
  const params: any[] = [req.userId, exercise];

  if (from) { query += ` AND wl.started_at >= ?`; params.push(from); }
  if (to) { query += ` AND wl.started_at <= ?`; params.push(to); }
  query += ` GROUP BY date(wl.started_at) ORDER BY date(wl.started_at) ASC`;

  const rows = sqlite.prepare(query).all(...params);
  res.json(rows);
});

// GET /api/progress/weight-by-reps?exercise=&from=&to=
router.get('/weight-by-reps', (req: AuthenticatedRequest, res: Response): void => {
  const { exercise, from, to } = req.query as Record<string, string>;
  if (!exercise) { res.status(400).json({ error: 'exercise param required' }); return; }

  let query = `
    SELECT
      ls.reps,
      MAX(ls.weight) as max_weight,
      date(wl.started_at) as date
    FROM log_sets ls
    JOIN log_exercises le ON le.id = ls.log_exercise_id
    JOIN workout_logs wl ON wl.id = le.workout_log_id
    WHERE wl.user_id = ?
      AND le.exercise_name = ?
      AND ls.reps IS NOT NULL
      AND ls.weight IS NOT NULL
      AND ls.skipped = 0
  `;
  const params: any[] = [req.userId, exercise];

  if (from) { query += ` AND wl.started_at >= ?`; params.push(from); }
  if (to) { query += ` AND wl.started_at <= ?`; params.push(to); }
  query += ` GROUP BY ls.reps ORDER BY ls.reps ASC`;

  const rows = sqlite.prepare(query).all(...params);
  res.json(rows);
});

// GET /api/progress/calendar?year=&month=
router.get('/calendar', (req: AuthenticatedRequest, res: Response): void => {
  const { year, month } = req.query as Record<string, string>;
  if (!year || !month) { res.status(400).json({ error: 'year and month params required' }); return; }

  const monthPadded = month.padStart(2, '0');
  const from = `${year}-${monthPadded}-01`;
  // Last day: next month minus 1 day
  const nextMonth = parseInt(month) === 12
    ? `${parseInt(year) + 1}-01-01`
    : `${year}-${String(parseInt(month) + 1).padStart(2, '0')}-01`;

  const rows = sqlite.prepare(`
    SELECT
      date(started_at) as date,
      COUNT(*) as workout_count,
      GROUP_CONCAT(id) as workout_ids
    FROM workout_logs
    WHERE user_id = ?
      AND started_at >= ?
      AND started_at < ?
    GROUP BY date(started_at)
    ORDER BY date(started_at) ASC
  `).all(req.userId, from, nextMonth) as Array<{ date: string; workout_count: number; workout_ids: string }>;

  const result = rows.map(r => ({
    date: r.date,
    workoutCount: r.workout_count,
    workoutIds: r.workout_ids.split(',').map(Number),
  }));

  res.json(result);
});

export default router;
