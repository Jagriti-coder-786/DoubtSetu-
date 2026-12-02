# DoubtSetu — Bug Audit Report

## 1. Executive Summary
This document records the root-cause analysis and resolution of critical bugs identified in the DoubtSetu full-stack application.

## 2. Critical Bugs Identified & Fixed

### BUG-01: Login & Registration Hanging / Failing
- **Symptoms:** Users attempting to sign in or register received no response or experienced infinite loading.
- **Root Causes:**
  1. The Express backend server (`port 5000`) was not running while the Vite dev server (`port 5173`) was active, causing `/api/*` proxy requests to fail.
  2. `client/src/services/api.js` and `client/src/store/authStore.js` lacked HTTP request `timeout` configurations, causing requests to hang indefinitely when the backend or database was unreachable.
  3. Initial MongoDB Atlas connection timed out (`MongoServerSelectionError: Socket 'secureConnect' timed out`) when the client IP was not whitelisted in Atlas Network Access.
- **Fixes Applied:**
  - Configured `timeout: 15000` on the Axios instance in `client/src/services/api.js` and `10000ms`/`15000ms` on auth calls in `client/src/store/authStore.js`.
  - Added `clearError` helper to `authStore.js`.
  - Verified live `POST /api/auth/register` (`201 Created`) and `POST /api/auth/login` (`200 OK`) against MongoDB Atlas.

### BUG-02: Dead "Start Session" Buttons in Study Planner
- **Symptoms:** Clicking "Start Session" on `StudyPlannerPage.jsx` produced no action.
- **Root Cause:** `StudyPlannerPage.jsx` contained static hardcoded placeholder cards with no `onClick` handlers and no API integration.
- **Fix Applied:** Connected `StudyPlannerPage.jsx` to `quizService.getRevisionQueue(10)` (`/api/analytics/revision-queue`), added loading/error/empty states, and wired action buttons to `/quizzes` and `/ai-tutor`.

### BUG-03: Silent Error Swallowing in Account Settings
- **Symptoms:** Failed profile updates in `SettingsPage.jsx` showed no feedback to the user.
- **Root Cause:** `catch {}` block swallowed API errors without updating UI state.
- **Fix Applied:** Added `saveError` state and inline error banner in `SettingsPage.jsx`.

### BUG-04: Mobile Horizontal Overflow
- **Symptoms:** Content overflowed horizontally on narrow mobile viewports (`360px`–`430px`).
- **Root Cause:** Flex main content container in `AppLayout.jsx` lacked `min-w-0` and `overflow-x-hidden`.
- **Fix Applied:** Added `min-w-0 overflow-x-hidden` to `AppLayout.jsx` and `overflow-x: hidden` to `body` in `client/src/index.css`.
