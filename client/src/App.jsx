import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppProvider, useApp } from './context/AppContext.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { TopBar } from './components/TopBar.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { LibraryPage } from './pages/LibraryPage.jsx';
import { StudyRoomPage } from './pages/StudyRoomPage.jsx';
import { RecallPage } from './pages/RecallPage.jsx';
import { MemoryPlannerPage } from './pages/MemoryPlannerPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

function ProtectedRoute({ children }) {
  const { user, demoMode, authChecked } = useApp();
  if (!authChecked) {
    return (
      <div className="body">
        <div className="frame">Loading your workspace…</div>
      </div>
    );
  }
  if (!user && !demoMode) {
    return <Navigate to="/auth" replace />;
  }
  return children;
}

function AppFrame() {
  const { theme, reduceMotion } = useApp();

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <div id="ds" data-theme={theme} className={reduceMotion ? 'reduce' : ''}>
        <TopBar />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/library"
            element={
              <ProtectedRoute>
                <LibraryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/study"
            element={
              <ProtectedRoute>
                <StudyRoomPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recall"
            element={
              <ProtectedRoute>
                <RecallPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/memory"
            element={
              <ProtectedRoute>
                <MemoryPlannerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </MotionConfig>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppProvider>
          <AppFrame />
        </AppProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
