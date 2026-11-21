# DOUBTSETU — Frontend UI/UX Blueprint & Design System

**Document Reference:** `DOC-UI-007`  
**Version:** 1.0.0  
**Design Paradigm:** Premium Dark SaaS (Academic Precision)  
**Core Technologies:** React 18 + Vite + JavaScript + Tailwind CSS + Framer Motion + Lucide Icons + Zustand

---

## 1. Design System & Visual Identity

DoubtSetu’s interface is crafted for high-focus, nocturnal academic study. It avoids glaring whites and chaotic neon accents, employing an immersive deep navy foundation paired with focused indigo and violet luminescence.

### Color Palette

| Token Name | Hex Code | Tailwind Utility | Application |
| :--- | :--- | :--- | :--- |
| **Canvas Deep** | `#080C14` | `bg-slate-950` / `custom` | Primary application root background |
| **Surface Elev-1** | `#0F172A` | `bg-slate-900` | Sidebar, header bar, bottom sheets |
| **Surface Elev-2** | `#1E293B` | `bg-slate-800` | Standard cards, modal dialogs, data containers |
| **Border Subtle** | `rgba(255, 255, 255, 0.08)` | `border-white/10` | Subtle hairline dividers and card boundaries |
| **Accent Primary** | `#6366F1` | `bg-indigo-500` / `text-indigo-400` | Primary CTAs, active tab indicators, focus rings |
| **Accent Glow** | `#8B5CF6` | `bg-violet-500` | Socratic mode indicators, Pro badges, AI triggers |
| **Critical Red** | `#EF4444` | `bg-red-500` / `text-red-400` | Memory score 0–30, overdue tasks, destructive actions |
| **Weak Orange** | `#F97316` | `bg-orange-500` | Memory score 31–50, urgent revision alert |
| **Developing Yellow**| `#FBBF24` | `bg-amber-400` | Memory score 51–70, progressing topics |
| **Good Blue** | `#3B82F6` | `bg-blue-500` | Memory score 71–85, solid recall |
| **Mastered Green**| `#10B981` | `bg-emerald-500` | Memory score 86–100, exam-ready retention |

### Typography
* **Primary Sans-Serif**: `Inter`, system font stack (Clean readability for long academic derivations and UI chrome).
* **Code & LaTeX**: `JetBrains Mono` / `KaTeX` font stack (Mathematical equations, variables, step formulas).

### Micro-Interactions & Animation (Framer Motion)
* **Page Transitions**: Subtle fade-in + vertical slide (`opacity: 0, y: 8` → `opacity: 1, y: 0`, 200ms ease-out).
* **Socratic Step Expansion**: Accordion reveal of hints with smooth layout animation.
* **Heatmap Cell Hover**: Instant tooltips with Spring physics (`damping: 20, stiffness: 300`).

---

