import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/authStore';
import { authApi } from './api/auth';
import BottomNav from './components/layout/BottomNav';

// Pages
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ProgramsPage from './pages/ProgramsPage';
import ProgramDetailPage from './pages/ProgramDetailPage';
import TemplateEditPage from './pages/TemplateEditPage';
import WorkoutLogPage from './pages/WorkoutLogPage';
import WorkoutDetailPage from './pages/WorkoutDetailPage';
import WorkoutHistoryPage from './pages/WorkoutHistoryPage';
import ProgressPage from './pages/ProgressPage';
import CalendarPage from './pages/CalendarPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = useAuthStore(s => s.token);
  const setPreferences = useAuthStore(s => s.setPreferences);
  const preferences = useAuthStore(s => s.preferences);
  const location = useLocation();

  // Hydrate preferences on first authenticated load
  useEffect(() => {
    if (token && !preferences) {
      authApi.me().then(({ preferences: prefs }) => setPreferences(prefs)).catch(() => {});
    }
  }, [token]);

  if (!token) return <Navigate to="/login" state={{ from: location }} replace />;
  return <>{children}</>;
}

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-lg mx-auto relative min-h-screen">
      {children}
      <BottomNav />
    </div>
  );
}

function AppRoutes() {
  const token = useAuthStore(s => s.token);

  return (
    <Routes>
      <Route path="/login" element={token ? <Navigate to="/" replace /> : <LoginPage />} />

      <Route path="/" element={
        <RequireAuth>
          <Layout>
            <DashboardPage />
          </Layout>
        </RequireAuth>
      } />

      <Route path="/programs" element={
        <RequireAuth>
          <Layout>
            <ProgramsPage />
          </Layout>
        </RequireAuth>
      } />

      <Route path="/programs/:id" element={
        <RequireAuth>
          <Layout>
            <ProgramDetailPage />
          </Layout>
        </RequireAuth>
      } />

      <Route path="/templates/:id/edit" element={
        <RequireAuth>
          <Layout>
            <TemplateEditPage />
          </Layout>
        </RequireAuth>
      } />

      <Route path="/workout/:id" element={
        <RequireAuth>
          <Layout>
            <WorkoutLogPage />
          </Layout>
        </RequireAuth>
      } />

      <Route path="/workout/:id/detail" element={
        <RequireAuth>
          <Layout>
            <WorkoutDetailPage />
          </Layout>
        </RequireAuth>
      } />

      <Route path="/history" element={
        <RequireAuth>
          <Layout>
            <WorkoutHistoryPage />
          </Layout>
        </RequireAuth>
      } />

      <Route path="/progress" element={
        <RequireAuth>
          <Layout>
            <ProgressPage />
          </Layout>
        </RequireAuth>
      } />

      <Route path="/calendar" element={
        <RequireAuth>
          <Layout>
            <CalendarPage />
          </Layout>
        </RequireAuth>
      } />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
