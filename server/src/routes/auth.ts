import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { db } from '../db/index';
import { users, userPreferences } from '../db/schema';
import { eq } from 'drizzle-orm';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

const signupSchema = z.object({
  email: z.string().email(),
  username: z.string().min(2).max(50),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

function generateToken(userId: number): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET not configured');
  return jwt.sign({ userId }, secret, { expiresIn: '30d' });
}

// POST /api/auth/signup
router.post('/signup', async (req: Request, res: Response): Promise<void> => {
  const parse = signupSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: parse.error.errors });
    return;
  }

  const { email, username, password } = parse.data;

  const existing = db.select().from(users).where(eq(users.email, email)).get();
  if (existing) {
    res.status(409).json({ error: 'Email already in use' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = db.insert(users).values({ email, username, passwordHash }).returning().all();

  // Create default preferences
  db.insert(userPreferences).values({ userId: user.id }).run();

  const token = generateToken(user.id);
  res.status(201).json({
    token,
    user: { id: user.id, email: user.email, username: user.username },
  });
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  const parse = loginSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: parse.error.errors });
    return;
  }

  const { email, password } = parse.data;
  const user = db.select().from(users).where(eq(users.email, email)).get();
  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = generateToken(user.id);
  res.json({
    token,
    user: { id: user.id, email: user.email, username: user.username },
  });
});

// GET /api/auth/me
router.get('/me', authenticateToken, (req: AuthenticatedRequest, res: Response): void => {
  const user = db.select().from(users).where(eq(users.id, req.userId!)).get();
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const prefs = db.select().from(userPreferences).where(eq(userPreferences.userId, req.userId!)).get();

  res.json({
    user: { id: user.id, email: user.email, username: user.username },
    preferences: prefs ?? { weightUnit: 'lbs', theme: 'system' },
  });
});

// PATCH /api/auth/preferences
router.patch('/preferences', authenticateToken, (req: AuthenticatedRequest, res: Response): void => {
  const schema = z.object({
    weightUnit: z.enum(['lbs', 'kg']).optional(),
    theme: z.enum(['light', 'dark', 'system']).optional(),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: parse.error.errors });
    return;
  }

  const existing = db.select().from(userPreferences).where(eq(userPreferences.userId, req.userId!)).get();
  if (existing) {
    const updated = db.update(userPreferences)
      .set(parse.data)
      .where(eq(userPreferences.userId, req.userId!))
      .returning()
      .get();
    res.json(updated);
  } else {
    const created = db.insert(userPreferences)
      .values({ userId: req.userId!, ...parse.data })
      .returning()
      .get();
    res.json(created);
  }
});

export default router;
