import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import 'katex/dist/katex.min.css';
import './style.css';
import { AppProvider, useApp } from './context/AppContext.jsx';
import { Empty, Layout } from './components/UiPrimitives.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { AuthPage } from './pages/AuthPage.jsx';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage.jsx').then((m) => ({ default: m.DashboardPage }))
);
const LibraryPage = lazy(() =>
  import('./pages/LibraryPage.jsx').then((m) => ({ default: m.LibraryPage }))
);
const ReaderPage = lazy(() =>
  import('./pages/ReaderPage.jsx').then((m) => ({ default: m.ReaderPage }))
);
const TutorPage = lazy(() =>
  import('./pages/TutorPage.jsx').then((m) => ({ default: m.TutorPage }))
);
const AssessmentsPage = lazy(() =>
  import('./pages/AssessmentsPage.jsx').then((m) => ({ default: m.AssessmentsPage }))
);
const MemoryPage = lazy(() =>
  import('./pages/MemoryPage.jsx').then((m) => ({ default: m.MemoryPage }))
);
const PlannerPage = lazy(() =>
  import('./pages/PlannerPage.jsx').then((m) => ({ default: m.PlannerPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage.jsx').then((m) => ({ default: m.SettingsPage }))
);

function AppRoutes() {
  const { user, initial, bootError, setBootError } = useApp();

  const protectedPage = (el) =>
    initial ? (
      <div className="boot">Loading your workspace…</div>
    ) : user ? (
      <Layout>
        <Suspense fallback={<div className="panel loading"><span className="spinner" /> Loading view…</div>}>
          {el}
        </Suspense>
      </Layout>
    ) : (
      <Navigate to="/auth" replace />
    );

  return (
    <MotionConfig reducedMotion={user?.preferences?.motion === false ? 'always' : 'user'}>
      {bootError && (
        <div className="message error" role="alert">
          {bootError} <button onClick={() => setBootError('')}>Dismiss</button>
        </div>
      )}
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/auth"
          element={initial ? <div className="boot">Checking session…</div> : <AuthPage />}
        />
        <Route path="/dashboard" element={protectedPage(<DashboardPage />)} />
        <Route path="/library" element={protectedPage(<LibraryPage />)} />
        <Route path="/reader/:id" element={protectedPage(<ReaderPage />)} />
        <Route path="/tutor" element={protectedPage(<TutorPage />)} />
        <Route path="/assessments" element={protectedPage(<AssessmentsPage />)} />
        <Route path="/memory" element={protectedPage(<MemoryPage />)} />
        <Route path="/planner" element={protectedPage(<PlannerPage />)} />
        <Route path="/settings" element={protectedPage(<SettingsPage />)} />
        <Route
          path="*"
          element={
            <Empty
              title="Page not found."
              text="Return to the learning workspace."
              link="/"
              label="Home"
            />
          }
        />
      </Routes>
    </MotionConfig>
  );
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AppProvider>
      <AppRoutes />
    </AppProvider>
  </BrowserRouter>
);
