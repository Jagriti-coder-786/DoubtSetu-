import React, { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "./store/authStore.js";
import { PublicLayout } from "./components/layout/PublicLayout.jsx";
import { AppLayout } from "./components/layout/AppLayout.jsx";
import { ProtectedRoute } from "./components/auth/ProtectedRoute.jsx";
import { RoleGuard } from "./components/auth/RoleGuard.jsx";

// Public Pages
import { LandingPage } from "./pages/public/LandingPage.jsx";
import { LoginPage } from "./pages/public/LoginPage.jsx";
import { RegisterPage } from "./pages/public/RegisterPage.jsx";

// Student Workspace Pages
import { StudentDashboard } from "./pages/student/StudentDashboard.jsx";
import { DocumentsPage } from "./pages/student/DocumentsPage.jsx";
import { SyllabusPage } from "./pages/student/SyllabusPage.jsx";
import { AITutorPage } from "./pages/student/AITutorPage.jsx";
import { QuizCenterPage } from "./pages/student/QuizCenterPage.jsx";
import { ActiveQuizPage } from "./pages/student/ActiveQuizPage.jsx";
import { QuizResultPage } from "./pages/student/QuizResultPage.jsx";
import { HeatmapPage } from "./pages/student/HeatmapPage.jsx";
import { StudyPlannerPage } from "./pages/student/StudyPlannerPage.jsx";
import { BillingPage } from "./pages/student/BillingPage.jsx";
import { SettingsPage } from "./pages/student/SettingsPage.jsx";

// Admin Pages
import { AdminOverviewPage } from "./pages/admin/AdminOverviewPage.jsx";

export function App() {
  const { initAuth } = useAuthStore();

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Protected Student Workspace Routes */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<StudentDashboard />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/syllabus" element={<SyllabusPage />} />
          <Route path="/ai-tutor" element={<AITutorPage />} />
          <Route path="/quizzes" element={<QuizCenterPage />} />
          <Route path="/quizzes/:id" element={<ActiveQuizPage />} />
          <Route path="/quizzes/:id/result" element={<QuizResultPage />} />
          <Route path="/heatmap" element={<HeatmapPage />} />
          <Route path="/planner" element={<StudyPlannerPage />} />
          <Route path="/billing" element={<BillingPage />} />
          <Route path="/settings" element={<SettingsPage />} />

          {/* Admin Protected Routes */}
          <Route
            path="/admin"
            element={
              <RoleGuard allowedRoles={["ADMIN"]}>
                <AdminOverviewPage />
              </RoleGuard>
            }
          />
        </Route>

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
