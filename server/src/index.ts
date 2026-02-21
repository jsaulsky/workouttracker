import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';

import authRoutes from './routes/auth';
import programRoutes from './routes/programs';
import templateRoutes from './routes/templates';
import workoutRoutes from './routes/workouts';
import progressRoutes from './routes/progress';

const app = express();
const PORT = parseInt(process.env.PORT || '3001');

// CORS_ORIGIN: comma-separated allowed origins in production
// e.g. "https://your-app.netlify.app,https://custom-domain.com"
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(s => s.trim())
  : ['http://localhost:5173'];

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true); // allow no-origin (curl, mobile)
    if (allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
}));
app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/programs', programRoutes);
app.use('/api/templates', templateRoutes);
app.use('/api/workouts', workoutRoutes);
app.use('/api/progress', progressRoutes);

// Serve static React app in production
if (process.env.NODE_ENV === 'production') {
  // __dirname = server/dist, so client/dist is at ../../client/dist relative to that
  const staticPath = path.resolve(__dirname, '../../client/dist');
  app.use(express.static(staticPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(staticPath, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

export default app;
