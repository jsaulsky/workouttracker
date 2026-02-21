# Workout Tracker

Mobile-first workout tracking app. Log workouts with exercises/sets/reps/weight/RPE, build multi-week training programs, track progress with charts, and compare sessions side-by-side.

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 19 + Vite + TypeScript + Tailwind CSS |
| State | TanStack Query (server) + Zustand (client) |
| Charts | Recharts |
| Backend | Node.js + Express + TypeScript |
| Database | SQLite via Drizzle ORM (better-sqlite3) |
| Auth | JWT (30-day tokens) + bcrypt |

---

## Local Development

### Prerequisites
- Node.js ≥ 20

### Setup

```bash
# 1. Install all dependencies
npm run install:all

# 2. Set up server environment
cp .env.example server/.env
# Edit server/.env — set a real JWT_SECRET

# 3. Apply database migrations
npm run db:migrate

# 4. Start backend (http://localhost:3001)
npm run dev:server

# 5. In a second terminal, start frontend (http://localhost:5173)
npm run dev:client
```

### Scripts

| Command | Description |
|---------|-------------|
| `npm run dev:server` | Start Express server with hot reload |
| `npm run dev:client` | Start Vite dev server |
| `npm run build` | Build client + server for production |
| `npm run db:generate` | Generate Drizzle migration after schema changes |
| `npm run db:migrate` | Apply pending migrations |

---

## Deployment

Split deployment: **React frontend → Netlify** · **Express + SQLite backend → Railway**

### 1. Deploy backend to Railway

1. Create a project at [railway.app](https://railway.app) and connect your GitHub repo
2. Add a **persistent volume** mounted at `/data`
3. Set environment variables:

   | Variable | Value |
   |----------|-------|
   | `JWT_SECRET` | Long random string |
   | `DATABASE_PATH` | `/data/workout.db` |
   | `PORT` | `3000` |
   | `NODE_ENV` | `production` |
   | `CORS_ORIGIN` | Your Netlify URL (add after step 2) |

4. Railway uses `railway.json` — build runs `npm run install:all && npm run build`, start runs `npm start`
5. Copy your Railway service URL

### 2. Deploy frontend to Netlify

1. **Netlify → Add new site → Import from Git** → select your repo
2. `netlify.toml` is auto-detected — no manual config needed
3. Add environment variable:

   | Variable | Value |
   |----------|-------|
   | `VITE_API_URL` | Your Railway URL from step 1 |

4. Deploy. Netlify builds from `client/` and publishes `client/dist/`
5. Copy your Netlify URL

### 3. Connect them

- Railway → set `CORS_ORIGIN` = your Netlify URL → redeploy

---

## Project Structure

```
workout-tracker/
├── netlify.toml              ← Netlify build config (frontend)
├── railway.json              ← Railway deploy config (backend)
├── .env.example              ← Server env vars template
├── .vscode/                  ← Editor settings + recommended extensions
│
├── client/                   ← React frontend
│   ├── .env.example          ← VITE_API_URL template
│   └── src/
│       ├── api/              ← Axios + per-resource API calls
│       ├── components/
│       │   ├── comparison/   ← SessionComparison (prev vs current)
│       │   ├── layout/       ← BottomNav
│       │   ├── ui/           ← Modal, Spinner
│       │   └── workout/      ← SetRow, RPESelector, ExercisePicker
│       ├── pages/            ← All route pages
│       └── store/            ← Zustand: auth + active workout
│
└── server/                   ← Express backend
    └── src/
        ├── db/
        │   ├── schema.ts     ← Drizzle schema (9 tables)
        │   ├── index.ts      ← SQLite + WAL mode
        │   ├── migrate.ts    ← Migration runner
        │   └── migrations/   ← SQL migration files
        ├── middleware/auth.ts ← JWT verification
        └── routes/
            ├── auth.ts       ← Signup, login, preferences
            ├── programs.ts   ← Programs CRUD + schedule generation + duplicate-week
            ├── templates.ts  ← Template/exercise/set CRUD
            ├── workouts.ts   ← Workout logs + session comparison
            └── progress.ts   ← Analytics (volume, RPE, calendar)
```

---

## Key API Endpoints

| Route | Description |
|-------|-------------|
| `POST /api/auth/signup` | Register |
| `POST /api/auth/login` | Login → JWT |
| `GET /api/programs` | List programs |
| `POST /api/programs/:id/generate-schedule` | Bulk-create week × day templates |
| `POST /api/programs/:id/duplicate-week` | Copy a week's templates to a new week |
| `POST /api/workouts` | Create workout (optionally from template) |
| `GET /api/workouts/:id` | Full log + previous session for comparison |
| `GET /api/progress/volume` | Volume over time for an exercise |
| `GET /api/progress/rpe` | RPE trend for an exercise |
| `GET /api/progress/calendar` | Workout counts by date |