## 2. Global Shell & Navigation Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ DOUBTSETU APP SHELL (Desktop 1440px+)                                      │
├──────────────┬──────────────────────────────────────────────────────────────┤
│  SIDEBAR     │ HEADER BAR (Global Search │ Streak Flame 🔥14 │ User Profile)│
│  [Logo]      ├──────────────────────────────────────────────────────────────┤
│  ──────────  │ MAIN WORKSPACE VIEWPORT                                      │
│  Dashboard   │ (Dynamic Route Component rendered with Suspense & Skeletons) │
│  Documents   │                                                              │
│  Syllabus    │                                                              │
│  AI Tutor    │                                                              │
│  Quizzes     │                                                              │
│  Heatmap     │                                                              │
│  Planner     │                                                              │
│  Analytics   │                                                              │
│  ──────────  │                                                              │
│  Billing     │                                                              │
│  Settings    │                                                              │
└──────────────┴──────────────────────────────────────────────────────────────┘
```

### Responsive Adaptations
* **Desktop (1024px+)**: Fixed collapsible left sidebar (260px expanded, 72px icon-only rail).
* **Tablet (768px – 1023px)**: Icon-only rail sidebar with flyout menus on tap.
* **Mobile (< 768px)**: Bottom navigation bar (5 core actions: Dashboard, AI Tutor, Quizzes, Heatmap, Menu) + slide-over drawer for extended settings.

---

## 3. Four Core Archetype Screen Specifications

---

### Archetype 1: Student Dashboard (`/dashboard`)
* **Design Archetype Reference**: Sapphire LMS Overview.
* **Purpose**: Mission control providing daily status: upcoming target exam countdown, active streak, daily revision queue, and quick access to active subjects.
* **Key Components**:
  - **Exam Countdown Banner**: "JEE Advanced 2027 — 542 Days Remaining" with overall syllabus progress bar.
  - **Daily Focus Card**: 3 high-priority decayed topics flagged for revision today with single-click "Start Socratic Quiz" buttons.
  - **Streak & Velocity Tracker**: Flame icon showing consecutive active days with streak freeze shield status.
  - **Subject Grid**: Clean dark cards displaying subject name, total topics, and mini circular progress ring for mastery percentage.
* **Data Dependencies**: `GET /api/users/me`, `GET /api/subjects`, `GET /api/study-plans/daily`.
* **Loading State**: Shimmer skeleton blocks for cards and progress rings.
* **Empty State**: Friendly illustration: *"No subjects found. Upload your first syllabus PDF to activate your personalized learning bridge."*

---

### Archetype 2: AI Socratic Tutor (`/ai-tutor`)
* **Design Archetype Reference**: Dark mode AI Chat with Socratic controls.
* **Purpose**: Interactive, document-grounded doubt resolution with progressive Hint → Explanation → Answer cognitive transitions.
* **Key Components**:
  - **Syllabus Context Pill**: Top selector dropdown pinning the current session to a specific `Subject` and `Topic`.
  - **Socratic Progression Bar**: Horizontal stepper indicating cognitive phase (`HINT` → `EXPLANATION` → `EXAM ANSWER`).
  - **Message Stream View**:
    - User bubbles: Dark indigo aligned right.
    - AI bubbles: Deep slate cards aligned left with inline `[Page X]` clickable citation badges opening a PDF preview sheet.
  - **Pedagogical Action Strip**: Sticky button group: `[Ask for a Hint]`, `[Need an Explanation]`, `[Reveal Exam Answer]`.
  - **Real-Time Streaming Indicator**: Pulsing violet glyph during SSE token generation.
* **Data Dependencies**: `POST /api/ai/ask` (SSE), `GET /api/conversations/:id`.
* **Error State**: Banner alert if connection drops with "Retry stream from last token" CTA.

---

### Archetype 3: Memory Heatmap (`/heatmap`)
* **Design Archetype Reference**: Resonance AI Learning Platform Memory Matrix.
* **Purpose**: High-fidelity visual diagnostic of syllabus retention, exposing critical decay before exam day.
* **Key Components**:
  - **Subject Filter Bar**: Toggle between All Subjects or drill down into specific disciplines (e.g. Physics, Chemistry).
  - **Retention Tier Legend**: 5 colored badges: Critical (0–30), Weak (31–50), Developing (51–70), Good (71–85), Mastered (86–100).
  - **Hierarchical Matrix Grid**: Units displayed as rows, individual topics as rounded square chips color-coded by mastery score.
  - **Topic Diagnostic Popover (Hover/Tap)**:
    - Topic Title & Unit
    - Current Mastery Score: 28 / 100 (Critical)
    - Days Since Last Revision: 6 days
    - Estimated Decay Rate: -4 pts/day
    - Action: `[Launch 3-Min Micro Quiz]`
* **Data Dependencies**: `GET /api/mastery/heatmap`.
* **Loading State**: Pulsing translucent grid cells.

---

### Archetype 4: Admin Control Center (`/admin`)
* **Design Archetype Reference**: Modern Dark SaaS Admin Panel.
* **Purpose**: Operational management of user cohorts, Gemini API token consumption, document processing queues, and financial transactions.
* **Key Components**:
  - **Telemetry Stat Cards**: Active Users, Pro Subscribers, Total Documents Ingested, Monthly Token Spend in USD.
  - **BullMQ Queue Health Monitor**: Real-time gauge meters showing waiting, active, and failed jobs for `pdf-processing-queue`.
  - **User Management Data Table**: Searchable, paginated table with columns: Name, Email, Role, Plan, Syllabi Count, Token Usage, Actions (Promote to Admin, Suspend, Reset).
  - **Dead-Letter Job Inspector**: Table of failed OCR/PDF extraction jobs with error logs and one-click "Retry Job" triggers.
* **Data Dependencies**: `GET /api/admin/overview`, `GET /api/admin/queues`, `GET /api/admin/users`.

---

## 4. Complete Application Page Map

### Public Pages
1. **Landing Page (`/`)**: Hero section with interactive Socratic demo preview, feature highlights, student testimonials, and CTA.
2. **Pricing Page (`/pricing`)**: Feature comparison table (Free vs Pro), monthly/annual toggle, and FAQ section.
3. **Login Page (`/login`)**: Email/password input with validation, "Remember me", forgot password link, and redirect handling.
4. **Register Page (`/register`)**: Onboarding form with target exam selection and initial profile inputs.
5. **Forgot / Reset Password (`/forgot-password`, `/reset-password`)**: Security-token password recovery flow.

### Student Workspace Pages
6. **Dashboard (`/dashboard`)**: Daily schedule, streak status, active subject progress.
7. **My Documents (`/documents`)**: Uploaded PDFs list, status pills (Processing, Ready, Failed), and storage usage bar.
8. **Upload Document (`/documents/upload`)**: Drag-and-drop zone with pre-signed direct upload and PDF preview.
9. **Syllabus Explorer (`/syllabus`)**: Tree view of Subjects, Units, and Topics with drag-and-drop hierarchy editor.
10. **AI Socratic Tutor (`/ai-tutor`)**: Conversational doubt resolution with SSE streaming and citation badges.
11. **Quiz Center (`/quizzes`)**: Assessment launcher for MCQs, Short-Answers, and Flashcard drills.
12. **Quiz Execution & Results (`/quizzes/:id`, `/quizzes/:id/results`)**: Timed quiz interface and post-submission review.
13. **Memory Heatmap (`/heatmap`)**: Multi-subject color-coded decay matrix.
14. **Study Planner (`/planner`)**: Daily and weekly revision schedule with exam countdown.
15. **Analytics & Performance (`/analytics`)**: Time-spent trends, recall accuracy charts, and weak topic clusters.
16. **Chat History (`/history`)**: Archive of past Socratic sessions searchable by topic.
17. **Profile & Goals (`/profile`)**: Personal details, target exam, and target date.
18. **Billing & Subscriptions (`/billing`)**: Plan status, payment history, invoices, and Razorpay upgrade modal.
19. **Settings (`/settings`)**: Theme preferences, email notifications, and account deletion.

### Admin Pages
20. **Admin Overview (`/admin`)**: Platform telemetry and operational stats.
21. **User Management (`/admin/users`)**: User search, role modification, and usage audits.
22. **Document Queue Monitor (`/admin/documents`)**: BullMQ queue inspector and job retry tools.
23. **AI Usage & Costs (`/admin/ai-usage`)**: Token usage graphs categorized by model (e.g. `gemini-2.5-flash` vs `gemini-embedding-001`).
24. **Payment Transactions (`/admin/payments`)**: Razorpay order reconciliation and webhook audit trail.
25. **Audit Logs (`/admin/audit`)**: Security event log viewer with IP and user-agent filters.
26. **Platform Settings (`/admin/settings`)**: Global feature flags, maintenance mode toggle, and model configuration overrides.
